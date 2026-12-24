// A verificação contra robô como hook: o plugin desenha o que quiser em volta.
// A lógica é a do componente `VerificacaoHumana` da V3RLib (ver
// `provaHumana.ts`).
import { useCallback, useEffect, useRef, useState } from 'react'
import { buscarDesafioProvaHumana, resolverProvaHumanaNoNavegador, type DesafioVerificacaoHumana } from './provaHumana'

export type FaseProvaHumana = 'verificando' | 'pronto' | 'falhou'

export interface EntradaProvaHumana {
  /** A finalidade combinada com o servidor (ex.: "contato-enviar"). */
  finalidade: string
  /** Endereço pronto da rota do desafio. Dispensável só com `obterDesafio`. */
  urlDesafio?: string
  /** Troca a busca do desafio (padrão: `GET urlDesafio?finalidade=...`, sem cookie). */
  obterDesafio?: (finalidade: string) => Promise<DesafioVerificacaoHumana>
  /** A prova pronta (`null` enquanto não há prova válida: verificando, falhou ou venceu). */
  aoProva?: (prova: string | null) => void
}

export interface SaidaProvaHumana {
  fase: FaseProvaHumana
  prova: string | null
  /** Texto pronto para uma região `aria-live`. */
  mensagem: string
  /** Pede outro desafio: depois de uma falha e depois de cada envio (a prova vale uma vez). */
  renovar: () => void
}

const MENSAGENS = {
  verificando: 'Verificando que você não é um robô…',
  pronto: 'Pronto: verificação concluída.',
  falhou: 'Não foi possível verificar. Confira a conexão e tente de novo.',
} as const satisfies Record<FaseProvaHumana, string>

type Estado = { fase: 'verificando' } | { fase: 'pronto'; prova: string } | { fase: 'falhou' }

export function useProvaHumana(entrada: EntradaProvaHumana): SaidaProvaHumana {
  const { finalidade, urlDesafio } = entrada
  const [estado, setEstado] = useState<Estado>({ fase: 'verificando' })
  const [rodada, setRodada] = useState(0)
  // Em ref, e não nas dependências do efeito: o plugin costuma passar função
  // escrita na própria renderização, que seria "nova" a cada vez e recomeçaria
  // a verificação sem parar.
  const entradaAtual = useRef(entrada)
  entradaAtual.current = entrada

  useEffect(() => {
    const controle = new AbortController()
    let vencimento: ReturnType<typeof setTimeout> | undefined
    setEstado({ fase: 'verificando' })
    entradaAtual.current.aoProva?.(null)
    ;(async () => {
      try {
        const { obterDesafio } = entradaAtual.current
        let d: DesafioVerificacaoHumana
        if (obterDesafio) d = await obterDesafio(finalidade)
        else if (urlDesafio) d = await buscarDesafioProvaHumana(urlDesafio, finalidade)
        else throw new Error('falta urlDesafio')
        if (typeof d?.desafio !== 'string' || typeof d.dificuldade !== 'number') throw new Error('desafio inválido')
        const prova = await resolverProvaHumanaNoNavegador(d.desafio, d.dificuldade, controle.signal)
        if (controle.signal.aborted) return
        setEstado({ fase: 'pronto', prova })
        entradaAtual.current.aoProva?.(prova)
        // Perto de vencer, busca outro desafio (a prova vencida o servidor recusa).
        const resta = typeof d.expiraEm === 'number' ? d.expiraEm - Date.now() - 5000 : 0
        if (resta > 0) vencimento = setTimeout(() => setRodada((n) => n + 1), resta)
      } catch {
        if (controle.signal.aborted) return
        setEstado({ fase: 'falhou' })
        entradaAtual.current.aoProva?.(null)
      }
    })()
    return () => {
      controle.abort()
      if (vencimento) clearTimeout(vencimento)
    }
  }, [finalidade, urlDesafio, rodada])

  const renovar = useCallback(() => setRodada((n) => n + 1), [])

  return { fase: estado.fase, prova: estado.fase === 'pronto' ? estado.prova : null, mensagem: MENSAGENS[estado.fase], renovar }
}
