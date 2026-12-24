// Busca de endereço pelo CEP, sem tela (V3RFront-Code#5): o plugin tem os
// próprios campos e o hook cuida da corrida entre buscas e de não sobrescrever
// o que a pessoa digitou. A lógica segue a de `CamposEndereco.tsx` da V3RLib
// (`packages/ui`), com uma diferença de comportamento: lá o campo digitado é
// simplesmente mantido; aqui o valor do CEP vira `sugestao`, para o plugin
// perguntar.
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  buscarEnderecoPorCep,
  digitosDoCep,
  formatarCep,
  validarFormatoCep,
  type EnderecoPorCep,
  type OpcoesBuscaCep,
  type ResultadoBuscaCep,
} from './cep'

/** O mínimo que o objeto de endereço do plugin precisa ter. Campos a mais são preservados. */
export interface ValorEnderecoCep {
  cep: string
  logradouro: string
  bairro: string
  cidade: string
  uf: string
}

/** Os campos que a busca preenche. */
export type CampoDoCep = 'logradouro' | 'bairro' | 'cidade' | 'uf'

export type EstadoBuscaCep = 'ocioso' | 'buscando' | 'encontrado' | 'nao_encontrado' | 'invalido' | 'falha'

export type SugestaoCep = Partial<Record<CampoDoCep, { atual: string; novo: string }>>

export interface EntradaBuscaCep<T extends ValorEnderecoCep> {
  /** O endereço, controlado pelo plugin. */
  valor: T
  aoMudar: (novoValor: T) => void
  /** Opções da busca (`fetch`, `tempoLimiteMs`, `url`, `cache`). */
  opcoes?: OpcoesBuscaCep
  /** Chamado depois de preencher, só quando o CEP é encontrado. */
  aoEncontrar?: (endereco: EnderecoPorCep) => void
  /**
   * Campo que recebe o foco quando o CEP é encontrado (o número). Só recebe se
   * o foco ainda estiver no campo do CEP quando a resposta chega.
   */
  refNumero?: { readonly current: { focus: () => void } | null }
  /**
   * O campo do CEP. Sem ele, vale o elemento que tinha o foco na última chamada
   * de `aoMudarCep`.
   */
  refCep?: { readonly current: Element | null }
}

export interface SaidaBuscaCep {
  estado: EstadoBuscaCep
  /** Texto pronto para uma região `aria-live`; vazio quando ocioso. */
  mensagem: string
  /** `onChange` do campo CEP: formata, grava em `valor.cep` e busca ao completar 8 números. */
  aoMudarCep: (texto: string) => void
  /** Chame quando a pessoa digitar em logradouro, bairro, cidade ou UF. */
  marcarEditado: (campo: CampoDoCep) => void
  /** O que o CEP traz diferente do que a pessoa digitou; `null` se não há o que perguntar. */
  sugestao: SugestaoCep | null
  aplicarSugestao: () => void
  descartarSugestao: () => void
}

const CAMPOS: readonly CampoDoCep[] = ['logradouro', 'bairro', 'cidade', 'uf']
/** Os que um CEP geral de cidade traz vazios (cidade e UF sempre vêm). */
const PODEM_VIR_VAZIOS: readonly CampoDoCep[] = ['logradouro', 'bairro']

/** Elemento com o foco agora; `null` quando não é nenhum (o `body`). */
const focado = (): Element | null => {
  const el = document.activeElement
  return el === document.body ? null : el
}

const MENSAGENS = {
  ocioso: '',
  buscando: 'Buscando o endereço…',
  encontrado: 'Endereço preenchido pelo CEP. Confira e complete o número.',
  nao_encontrado: 'Não achamos este CEP. Preencha o endereço à mão.',
  invalido: 'Digite o CEP com 8 números, como 70040-010.',
  falha: 'Não foi possível buscar o endereço agora. Preencha à mão.',
} as const satisfies Record<EstadoBuscaCep, string>

