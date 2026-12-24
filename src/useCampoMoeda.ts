// Campo de dinheiro sem tela: o plugin tem o próprio `<input>`, o hook aplica a
// máscara de centavos (os dígitos entram pela direita) e segura o cursor.
//
// A V3RLib não tem um campo de moeda no kit: a máscara é
// `aplicarMascaraBRLComCursor` (`packages/brasil`) e o uso de referência é o da
// vitrine (`apps/vitrine/src/App.tsx`). A forma do hook espelha a do telefone
// (`CampoTelefone.tsx`). Duas diferenças: o cursor é reposto no mesmo evento
// (a vitrine usa `requestAnimationFrame`, que deixa o cursor piscar no fim), e
// número grande demais para ser exato é recusado.
import { useLayoutEffect, useRef, useState, type ChangeEvent, type RefObject } from 'react'
import { aplicarMascaraBRLComCursor, formatarMoedaBRL } from './brasil'

export interface EntradaCampoMoeda {
  /** O valor em CENTAVOS (1234,56 = 123456). `null`, `undefined` ou vazio = campo vazio. Não é para valor negativo. */
  valor: number | null | undefined
  /** Recebe os centavos quando mudam. Apagar tudo entrega `0`. */
  aoMudar: (centavos: number) => void
  /** Se o plugin já tem um ref no `<input>` (foco, rolagem), passe aqui. */
  ref?: RefObject<HTMLInputElement | null>
}

export interface SaidaCampoMoeda {
  /** O texto que está no campo: "R$ 1.234,56". */
  texto: string
  /** O que gravar: os centavos, ou `null` com o campo vazio. */
  centavos: number | null
  /** Espalhe no `<input>`: `<input {...campo.propsDoInput} />`. */
  propsDoInput: {
    ref: RefObject<HTMLInputElement | null>
    type: 'text'
    inputMode: 'numeric'
    value: string
    onChange: (evento: ChangeEvent<HTMLInputElement>) => void
  }
}

// o plugin em JavaScript puro pode entregar o número como texto (meta do
// WordPress) ou um valor que não é número
const emCentavos = (valor: unknown): number | null => {
  if (valor === null || valor === undefined || valor === '') return null
  const n = Math.round(Number(valor))
  return Number.isSafeInteger(n) ? n : null
}
const centavosDoTexto = (texto: string): number | null => {
  const digitos = texto.replace(/\D/g, '')
  return digitos === '' ? null : Number(digitos)
}
const formatar = (centavos: number | null): string => (centavos === null ? '' : formatarMoedaBRL(centavos))

export function useCampoMoeda({ valor, aoMudar, ref }: EntradaCampoMoeda): SaidaCampoMoeda {
  const doPlugin = emCentavos(valor)
  const [texto, setTexto] = useState(() => formatar(doPlugin))
  const refProprio = useRef<HTMLInputElement | null>(null)
  const campo = ref ?? refProprio
  const cursorPendente = useRef<number | null>(null)

  // valor que muda por fora (o plugin carrega, limpa ou limita) aparece no campo
  if (centavosDoTexto(texto) !== doPlugin) {
    const novo = formatar(doPlugin)
    if (novo !== texto) setTexto(novo)
  }

  useLayoutEffect(() => {
    const el = campo.current
    if (el && cursorPendente.current !== null && document.activeElement === el) el.setSelectionRange(cursorPendente.current, cursorPendente.current)
    cursorPendente.current = null
  })

  const onChange = (evento: ChangeEvent<HTMLInputElement>) => {
    const el = evento.currentTarget
    const digitado = el.value
    const posicao = el.selectionStart ?? digitado.length
    const r = aplicarMascaraBRLComCursor(texto, digitado, posicao)
    const cabe = r.centavos === null || Number.isSafeInteger(r.centavos)
    const novo = cabe ? r.texto : texto
    const cursor = cabe ? r.cursor : Math.max(0, posicao - (digitado.length - texto.length))
    el.value = novo
    el.setSelectionRange(cursor, cursor)
    cursorPendente.current = cursor
    setTexto(novo)
    if (cabe && r.centavos !== null && r.centavos !== centavosDoTexto(texto)) aoMudar(r.centavos)
  }

  return {
    texto,
    centavos: centavosDoTexto(texto),
    propsDoInput: { ref: campo, type: 'text', inputMode: 'numeric', value: texto, onChange },
  }
}
