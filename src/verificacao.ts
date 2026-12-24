// Entrada do subcaminho `@v3rtech/v3r-front/verificacao`: a verificação contra
// robô (funções puras, o hook `useProvaHumana` e o componente
// `VerificacaoHumana`).
//
// NUNCA importa CSS, direta ou indiretamente: o consumidor típico é a página
// pública de um shortcode, que não pode pagar o CSS do painel.
// `scripts/verify-consumers.mjs` reprova o build se isso mudar.

export {
  resolverProvaHumanaNoNavegador,
  buscarDesafioProvaHumana,
  CABECALHO_PROVA_HUMANA,
  CAMPO_PROVA_HUMANA,
} from './provaHumana'
export type { DesafioVerificacaoHumana, OpcoesBuscaDesafio } from './provaHumana'

export { useProvaHumana } from './useProvaHumana'
export type { EntradaProvaHumana, FaseProvaHumana, SaidaProvaHumana } from './useProvaHumana'

export { VerificacaoHumana } from './components/VerificacaoHumana'
export type { VerificacaoHumanaProps } from './components/VerificacaoHumana'
