// CEP: formato e busca do endereço num serviço público (V3RFront-Code#5).
//
// CÓPIA FIEL de `@v3rtech-df/brasil` (V3RLib, `packages/brasil/src/index.ts`,
// bloco "CEP (issue 393)" — as issues citadas abaixo são de lá). É cópia, e não
// dependência, porque este pacote não pode depender de `@v3rtech-df/*`.
// Correção feita na origem precisa ser trazida para cá, e vice-versa.
//
// Funções puras, sem React e sem CSS: entram em `pure.ts`, `endereco.ts` e
// `index.ts`.

/** Só os dígitos do CEP, até 8. */
export function digitosDoCep(texto: string): string {
  return String(texto ?? "").replace(/\D/g, "").slice(0, 8);
}

/** CEP formatando enquanto a pessoa digita: "70040-010". */
export function formatarCep(texto: string): string {
  const d = digitosDoCep(texto);
  return d.length <= 5 ? d : `${d.slice(0, 5)}-${d.slice(5)}`;
}

/** Formato do CEP: 8 números, com ou sem traço ("70040-010" ou "70040010"); "00000-000" não vale. Não confere se o CEP existe. */
export function validarFormatoCep(texto: string): boolean {
  const t = String(texto ?? "").trim();
  return /^\d{5}-?\d{3}$/.test(t) && !/^0+$/.test(t.replace("-", ""));
}

export interface EnderecoPorCep {
  /** Os 8 dígitos. */
  cep: string;
  logradouro: string;
  bairro: string;
  cidade: string;
  /** Sigla do estado, 2 letras maiúsculas. */
  uf: string;
}

export type ResultadoBuscaCep =
  | { tipo: "encontrado"; endereco: EnderecoPorCep }
  | { tipo: "nao_encontrado" }
  | { tipo: "invalido" }
  | { tipo: "falha" };

export interface OpcoesBuscaCep {
  /** Padrão: o `fetch` global. */
  fetch?: typeof fetch;
  /** Desiste depois deste tempo, com `falha`. Padrão 4000 ms. */
  tempoLimiteMs?: number;
  /** Endereço do serviço para um CEP (8 dígitos). Padrão: ViaCEP. O serviço precisa responder no formato do ViaCEP. */
  url?: (cep: string) => string;
  /** Onde guardar os CEPs já buscados (encontrados e não encontrados; falha não fica). Padrão: um guardado comum à página. */
  cache?: Map<string, ResultadoBuscaCep>;
}

const CEPS_BUSCADOS = new Map<string, ResultadoBuscaCep>();
const MAXIMO_CEPS_GUARDADOS = 200;

function textoDe(v: unknown, max: number): string | null {
  if (v === undefined || v === null) return "";
  if (typeof v !== "string" || v.length > max) return null;
  return v.trim();
}

/**
 * Busca o endereço de um CEP num serviço público (padrão: ViaCEP). Só o CEP sai da máquina: sem cookie, sem a referência
 * da página e sem corpo. Formato inválido nem sai (`invalido`); o serviço não conhecer o CEP é `nao_encontrado`; rede,
 * erro do serviço, tempo-limite ou resposta fora do contrato é `falha` (nunca lança). Quem chama segue com o preenchimento
 * à mão em qualquer caso que não seja `encontrado`.
 */
export async function buscarEnderecoPorCep(cep: string, opcoes: OpcoesBuscaCep = {}): Promise<ResultadoBuscaCep> {
  if (!validarFormatoCep(cep)) return { tipo: "invalido" };
  const d = digitosDoCep(cep);
  const cache = opcoes.cache ?? CEPS_BUSCADOS;
  const guardado = cache.get(d);
  if (guardado) return guardado;
  const buscar = opcoes.fetch ?? globalThis.fetch;
  if (typeof buscar !== "function") return { tipo: "falha" };
  const url = (opcoes.url ?? ((c: string) => `https://viacep.com.br/ws/${c}/json/`))(d);
  const controle = new AbortController();
  const relogio = setTimeout(() => controle.abort(), Math.max(1, opcoes.tempoLimiteMs ?? 4000));
  let resultado: ResultadoBuscaCep;
  try {
    const resposta = await buscar(url, { method: "GET", credentials: "omit", referrerPolicy: "no-referrer", headers: { accept: "application/json" }, signal: controle.signal });
    if (!resposta.ok) return { tipo: "falha" };
    const corpo: unknown = await resposta.json();
    if (!corpo || typeof corpo !== "object" || Array.isArray(corpo)) return { tipo: "falha" };
    const c = corpo as Record<string, unknown>;
    if (c.erro === true || c.erro === "true") {
      resultado = { tipo: "nao_encontrado" };
    } else {
      const logradouro = textoDe(c.logradouro, 200);
      const bairro = textoDe(c.bairro, 120);
      const cidade = textoDe(c.localidade, 120);
      const uf = textoDe(c.uf, 2);
      if (logradouro === null || bairro === null || !cidade || !uf || !/^[A-Z]{2}$/.test(uf)) return { tipo: "falha" };
      resultado = { tipo: "encontrado", endereco: { cep: d, logradouro, bairro, cidade, uf } };
    }
  } catch {
    return { tipo: "falha" };
  } finally {
    clearTimeout(relogio);
  }
  if (cache.size >= MAXIMO_CEPS_GUARDADOS) {
    const primeiro = cache.keys().next().value;
    if (primeiro !== undefined) cache.delete(primeiro);
  }
  cache.set(d, resultado);
  return resultado;
}

