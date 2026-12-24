import { useRef, useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, test, vi } from 'vitest'
import { useAvisoDeSaida, useCampoMoeda, useCampoTelefone } from '../campos'

const semNbsp = (t: string) => t.replace(/\u00a0/g, ' ')
const campo = (nome = 'Campo') => screen.getByLabelText(nome) as HTMLInputElement

/** Põe o texto e o cursor no campo como o navegador faria, e dispara a mudança. */
function digitar(el: HTMLInputElement, texto: string, cursor = texto.length) {
  // o setter do protótipo: o `value =` direto passa pelo controle do React e a mudança não chega ao onChange
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, texto)
  el.focus()
  el.setSelectionRange(cursor, cursor)
  fireEvent.change(el)
}

/** Digita tecla por tecla onde o cursor estiver, como a pessoa faz. */
function teclar(el: HTMLInputElement, teclas: string) {
  for (const t of teclas) {
    const i = el.selectionStart ?? el.value.length
    digitar(el, el.value.slice(0, i) + t + el.value.slice(el.selectionEnd ?? i), i + 1)
  }
}

function Telefone({ inicial = '', aoMudar }: { inicial?: string; aoMudar?: (d: string) => void }) {
  const [valor, setValor] = useState(inicial)
  const tel = useCampoTelefone({
    valor,
    aoMudar: (d) => {
      setValor(d)
      aoMudar?.(d)
    },
  })
  return (
    <>
      <input aria-label="Campo" {...tel.propsDoInput} />
      <output>{tel.digitos}</output>
      <button type="button" onClick={() => setValor('')}>Limpar</button>
      <button type="button" onClick={() => setValor('+55 11 91234-5678')}>Carregar</button>
    </>
  )
}

describe('useCampoTelefone', () => {
  test('mostra o salvo formatado, como campo de telefone', () => {
    render(<Telefone inicial="61987654321" />)
    expect(campo().value).toBe('(61) 98765-4321')
    expect(campo().type).toBe('tel')
    expect(campo().getAttribute('autocomplete')).toBe('tel-national')
  })

  test('entrega só os dígitos e mantém o cursor ao digitar no meio', () => {
    const aoMudar = vi.fn()
    render(<Telefone inicial="6134567890" aoMudar={aoMudar} />)
    digitar(campo(), '(61) 93456-7890', 6)
    expect(campo().value).toBe('(61) 93456-7890')
    expect(campo().selectionStart).toBe(6)
    expect(campo().selectionEnd).toBe(6)
    expect(aoMudar).toHaveBeenLastCalledWith('61934567890')
    expect(screen.getByRole('status').textContent).toBe('61934567890')
  })

  test('apagar o traço apaga o dígito de antes', () => {
    const aoMudar = vi.fn()
    render(<Telefone inicial="6198765432" aoMudar={aoMudar} />)
    digitar(campo(), '(61) 98765432', 9)
    expect(campo().value).toBe('(61) 9875-432')
    expect(campo().selectionStart).toBe(8)
    expect(aoMudar).toHaveBeenLastCalledWith('619875432')
  })

  test('não deve: aceitar letra, avisar mudança nem jogar o cursor para o fim', () => {
    const aoMudar = vi.fn()
    render(<Telefone inicial="619876" aoMudar={aoMudar} />)
    digitar(campo(), '(61) 98a76', 8)
    expect(campo().value).toBe('(61) 9876')
    expect(campo().selectionStart).toBe(7)
    expect(aoMudar).not.toHaveBeenCalled()
  })

  test('digitar o número inteiro num campo vazio, tecla por tecla', () => {
    render(<Telefone />)
    teclar(campo(), '61987654321')
    expect(campo().value).toBe('(61) 98765-4321')
    expect(campo().selectionStart).toBe(15)
  })

  test('valor que muda por fora aparece no campo', () => {
    render(<Telefone inicial="61987654321" />)
    fireEvent.click(screen.getByText('Limpar'))
    expect(campo().value).toBe('')
    fireEvent.click(screen.getByText('Carregar'))
    expect(campo().value).toBe('(11) 91234-5678')
  })
})

type ValorMoeda = number | string | null | undefined

function Moeda({ inicial = null, aoMudar, transformar = (c) => c }: { inicial?: ValorMoeda; aoMudar?: (c: number) => void; transformar?: (c: number) => number | null }) {
  const [valor, setValor] = useState<ValorMoeda>(inicial)
  const moeda = useCampoMoeda({
    // o plugin em JavaScript puro pode entregar texto
    valor: valor as number | null | undefined,
    aoMudar: (c) => {
      setValor(transformar(c))
      aoMudar?.(c)
    },
  })
  return (
    <>
      <input aria-label="Campo" {...moeda.propsDoInput} />
      <output>{String(moeda.centavos)}</output>
      <button type="button" onClick={() => setValor(990)}>Carregar</button>
      <button type="button" onClick={() => setValor(null)}>Limpar</button>
    </>
  )
}
const texto = () => semNbsp(campo().value)
const gravavel = () => screen.getByRole('status').textContent

