// Entrada do subcaminho `@v3rtech/v3r-front/pure` (V3RFront-Code#1): só as
// funções puras do pacote — sem componente, sem React, sem CSS.
//
// Por que existe: o `import` principal (`@v3rtech/v3r-front`) resolvido para o
// navegador leva `import './v3r-front.css'` incondicional. Quem adota só a
// guarda de rota (`canOpen`) ou só a montagem de chamada REST pagaria o CSS
// inteiro dos componentes que não usa (medido no V3RHelp: 38,45KB -> 114,35KB).
// Este arquivo NUNCA importa CSS nem componente, direta ou indiretamente — o
// `scripts/verify-consumers.mjs` reprova o build se um consumidor que importe
// só este subcaminho receber CSS. Função pura nova do pacote entra aqui E em
// `index.ts`.
//
// O nome é `pure` (e não `access`) porque o subcaminho abriga também a
// montagem de URL REST, que nada tem a ver com acesso.

export { canOpen } from './access'
export type { AccessMap } from './access'

export { buildRestUrl } from './rest'
export type { RestParams, RestParamValue } from './rest'

export { digitosDoCep, formatarCep, validarFormatoCep, buscarEnderecoPorCep } from './cep'
export type { EnderecoPorCep, ResultadoBuscaCep, OpcoesBuscaCep } from './cep'

export { parseMoedaBRL, formatarMoedaBRL, aplicarMascaraBRLComCursor } from './brasil'
export { digitosDoTelefone, formatarTelefone, aplicarMascaraTelefoneComCursor, validarTelefone } from './brasil'
