// Aviso ao sair da página com alteração não salva.
//
// Porte de `useAvisoDeSaida` (`AvisoDeSaida.tsx`, V3RLib `packages/ui`, issue
// 235), só a parte do `beforeunload`. No wp-admin não há o roteador de que o
// diálogo de três saídas de lá depende: clicar no menu, fechar a aba e
// recarregar são saída de página inteira, e o aviso nativo do navegador cobre
// todos (a frase é do navegador, não nossa). Um diálogo próprio por cima
// perguntaria duas vezes a mesma coisa.
import { useCallback, useEffect, useRef } from 'react'

export interface SaidaAvisoDeSaida {
  /**
   * Chame logo antes de uma saída que o PLUGIN provoca de propósito: envio
   * clássico de formulário (depois da validação) ou redirecionamento depois de
   * salvar. Vale até `sujo` mudar.
   */
  liberar: () => void
}

export function useAvisoDeSaida(sujo: boolean): SaidaAvisoDeSaida {
  const liberado = useRef(false)

  useEffect(() => {
    liberado.current = false
    if (!sujo) return
    const aviso = (e: BeforeUnloadEvent) => {
      if (liberado.current) return
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', aviso)
    return () => window.removeEventListener('beforeunload', aviso)
  }, [sujo])

  const liberar = useCallback(() => {
    liberado.current = true
  }, [])

  return { liberar }
}