const COM_SUGESTAO = 'O CEP traz um endereço diferente do que você digitou. Escolha se quer trocar.'
const SUGESTAO_DESCARTADA = 'Mantivemos o que você digitou. Confira e complete o número.'

// o plugin em JavaScript puro pode deixar um campo `undefined` ou `null`
const texto = (v: unknown): string => String(v ?? '')

interface Situacao {
  estado: EstadoBuscaCep
  /** CEP (só dígitos) a que a situação se refere. */
  cep: string
  descartada?: boolean
}

interface Proposta {
  cep: string
  campos: Partial<Record<CampoDoCep, string>>
}

const OCIOSO: Situacao = { estado: 'ocioso', cep: '' }

export function useBuscaCep<T extends ValorEnderecoCep>(entrada: EntradaBuscaCep<T>): SaidaBuscaCep {
  const [situacao, setSituacao] = useState<Situacao>(OCIOSO)
  const [proposta, setProposta] = useState<Proposta | null>(null)

  // Tudo que a resposta da busca lê vem de ref: ela chega depois, quando os
  // valores da renderização que a disparou já estão velhos.
  const entradaAtual = useRef(entrada)
  entradaAtual.current = entrada
  const atual = useRef(entrada.valor)
  atual.current = entrada.valor
  const propostaAtual = useRef(proposta)
  propostaAtual.current = proposta
  const editados = useRef(new Set<CampoDoCep>())
  // o que o hook escreveu a partir de um CEP e a pessoa não mexeu depois
  const doCep = useRef(new Map<CampoDoCep, string>())
  const focoAoBuscar = useRef<Element | null>(null)
  const busca = useRef(0)
  const ultimoBuscado = useRef<string | null>(null)
  const montado = useRef(true)

  useEffect(() => {
    montado.current = true
    return () => {
      // depois de sair da tela nenhuma resposta da busca mexe no formulário do plugin
      montado.current = false
      busca.current++
    }
  }, [])

  const mudar = useCallback((parcial: Partial<ValorEnderecoCep>) => {
    const novo = { ...atual.current, ...parcial }
    atual.current = novo
    entradaAtual.current.aoMudar(novo)
  }, [])

  // grava valores que vieram de um CEP: deixam de contar como digitados
  const preencher = useCallback(
    (campos: Partial<Record<CampoDoCep, string>>) => {
      for (const campo of CAMPOS) {
        const novo = campos[campo]
        if (novo === undefined) continue
        editados.current.delete(campo)
        doCep.current.set(campo, novo)
      }
      mudar(campos)
    },
    [mudar],
  )

  const buscarCep = useCallback(
    (cep: string) => {
      const minha = ++busca.current
      ultimoBuscado.current = cep
      // o que o formulário tinha ao começar a consulta: campo que mudou depois não é sobrescrito
      const aoConsultar = atual.current
      setSituacao({ estado: 'buscando', cep })
      setProposta(null)
      buscarEnderecoPorCep(cep, entradaAtual.current.opcoes)
        .catch((): ResultadoBuscaCep => ({ tipo: 'falha' }))
        .then((r) => {
          // resposta de um CEP que a pessoa já trocou, ou de tela que já saiu, não vale
          if (!montado.current || minha !== busca.current) return
          if (digitosDoCep(atual.current.cep) !== cep) {
            // o plugin trocou o CEP por fora: esquece esta busca
            ultimoBuscado.current = null
            setSituacao(OCIOSO)
            return
          }
          if (r.tipo !== 'encontrado') {
            setSituacao({ estado: r.tipo, cep })
            return
          }
          const vindo: Partial<Record<CampoDoCep, string>> = {}
          const perguntar: Partial<Record<CampoDoCep, string>> = {}
          for (const campo of CAMPOS) {
            const novo = r.endereco[campo]
            const tem = texto(atual.current[campo])
            if (!novo) {
              // CEP geral de cidade: a rua e o bairro do CEP anterior não são deste
              if (PODEM_VIR_VAZIOS.includes(campo) && tem !== '' && doCep.current.get(campo) === tem) vindo[campo] = ''
              continue
            }
            if (tem === novo) {
              if (!editados.current.has(campo)) doCep.current.set(campo, novo)
              continue
            }
            const daPessoa = editados.current.has(campo) || tem !== texto(aoConsultar[campo])
            if (tem.trim() !== '' && daPessoa) perguntar[campo] = novo
            else vindo[campo] = novo
          }
          setSituacao({ estado: 'encontrado', cep })
          if (Object.keys(perguntar).length > 0) setProposta({ cep, campos: perguntar })
          // nada a preencher: não chama aoMudar, para não marcar o formulário como alterado à toa
          if (Object.keys(vindo).length > 0) preencher(vindo)
          // o foco só vai ao número se a pessoa ainda está no campo do CEP
          const { refCep, refNumero } = entradaAtual.current
          const campoCep = refCep ? refCep.current : focoAoBuscar.current
          if (campoCep && campoCep === focado()) refNumero?.current?.focus()
          entradaAtual.current.aoEncontrar?.(r.endereco)
        })
    },
    [preencher],
  )

  const aoMudarCep = useCallback(
    (digitado: string) => {
      const antes = digitosDoCep(atual.current.cep)
      const cep = digitosDoCep(digitado)
      focoAoBuscar.current = focado()
      mudar({ cep: formatarCep(cep) })
      if (cep.length === 8 && validarFormatoCep(cep)) {
        // o mesmo CEP, sem ter mudado desde a última busca, não é buscado de novo
        if (cep !== ultimoBuscado.current || cep !== antes) buscarCep(cep)
        return
      }
      busca.current++
      ultimoBuscado.current = null
      setProposta(null)
      setSituacao(cep.length === 8 ? { estado: 'invalido', cep } : OCIOSO)
    },
    [mudar, buscarCep],
  )

  const marcarEditado = useCallback((campo: CampoDoCep) => {
    editados.current.add(campo)
    doCep.current.delete(campo)
  }, [])

  const encerrarProposta = useCallback((descartada: boolean) => {
    propostaAtual.current = null
    setProposta(null)
    setSituacao((s) => ({ ...s, descartada }))
  }, [])

  const aplicarSugestao = useCallback(() => {
    const p = propostaAtual.current
    if (!p || p.cep !== digitosDoCep(atual.current.cep)) return
    encerrarProposta(false)
    // o que passa a estar no campo veio do CEP: o próximo CEP pode trocar
    preencher(p.campos)
  }, [preencher, encerrarProposta])

  const descartarSugestao = useCallback(() => {
    if (propostaAtual.current) encerrarProposta(true)
  }, [encerrarProposta])

  // Situação e sugestão valem só para o CEP que está no campo: se o plugin
  // carregar ou limpar o formulário por fora, elas somem.
  const cepNoCampo = digitosDoCep(entrada.valor.cep)
  const vale = situacao.cep === cepNoCampo
  const estado = vale ? situacao.estado : 'ocioso'

  const perguntas: SugestaoCep = {}
  if (proposta && proposta.cep === cepNoCampo) {
    for (const campo of CAMPOS) {
      const novo = proposta.campos[campo]
      const tem = texto(entrada.valor[campo])
      if (novo === undefined || tem === novo) continue
      perguntas[campo] = { atual: tem, novo }
    }
  }
  const sugestao = Object.keys(perguntas).length > 0 ? perguntas : null

  let mensagem: string = MENSAGENS[estado]
  if (sugestao) mensagem = COM_SUGESTAO
  else if (estado === 'encontrado' && situacao.descartada) mensagem = SUGESTAO_DESCARTADA

  return { estado, mensagem, aoMudarCep, marcarEditado, sugestao, aplicarSugestao, descartarSugestao }
}
