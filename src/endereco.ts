// Entrada do subcaminho `@v3rtech/v3r-front/endereco` (V3RFront-Code#5): a
// busca de endereço pelo CEP — funções puras e o hook `useBuscaCep`.
//
// NUNCA importa CSS nem componente, direta ou indiretamente: o consumidor
// típico é a página pública de um shortcode, que não pode pagar o CSS do
// painel. `scripts/verify-consumers.mjs` reprova o build se isso mudar.

export { digitosDoCep, formatarCep, validarFormatoCep, buscarEnderecoPorCep } from './cep'
export type { EnderecoPorCep, ResultadoBuscaCep, OpcoesBuscaCep } from './cep'

export { useBuscaCep } from './useBuscaCep'
export type {
  CampoDoCep,
  EntradaBuscaCep,
  EstadoBuscaCep,
  SaidaBuscaCep,
  SugestaoCep,
  ValorEnderecoCep,
} from './useBuscaCep'
