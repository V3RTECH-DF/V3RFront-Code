// Entrada do subcaminho `@v3rtech/v3r-front/campos`: os campos de dinheiro e de
// telefone e o aviso ao sair sem salvar, sem tela (o `<input>` e o formulário
// são do plugin). O aviso mora aqui porque tem o mesmo consumidor (quem tem
// formulário) e a mesma garantia.
//
// NUNCA importa CSS nem componente, direta ou indiretamente.
// `scripts/verify-consumers.mjs` reprova o build se isso mudar.

export { parseMoedaBRL, formatarMoedaBRL, aplicarMascaraBRLComCursor } from './brasil'
export { digitosDoTelefone, formatarTelefone, aplicarMascaraTelefoneComCursor, validarTelefone } from './brasil'

export { useCampoMoeda } from './useCampoMoeda'
export type { EntradaCampoMoeda, SaidaCampoMoeda } from './useCampoMoeda'

export { useCampoTelefone } from './useCampoTelefone'
export type { EntradaCampoTelefone, SaidaCampoTelefone } from './useCampoTelefone'

export { useAvisoDeSaida } from './useAvisoDeSaida'
export type { SaidaAvisoDeSaida } from './useAvisoDeSaida'
