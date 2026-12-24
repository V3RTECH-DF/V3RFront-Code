// Verificação contra robô pronta para pôr dentro de um formulário. NUNCA importa
// CSS: sai no subcaminho `/verificacao`, para a página pública de um shortcode.
// Texto e botão herdam o estilo do tema; só a disposição em linha é daqui.
import { CAMPO_PROVA_HUMANA } from '../provaHumana'
import { useProvaHumana, type EntradaProvaHumana } from '../useProvaHumana'

export interface VerificacaoHumanaProps extends EntradaProvaHumana {
  /** Nome do campo oculto do formulário. Padrão: "provaHumana". */
  nome?: string
  className?: string
}

export function VerificacaoHumana({ nome = CAMPO_PROVA_HUMANA, className, ...entrada }: VerificacaoHumanaProps) {
  const { fase, prova, mensagem, renovar } = useProvaHumana(entrada)
  return (
    <div
      className={['v3r-verificacao-humana', className].filter(Boolean).join(' ')}
      style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75em' }}
      data-fase={fase}
    >
      <p role="status" aria-live="polite" style={{ margin: 0 }}>
        {mensagem}
      </p>
      {fase === 'falhou' && (
        <button type="button" onClick={renovar}>
          Tentar de novo
        </button>
      )}
      <input type="hidden" name={nome} value={prova ?? ''} />
    </div>
  )
}