describe('useCampoMoeda', () => {
  test('campo vazio sem valor; com valor, formatado (número ou texto do WordPress)', () => {
    const { unmount } = render(<Moeda />)
    expect(texto()).toBe('')
    expect(gravavel()).toBe('null')
    expect(campo().inputMode).toBe('numeric')
    unmount()
    render(<Moeda inicial="123456" />)
    expect(texto()).toBe('R$ 1.234,56')
    expect(gravavel()).toBe('123456')
  })

  test('não deve: quebrar com valor que não é número', () => {
    render(<Moeda inicial="abc" />)
    expect(texto()).toBe('')
  })

  test('digitar num campo vazio, tecla por tecla: os dígitos entram pela direita', () => {
    render(<Moeda />)
    teclar(campo(), '123456')
    expect(texto()).toBe('R$ 1.234,56')
    expect(campo().selectionStart).toBe(11)
    expect(gravavel()).toBe('123456')
  })

  test('digitar no meio entrega os centavos e mantém o cursor', () => {
    const aoMudar = vi.fn()
    render(<Moeda inicial={23456} aoMudar={aoMudar} />)
    digitar(campo(), 'R$ 1234,56', 4)
    expect(texto()).toBe('R$ 1.234,56')
    expect(campo().selectionStart).toBe(4)
    expect(campo().selectionEnd).toBe(4)
    expect(aoMudar).toHaveBeenLastCalledWith(123456)
    expect(gravavel()).toBe('123456')
  })

  test('apagar a vírgula não muda o valor nem avisa o plugin', () => {
    const aoMudar = vi.fn()
    render(<Moeda inicial={123456} aoMudar={aoMudar} />)
    digitar(campo(), 'R$ 1.23456', 8)
    expect(texto()).toBe('R$ 1.234,56')
    expect(campo().selectionStart).toBe(8)
    expect(aoMudar).not.toHaveBeenCalled()
  })

  test('colar um valor', () => {
    const aoMudar = vi.fn()
    render(<Moeda aoMudar={aoMudar} />)
    digitar(campo(), '1.500,00')
    expect(texto()).toBe('R$ 1.500,00')
    expect(campo().selectionStart).toBe(11)
    expect(aoMudar).toHaveBeenLastCalledWith(150000)
  })

  test('valor que muda por fora aparece no campo', () => {
    render(<Moeda inicial={5} />)
    fireEvent.click(screen.getByText('Carregar'))
    expect(texto()).toBe('R$ 9,90')
    fireEvent.click(screen.getByText('Limpar'))
    expect(texto()).toBe('')
  })

  test('o limite imposto pelo plugin volta ao campo', () => {
    render(<Moeda inicial={100} transformar={(c) => Math.min(c, 1000)} />)
    digitar(campo(), '999999')
    expect(texto()).toBe('R$ 10,00')
  })

  test('campo opcional: o plugin que guarda 0 como vazio vê o campo vazio de novo', () => {
    render(<Moeda inicial={5} transformar={(c) => c || null} />)
    digitar(campo(), '')
    expect(texto()).toBe('')
    expect(gravavel()).toBe('null')
  })

  test('não deve: aceitar número grande demais para ser exato', () => {
    const aoMudar = vi.fn()
    render(<Moeda inicial={123} aoMudar={aoMudar} />)
    digitar(campo(), '99999999999999999999')
    expect(texto()).toBe('R$ 1,23')
    expect(aoMudar).not.toHaveBeenCalled()
  })

  test('usa o ref do plugin no input', () => {
    let doPlugin: HTMLInputElement | null = null
    function ComRef() {
      const ref = useRef<HTMLInputElement | null>(null)
      const moeda = useCampoMoeda({ valor: 1, aoMudar: () => {}, ref })
      return (
        <>
          <input aria-label="Campo" {...moeda.propsDoInput} />
          <button type="button" onClick={() => (doPlugin = ref.current)}>Ler</button>
        </>
      )
    }
    render(<ComRef />)
    fireEvent.click(screen.getByText('Ler'))
    expect(doPlugin).toBe(campo())
  })
})

/** Simula a saída da página e diz se o navegador perguntaria antes. */
function sairPergunta(): boolean {
  const evento = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(evento)
  return evento.defaultPrevented
}

function Formulario({ sujo }: { sujo: boolean }) {
  const { liberar } = useAvisoDeSaida(sujo)
  return <button type="button" onClick={liberar}>Liberar</button>
}

describe('useAvisoDeSaida', () => {
  test('não deve perguntar sem alteração', () => {
    render(<Formulario sujo={false} />)
    expect(sairPergunta()).toBe(false)
  })

  test('liga com alteração, desliga ao salvar e ao desmontar', () => {
    const { rerender, unmount } = render(<Formulario sujo />)
    expect(sairPergunta()).toBe(true)
    rerender(<Formulario sujo={false} />)
    expect(sairPergunta()).toBe(false)
    rerender(<Formulario sujo />)
    expect(sairPergunta()).toBe(true)
    unmount()
    expect(sairPergunta()).toBe(false)
  })

  test('liberar vale para a saída provocada pelo plugin e acaba quando a alteração muda', () => {
    const { rerender } = render(<Formulario sujo />)
    fireEvent.click(screen.getByText('Liberar'))
    expect(sairPergunta()).toBe(false)
    rerender(<Formulario sujo={false} />)
    rerender(<Formulario sujo />)
    expect(sairPergunta()).toBe(true)
  })
})
