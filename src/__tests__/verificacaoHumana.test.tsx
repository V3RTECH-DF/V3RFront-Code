// Porte de `packages/ui/tests/verificacao-humana-153.test.tsx` (V3RLib), mais o
// hook, a renovação perto de vencer e o desmonte. Nenhum teste chama a rede: o
// `fetch` global é sempre trocado.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { StrictMode, useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  buscarDesafioProvaHumana,
  resolverProvaHumanaNoNavegador,
  useProvaHumana,
  VerificacaoHumana,
  type DesafioVerificacaoHumana,
} from '../verificacao'
import { buildRestUrl } from '../rest'

// o mesmo critério do servidor, escrito aqui de novo de propósito
const bits = (h: Buffer) => {
  let n = 0
  for (const b of h) {
    if (b === 0) {
      n += 8
      continue
    }
    return n + Math.clz32(b) - 24
  }
  return n
}
const confere = (prova: string, d: number) => bits(createHash('sha256').update(prova).digest()) >= d
const desafio = (n = 1, validadeMs = 120_000): DesafioVerificacaoHumana => ({
  desafio: `carga${n}.assinatura${n}`,
  dificuldade: 10,
  expiraEm: Date.now() + validadeMs,
})
const resposta = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status })
const URL_DESAFIO = 'https://site.teste/wp-json/meu/v1/prova-humana/desafio'
const ESPERA = { timeout: 10_000 }

