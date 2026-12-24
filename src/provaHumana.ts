// Verificação contra robô, sem tela: busca o desafio e faz a prova de trabalho
// no navegador, SEM script de terceiro.
//
// CÓPIA FIEL do cliente de `@v3rtech-df/ui` (V3RLib,
// `packages/ui/src/VerificacaoHumana.tsx`, issue 153 de lá). O servidor é a
// v3r-core (PHP), que segue o mesmo formato de `prova-humana.ts` da V3RLib:
// desafio assinado, SHA-256("<desafio>:<numero>") com N bits zerados e prova
// no texto "<desafio>:<numero>". Nada disso muda sem mudar os dois lados.
//
// Funções puras, sem React e sem CSS: saem por `verificacao.ts` e `index.ts`.

/** Cabeçalho em que o formulário manda a prova. */
export const CABECALHO_PROVA_HUMANA = 'X-V3R-Prova-Humana'
/** Campo do formulário (ou do corpo JSON) em que o formulário manda a prova. */
export const CAMPO_PROVA_HUMANA = 'provaHumana'

export interface DesafioVerificacaoHumana {
  desafio: string
  dificuldade: number
  /** Instante (ms) em que o desafio vence. */
  expiraEm: number
}

export interface OpcoesBuscaDesafio {
  /** Padrão: o `fetch` global. */
  fetch?: typeof fetch
}

const LOTE = 256

function bitsZerados(h: Uint8Array): number {
  let n = 0
  for (const b of h) {
    if (b === 0) {
      n += 8
      continue
    }
    return n + Math.clz32(b) - 24
  }
  return n
}

// sem worker (não carrega em iframe de origem opaca): cede a vez à tela entre os lotes
const cederAVez = () => new Promise<void>((r) => setTimeout(r, 0))

/**
 * Acha o número que fecha o desafio, em lotes de hashes do Web Crypto, cedendo a
 * vez à tela entre os lotes. Devolve a prova pronta (`"<desafio>:<numero>"`).
 * `sinal` interrompe. O Web Crypto só existe em página segura (HTTPS ou
 * localhost).
 */
export async function resolverProvaHumanaNoNavegador(desafio: string, dificuldade: number, sinal?: AbortSignal): Promise<string> {
  const sutil = globalThis.crypto?.subtle
  if (!sutil) throw new Error('Este navegador não oferece o Web Crypto.')
  const cod = new TextEncoder()
  for (let base = 0; base < 2 ** 32; base += LOTE) {
    if (sinal?.aborted) throw new DOMException('interrompido', 'AbortError')
    const hashes = await Promise.all(Array.from({ length: LOTE }, (_, i) => sutil.digest('SHA-256', cod.encode(`${desafio}:${base + i}`))))
    for (let i = 0; i < LOTE; i += 1) {
      if (bitsZerados(new Uint8Array(hashes[i] as ArrayBuffer)) >= dificuldade) return `${desafio}:${base + i}`
    }
    await cederAVez()
  }
  throw new Error('desafio sem solução')
}

/**
 * Busca um desafio na rota do plugin, sem cookie e sem cache. `urlDesafio` é o
 * endereço pronto (monte com `buildRestUrl`); `finalidade` é acrescentada se o
 * endereço ainda não a tiver, com `?` ou `&` conforme o permalink do site.
 */
export async function buscarDesafioProvaHumana(
  urlDesafio: string,
  finalidade: string,
  opcoes: OpcoesBuscaDesafio = {},
): Promise<DesafioVerificacaoHumana> {
  const url = /[?&]finalidade=/.test(urlDesafio)
    ? urlDesafio
    : `${urlDesafio}${urlDesafio.includes('?') ? '&' : '?'}finalidade=${encodeURIComponent(finalidade)}`
  const r = await (opcoes.fetch ?? globalThis.fetch)(url, { credentials: 'omit', cache: 'no-store' })
  if (!r.ok) throw new Error(`desafio indisponível (${r.status})`)
  return (await r.json()) as DesafioVerificacaoHumana
}
