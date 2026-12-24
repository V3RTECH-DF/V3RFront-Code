// Campo de telefone sem tela: o plugin tem o próprio `<input>`, o hook aplica a
// máscara e segura o cursor.
//
// A lógica é a de `CampoTelefone.tsx` da V3RLib (`packages/ui`), sem o visual
// do kit (rótulo, erro, classes), que é do plugin.
import { useLayoutEffect, useRef, useState, type ChangeEvent, type RefObject } from 'react'
import { aplicarMascaraTelefoneComCursor, digitosDoTelefone, formatarTelefone } from './brasil'

export interface EntradaCampoTelefone {
  /** O telefone guardado pelo plugin. Aceita os dígitos ou o texto já formatado; vazio, `null` ou `undefined` = campo vazio. */
  valor: string | null | undefined
  /** Recebe os dígitos (até 11, sem +55) quando mudam. */
  aoMudar: (digitos: string) => void
  /** Se o plugin já tem um ref no `<input>` (foco, rolagem), passe aqui. */
  ref?: RefObject<HTMLInputElement | null>
}

export interface SaidaCampoTelefone {
  /** O texto que está no campo: "(61) 98765-4321". */
  texto: string
  /** O que gravar: só os dígitos, "61987654321". */
  digitos: string
  /** Espalhe no `<input>`: `<input {...campo.propsDoInput} />`. */
  propsDoInput: {
    ref: RefObject<HTMLInputElement | null>
    type: 'tel'
    inputMode: 'tel'
    autoComplete: 'tel-national'
    value: string
    onChange: (evento: ChangeEvent<HTMLInputElement>) => void
  }
}

export function useCampoTelefone({ valor, aoMudar, ref }: EntradaCampoTelefone): SaidaCampoTelefone {
  const [texto, setTexto] = useState(() => formatarTelefone(valor ?? ''))
  const refProprio = useRef<HTMLInputElement | null>(null)
  const campo = ref ?? refProprio
  const cursorPendente = useRef<number | null>(null)

  // valor que muda por fora (o plugin carrega ou limpa) aparece no campo
  if (digitosDoTelefone(texto) !== digitosDoTelefone(valor ?? '')) {
    const novo = formatarTelefone(valor ?? '')
    if (novo !== texto) setTexto(novo)
  }

  useLayoutEffect(() => {
    const el = campo.current
    if (el && cursorPendente.current !== null && document.activeElement === el) el.setSelectionRange(cursorPendente.current, cursorPendente.current)
    cursorPendente.current = null
  })

  const onChange = (evento: ChangeEvent<HTMLInputElement>) => {
    const el = evento.currentTarget
    const r = aplicarMascaraTelefoneComCursor(texto, el.value, el.selectionStart ?? el.value.length)
    // põe já o texto e o cursor no campo: o React não mexe no que já está igual, e o cursor não pula para o fim
    el.value = r.texto
    el.setSelectionRange(r.cursor, r.cursor)
    cursorPendente.current = r.cursor
    setTexto(r.texto)
    if (r.digitos !== digitosDoTelefone(texto)) aoMudar(r.digitos)
  }

  return {
    texto,
    digitos: digitosDoTelefone(texto),
    propsDoInput: { ref: campo, type: 'tel', inputMode: 'tel', autoComplete: 'tel-national', value: texto, onChange },
  }
}