const rede = vi.fn<typeof fetch>()
beforeEach(() => {
  rede.mockReset()
  rede.mockRejectedValue(new Error('teste não usa a rede'))
  vi.stubGlobal('fetch', rede)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const oculto = (nome = 'provaHumana') => document.querySelector(`input[type="hidden"][name="${nome}"]`) as HTMLInputElement
const status = () => screen.getByRole('status')
const pronto = () => waitFor(() => expect(status()).toHaveTextContent(/Pronto/), ESPERA)

describe('resolver e buscar o desafio', () => {
  it('resolve com Web Crypto e confere com o critério do servidor (SHA-256 com N bits zerados)', async () => {
    const p = await resolverProvaHumanaNoNavegador('abc.def', 12)
    expect(p).toMatch(/^abc\.def:\d+$/)
    expect(confere(p, 12)).toBe(true)
  })

  it('devolve o primeiro número que fecha o desafio', async () => {
    const p = await resolverProvaHumanaNoNavegador('abc.def', 9)
    const numero = Number(p.split(':')[1])
    for (let i = 0; i < numero; i += 1) expect(confere(`abc.def:${i}`, 9)).toBe(false)
  })

  it('sinal abortado interrompe; sem Web Crypto, recusa', async () => {
    const controle = new AbortController()
    controle.abort()
    await expect(resolverProvaHumanaNoNavegador('a.b', 8, controle.signal)).rejects.toMatchObject({ name: 'AbortError' })
    vi.stubGlobal('crypto', {})
    await expect(resolverProvaHumanaNoNavegador('a.b', 8)).rejects.toThrow(/Web Crypto/)
  })

  it.each([
    ['bonito', 'https://s.teste/wp-json/', 'https://s.teste/wp-json/meu/v1/prova-humana/desafio?finalidade=contato-enviar'],
    ['simples', 'https://s.teste/?rest_route=/', 'https://s.teste/?rest_route=/meu/v1/prova-humana/desafio&finalidade=contato-enviar'],
  ])('permalink %s: acrescenta a finalidade com o separador certo, sem cookie e sem cache', async (_, raiz, esperada) => {
    rede.mockImplementation(async () => resposta(desafio()))
    await buscarDesafioProvaHumana(buildRestUrl(raiz, 'meu/v1', 'prova-humana/desafio'), 'contato-enviar')
    expect(rede).toHaveBeenCalledWith(esperada, { credentials: 'omit', cache: 'no-store' })
  })

  it('não repete a finalidade que já veio no endereço', async () => {
    rede.mockImplementation(async () => resposta(desafio()))
    await buscarDesafioProvaHumana(`${URL_DESAFIO}?finalidade=contato-enviar`, 'contato-enviar')
    expect(rede.mock.calls[0]![0]).toBe(`${URL_DESAFIO}?finalidade=contato-enviar`)
  })

  it('resposta de erro do servidor é falha, mesmo com corpo parecido com um desafio', async () => {
    rede.mockResolvedValue(resposta(desafio(), 503))
    await expect(buscarDesafioProvaHumana(URL_DESAFIO, 'contato-enviar')).rejects.toThrow(/503/)
  })

  it('não deve: carregar script ou endereço de terceiro', () => {
    for (const arquivo of ['provaHumana.ts', 'useProvaHumana.ts', 'components/VerificacaoHumana.tsx']) {
      const fonte = readFileSync(resolve(import.meta.dirname, '..', arquivo), 'utf8')
      expect(fonte).not.toMatch(/https?:\/\//)
      expect(fonte).not.toMatch(/<script|createElement\(["']script/)
    }
  })
})

describe('VerificacaoHumana', () => {
  it("anuncia 'Verificando' e depois 'Pronto', entrega a prova ao formulário e ao app", async () => {
    const aoProva = vi.fn()
    const obterDesafio = vi.fn(async () => desafio())
    render(
      <form>
        <VerificacaoHumana finalidade="contato-enviar" obterDesafio={obterDesafio} aoProva={aoProva} />
      </form>,
    )
    expect(status()).toHaveAttribute('aria-live', 'polite')
    expect(status()).toHaveTextContent(/Verificando/)
    expect(oculto().value).toBe('')
    await pronto()
    expect(obterDesafio).toHaveBeenCalledWith('contato-enviar')
    const prova = aoProva.mock.calls.at(-1)![0] as string
    expect(confere(prova, 10)).toBe(true)
    expect(oculto().value).toBe(prova)
    expect(new FormData(document.querySelector('form')!).get('provaHumana')).toBe(prova)
    expect(screen.queryByRole('button')).toBeNull()
    expect(document.querySelector('img'), 'nada de imagem').toBeNull()
  })

  it("falha com mensagem e 'Tentar de novo' acessível pelo teclado; a segunda tentativa conclui", async () => {
    const aoProva = vi.fn()
    const enviar = vi.fn()
    let n = 0
    const obterDesafio = vi.fn(async () => {
      n += 1
      if (n === 1) throw new Error('rede fora')
      return desafio(n)
    })
    render(
      <form onSubmit={enviar}>
        <VerificacaoHumana finalidade="contato-enviar" obterDesafio={obterDesafio} aoProva={aoProva} />
      </form>,
    )
    const botao = await screen.findByRole('button', { name: 'Tentar de novo' })
    expect(status()).toHaveTextContent(/Não foi possível verificar/)
    expect(aoProva).toHaveBeenLastCalledWith(null)
    // botão nativo (Enter e espaço o acionam), na ordem de tabulação e que não envia o formulário
    expect(botao.tagName).toBe('BUTTON')
    expect(botao).toHaveAttribute('type', 'button')
    botao.focus()
    expect(botao).toHaveFocus()
    fireEvent.click(botao)
    await pronto()
    expect(enviar).not.toHaveBeenCalled()
    expect(obterDesafio).toHaveBeenCalledTimes(2)
    expect(confere(aoProva.mock.calls.at(-1)![0] as string, 10)).toBe(true)
  })

  it('desafio fora do formato é falha', async () => {
    render(<VerificacaoHumana finalidade="x-y" obterDesafio={async () => ({ desafio: 'a.b' }) as DesafioVerificacaoHumana} />)
    expect(await screen.findByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument()
    expect(oculto().value).toBe('')
  })

  it('busca na rota do plugin por padrão e aceita outro nome de campo', async () => {
    rede.mockImplementation(async () => resposta(desafio()))
    render(<VerificacaoHumana finalidade="contato-enviar" urlDesafio={URL_DESAFIO} nome="prova" />)
    await pronto()
    expect(rede.mock.calls[0]![0]).toBe(`${URL_DESAFIO}?finalidade=contato-enviar`)
    expect(oculto('prova').value).toMatch(/^carga1\.assinatura1:\d+$/)
  })

  it('função escrita na própria renderização não recomeça a verificação (e funciona em StrictMode)', async () => {
    const busca = vi.fn()
    function Pagina() {
      const [prova, setProva] = useState<string | null>(null)
      return (
        <>
          <VerificacaoHumana
            finalidade="contato-enviar"
            obterDesafio={async () => {
              busca()
              return desafio()
            }}
            aoProva={(p) => setProva(p)}
          />
          <button disabled={!prova}>Enviar</button>
        </>
      )
    }
    render(
      <StrictMode>
        <Pagina />
      </StrictMode>,
    )
    await waitFor(() => expect(screen.getByRole('button', { name: 'Enviar' })).toBeEnabled(), ESPERA)
    await act(() => new Promise((ok) => setTimeout(ok, 30)))
    // duas: o StrictMode monta o efeito duas vezes
    expect(busca).toHaveBeenCalledTimes(2)
    expect(status()).toHaveTextContent(/Pronto/)
  })

  it('perto de vencer busca outro desafio e troca a prova', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    // os lotes cedem a vez por setTimeout e o Web Crypto é assíncrono de verdade:
    // avança o relógio falso aos poucos até a condição
    const ate = async (cond: () => boolean) => {
      for (let i = 0; i < 2000 && !cond(); i += 1) {
        await act(async () => {
          await vi.advanceTimersByTimeAsync(1)
          await new Promise((ok) => setImmediate(ok))
        })
      }
      expect(cond()).toBe(true)
    }
    let n = 0
    const obterDesafio = vi.fn(async () => desafio(++n))
    const aoProva = vi.fn()
    render(<VerificacaoHumana finalidade="contato-enviar" obterDesafio={obterDesafio} aoProva={aoProva} />)
    await ate(() => oculto().value !== '')
    // antes dos 5 s finais, nada muda
    await act(() => vi.advanceTimersByTimeAsync(100_000))
    expect(obterDesafio).toHaveBeenCalledTimes(1)
    await act(() => vi.advanceTimersByTimeAsync(16_000))
    await ate(() => oculto().value.startsWith('carga2.'))
    expect(obterDesafio).toHaveBeenCalledTimes(2)
    expect(aoProva.mock.calls.map((c) => (c[0] === null ? null : String(c[0]).split('.')[0]))).toEqual([null, 'carga1', null, 'carga2'])
  })

  it('desmontado durante a resolução, para de calcular, não entrega prova nem dá aviso', async () => {
    const digest = vi.spyOn(crypto.subtle, 'digest')
    const erros = vi.spyOn(console, 'error')
    const aoProva = vi.fn()
    // dificuldade que não se resolve no tempo do teste
    const { unmount } = render(
      <VerificacaoHumana finalidade="x-y" obterDesafio={async () => ({ ...desafio(), dificuldade: 200 })} aoProva={aoProva} />,
    )
    await waitFor(() => expect(digest.mock.calls.length).toBeGreaterThan(256), ESPERA)
    aoProva.mockClear()
    unmount()
    await new Promise((ok) => setTimeout(ok, 50))
    const depois = digest.mock.calls.length
    await new Promise((ok) => setTimeout(ok, 50))
    expect(digest.mock.calls.length).toBe(depois)
    expect(aoProva).not.toHaveBeenCalled()
    expect(erros).not.toHaveBeenCalled()
  })

  it('desmontado antes de o desafio chegar, não começa a calcular', async () => {
    const digest = vi.spyOn(crypto.subtle, 'digest')
    let solta!: (d: DesafioVerificacaoHumana) => void
    const { unmount } = render(<VerificacaoHumana finalidade="x-y" obterDesafio={() => new Promise((ok) => (solta = ok))} />)
    unmount()
    await act(async () => solta(desafio()))
    expect(digest).not.toHaveBeenCalled()
  })
})

describe('useProvaHumana', () => {
  function Formulario({ finalidade = 'contato-enviar' }: { finalidade?: string }) {
    const prova = useProvaHumana({ finalidade, urlDesafio: URL_DESAFIO })
    return (
      <>
        <p data-testid="fase">{prova.fase}</p>
        <p data-testid="prova">{prova.prova}</p>
        <p role="status">{prova.mensagem}</p>
        <button onClick={prova.renovar}>renovar</button>
      </>
    )
  }
  const lido = () => screen.getByTestId('prova').textContent!

  it('entrega fase, prova e mensagem; renovar pede outro desafio depois do envio', async () => {
    let n = 0
    rede.mockImplementation(async () => resposta(desafio(++n)))
    render(<Formulario />)
    expect(screen.getByTestId('fase')).toHaveTextContent('verificando')
    expect(lido()).toBe('')
    await pronto()
    expect(screen.getByTestId('fase')).toHaveTextContent('pronto')
    expect(confere(lido(), 10)).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'renovar' }))
    expect(lido()).toBe('')
    await waitFor(() => expect(lido()).toMatch(/^carga2\./), ESPERA)
  })

  it('outra finalidade, outro desafio', async () => {
    rede.mockImplementation(async () => resposta(desafio()))
    const { rerender } = render(<Formulario />)
    await pronto()
    rerender(<Formulario finalidade="outra-coisa" />)
    await pronto()
    expect(rede.mock.calls.at(-1)![0]).toBe(`${URL_DESAFIO}?finalidade=outra-coisa`)
    expect(rede).toHaveBeenCalledTimes(2)
  })

  it('sem urlDesafio nem obterDesafio é falha, sem chamar a rede', async () => {
    function SemEndereco() {
      return <p data-testid="fase">{useProvaHumana({ finalidade: 'x-y' }).fase}</p>
    }
    render(<SemEndereco />)
    await waitFor(() => expect(screen.getByTestId('fase')).toHaveTextContent('falhou'))
    expect(rede).not.toHaveBeenCalled()
  })
})
