import { act, fireEvent, render, screen } from '@testing-library/react'
import { StrictMode, useRef, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { useBuscaCep, type CampoDoCep } from '../endereco'
import type { OpcoesBuscaCep, ResultadoBuscaCep } from '../cep'

interface Endereco {
  cep: string
  logradouro: string
  numero: string
  bairro: string
  cidade: string
  uf: string
}

const VAZIO: Endereco = { cep: '', logradouro: '', numero: '', bairro: '', cidade: '', uf: '' }
const DF = { logradouro: 'SBN Quadra 1', bairro: 'Asa Norte', localidade: 'Brasília', uf: 'DF' }
const SP = { logradouro: 'Praça da Sé', bairro: 'Sé', localidade: 'São Paulo', uf: 'SP' }

/** `fetch` falso cujas respostas o teste solta quando e na ordem que quiser. */
function servico() {
  const pendentes = new Map<string, (r: Response) => void>()
  const fetch = vi.fn<typeof globalThis.fetch>(
    (url) => new Promise((ok) => pendentes.set(String(url).split('/ws/')[1]!.slice(0, 8), ok)),
  )
  const solta = async (cep: string, corpo: unknown, status = 200) => {
    await act(async () => {
      pendentes.get(cep)!(new Response(JSON.stringify(corpo), { status }))
      await new Promise((ok) => setTimeout(ok, 0))
    })
  }
  const opcoes: OpcoesBuscaCep = { fetch, cache: new Map<string, ResultadoBuscaCep>() }
  return { fetch, solta, opcoes }
}

interface Props {
  opcoes: OpcoesBuscaCep
  inicial?: Partial<Endereco>
  aoEncontrar?: () => void
  aoMudou?: (v: Endereco) => void
  comRef?: boolean
}

function Formulario({ opcoes, inicial, aoEncontrar, aoMudou, comRef }: Props) {
  const [valor, setValor] = useState<Endereco>({ ...VAZIO, ...inicial })
  const numero = useRef<HTMLInputElement>(null)
  const cep = useBuscaCep({
    valor,
    aoMudar: (v) => {
      aoMudou?.(v)
      setValor(v)
    },
    opcoes,
    aoEncontrar,
    refNumero: comRef ? numero : undefined,
  })
  const campo = (nome: CampoDoCep) => (
    <input
      aria-label={nome}
      value={valor[nome]}
      onChange={(e) => {
        cep.marcarEditado(nome)
        setValor({ ...valor, [nome]: e.target.value })
      }}
    />
  )
  return (
    <>
      <input aria-label="cep" value={valor.cep} onChange={(e) => cep.aoMudarCep(e.target.value)} />
      {campo('logradouro')}
      {campo('bairro')}
      {campo('cidade')}
      {campo('uf')}
      <input aria-label="numero" ref={numero} value={valor.numero} onChange={(e) => setValor({ ...valor, numero: e.target.value })} />
      <p data-testid="estado">{cep.estado}</p>
      <p data-testid="mensagem">{cep.mensagem}</p>
      <p data-testid="sugestao">{JSON.stringify(cep.sugestao)}</p>
      <button onClick={cep.aplicarSugestao}>aplicar</button>
      <button onClick={cep.descartarSugestao}>descartar</button>
      <button onClick={() => setValor({ ...VAZIO })}>limpar</button>
    </>
  )
}

const digita = (nome: string, v: string) => fireEvent.change(screen.getByLabelText(nome), { target: { value: v } })
const valorDe = (nome: string) => (screen.getByLabelText(nome) as HTMLInputElement).value
const lido = (id: string) => screen.getByTestId(id).textContent
const sugestao = () => JSON.parse(lido('sugestao')!) as unknown
const clica = (nome: string) => fireEvent.click(screen.getByRole('button', { name: nome }))

describe('useBuscaCep', () => {
  it('formata o CEP, só busca com 8 números e preenche os campos vazios, preservando os demais', async () => {
    const s = servico()
    const aoMudou = vi.fn()
    render(<Formulario opcoes={s.opcoes} inicial={{ numero: '12' }} aoMudou={aoMudou} />)
    expect(lido('mensagem')).toBe('')
    digita('cep', '7004001')
    expect(valorDe('cep')).toBe('70040-01')
    expect(s.fetch).not.toHaveBeenCalled()
    digita('cep', '70040010')
    expect(valorDe('cep')).toBe('70040-010')
    expect(lido('estado')).toBe('buscando')
    await s.solta('70040010', DF)
    expect(lido('estado')).toBe('encontrado')
    expect(lido('mensagem')).toMatch(/preenchido pelo CEP/)
    expect(aoMudou).toHaveBeenLastCalledWith({
      cep: '70040-010',
      logradouro: 'SBN Quadra 1',
      numero: '12',
      bairro: 'Asa Norte',
      cidade: 'Brasília',
      uf: 'DF',
    })
    expect(sugestao()).toBeNull()
  })

  it('não sobrescreve o que a pessoa digitou: vira sugestão, que se aplica', async () => {
    const s = servico()
    render(<Formulario opcoes={s.opcoes} />)
    digita('logradouro', 'Minha rua')
    digita('uf', 'DF')
    digita('cep', '70040010')
    await s.solta('70040010', DF)
    expect(valorDe('logradouro')).toBe('Minha rua')
    expect(valorDe('bairro')).toBe('Asa Norte')
    // o igual ao do CEP não é perguntado
    expect(sugestao()).toEqual({ logradouro: { atual: 'Minha rua', novo: 'SBN Quadra 1' } })
    expect(lido('mensagem')).toMatch(/diferente do que você digitou/)
    clica('aplicar')
    expect(valorDe('logradouro')).toBe('SBN Quadra 1')
    expect(sugestao()).toBeNull()
    // aceito, passa a ser valor do CEP: o próximo CEP troca sem perguntar
    digita('cep', '01001000')
    await s.solta('01001000', SP)
    expect(valorDe('logradouro')).toBe('Praça da Sé')
  })

  it('descartar mantém o digitado e tira a sugestão', async () => {
    const s = servico()
    render(<Formulario opcoes={s.opcoes} />)
    digita('cidade', 'Minha cidade')
    digita('cep', '70040010')
    await s.solta('70040010', DF)
    clica('descartar')
    expect(valorDe('cidade')).toBe('Minha cidade')
    expect(sugestao()).toBeNull()
    expect(lido('mensagem')).toMatch(/Mantivemos/)
  })

  it('valor que não foi a pessoa que digitou (carregado, ou do CEP anterior) é trocado sem perguntar', async () => {
    const s = servico()
    render(<Formulario opcoes={s.opcoes} inicial={{ logradouro: 'Rua antiga' }} />)
    digita('cep', '70040010')
    await s.solta('70040010', DF)
    expect(valorDe('logradouro')).toBe('SBN Quadra 1')
    expect(sugestao()).toBeNull()
  })

  it('campo digitado e depois apagado está vazio: é preenchido', async () => {
    const s = servico()
    render(<Formulario opcoes={s.opcoes} />)
    digita('bairro', 'x')
    digita('bairro', '')
    digita('cep', '70040010')
    await s.solta('70040010', DF)
    expect(valorDe('bairro')).toBe('Asa Norte')
  })

  it('resposta atrasada de um CEP anterior é ignorada', async () => {
    const s = servico()
    const aoEncontrar = vi.fn()
    render(<Formulario opcoes={s.opcoes} aoEncontrar={aoEncontrar} />)
    digita('cep', '70040010')
    digita('cep', '01001000')
    await s.solta('01001000', SP)
    await s.solta('70040010', DF)
    expect(valorDe('cidade')).toBe('São Paulo')
    expect(valorDe('cep')).toBe('01001-000')
    expect(lido('estado')).toBe('encontrado')
    expect(aoEncontrar).toHaveBeenCalledTimes(1)
  })

  it('resposta que chega depois de o CEP ficar incompleto ou de o plugin limpar o formulário não preenche nada', async () => {
    const s = servico()
    render(<Formulario opcoes={s.opcoes} />)
    digita('cep', '70040010')
    digita('cep', '7004')
    await s.solta('70040010', DF)
    expect(valorDe('cidade')).toBe('')
    expect(lido('estado')).toBe('ocioso')

    digita('cep', '01001000')
    clica('limpar')
    expect(lido('estado')).toBe('ocioso')
    await s.solta('01001000', SP)
    expect(valorDe('cidade')).toBe('')
    // e o mesmo CEP, colado de novo, volta a ser buscado (a resposta vem do cache)
    await act(async () => digita('cep', '01001000'))
    expect(valorDe('cidade')).toBe('São Paulo')
  })

  it.each([
    ['nao_encontrado', { erro: 'true' }, 200, /Não achamos/],
    ['falha', {}, 500, /Não foi possível/],
  ])('%s: só avisa, não altera campo nem chama aoEncontrar, e a pessoa segue digitando', async (estado, corpo, status, msg) => {
    const s = servico()
    const aoEncontrar = vi.fn()
    render(<Formulario opcoes={s.opcoes} inicial={{ logradouro: 'Rua A', cidade: 'C' }} aoEncontrar={aoEncontrar} comRef />)
    digita('cep', '70040010')
    await s.solta('70040010', corpo, status)
    expect(lido('estado')).toBe(estado)
    expect(lido('mensagem')).toMatch(msg)
    expect([valorDe('logradouro'), valorDe('cidade'), valorDe('bairro')]).toEqual(['Rua A', 'C', ''])
    expect(aoEncontrar).not.toHaveBeenCalled()
    expect(screen.getByLabelText('numero')).not.toHaveFocus()
    digita('bairro', 'à mão')
    expect(valorDe('bairro')).toBe('à mão')
  })

  it('00000-000 é invalido e não sai da máquina', () => {
    const s = servico()
    render(<Formulario opcoes={s.opcoes} />)
    digita('cep', '00000000')
    expect(lido('estado')).toBe('invalido')
    expect(lido('mensagem')).toMatch(/8 números/)
    expect(s.fetch).not.toHaveBeenCalled()
  })

  it('encontrado: chama aoEncontrar uma vez e foca o número', async () => {
    const s = servico()
    const aoEncontrar = vi.fn()
    render(<Formulario opcoes={s.opcoes} aoEncontrar={aoEncontrar} comRef />)
    digita('cep', '70040010')
    expect(aoEncontrar).not.toHaveBeenCalled()
    await s.solta('70040010', DF)
    expect(aoEncontrar).toHaveBeenCalledTimes(1)
    expect(aoEncontrar).toHaveBeenCalledWith(expect.objectContaining({ cidade: 'Brasília' }))
    expect(screen.getByLabelText('numero')).toHaveFocus()
  })

  it('não busca de novo o mesmo CEP enquanto ele não mudar, mesmo depois de falha', async () => {
    const s = servico()
    render(<Formulario opcoes={s.opcoes} />)
    digita('cep', '70040010')
    digita('cep', '70040-0109')
    expect(s.fetch).toHaveBeenCalledTimes(1)
    await s.solta('70040010', {}, 500)
    digita('cep', '70040-010 ')
    expect(s.fetch).toHaveBeenCalledTimes(1)
    digita('cep', '70040-01')
    digita('cep', '70040-010')
    expect(s.fetch).toHaveBeenCalledTimes(2)
  })

  it('desmontado durante a busca, a resposta não mexe no formulário nem dá aviso', async () => {
    const s = servico()
    const aoMudou = vi.fn()
    const aoEncontrar = vi.fn()
    const erros = vi.spyOn(console, 'error')
    const { unmount } = render(<Formulario opcoes={s.opcoes} aoMudou={aoMudou} aoEncontrar={aoEncontrar} />)
    digita('cep', '70040010')
    aoMudou.mockClear()
    unmount()
    await s.solta('70040010', DF)
    expect(aoMudou).not.toHaveBeenCalled()
    expect(aoEncontrar).not.toHaveBeenCalled()
    expect(erros).not.toHaveBeenCalled()
    erros.mockRestore()
  })

  it('funciona em StrictMode (efeitos montados duas vezes)', async () => {
    const s = servico()
    render(
      <StrictMode>
        <Formulario opcoes={s.opcoes} />
      </StrictMode>,
    )
    digita('cep', '70040010')
    await s.solta('70040010', DF)
    expect(valorDe('cidade')).toBe('Brasília')
  })
})
