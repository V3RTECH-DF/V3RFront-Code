/**
 * Raiz por entrada (V3RCore-Code#47): o `cascadeFix` de um build com várias
 * entradas (ex.: painel e página pública no mesmo Vite). Em vez de UM `scopeId`
 * para o bundle inteiro — que re-escoparia o CSS da página pública para a raiz
 * do painel —, o consumidor declara uma raiz POR ENTRADA:
 *
 * ```ts
 * cascadeFix({ painel: '#meu-plugin-admin', publico: '#meu-plugin-site' })
 * ```
 *
 * A chave é o NOME da entrada, o mesmo do objeto `build.rollupOptions.input`
 * (`{ painel: 'src/painel.tsx', publico: 'src/publico.tsx' }`). Entrada
 * ausente do mapa fica INTOCADA: o CSS dela sai idêntico, byte a byte, ao do
 * build sem `cascadeFix` — é o caso da página pública que não importa o
 * pacote e tem as próprias regras.
 *
 * Este módulo resolve, no `generateBundle`, de QUAL entrada cada arquivo de
 * CSS é — percorrendo o que a entrada importa (estático e dinâmico) e os CSS
 * que cada chunk carrega.
 */

import type { Rollup } from 'vite'

/** Nome da entrada (chave de `build.rollupOptions.input`) → seletor da raiz. */
export type ScopeMap = Record<string, string>

/** O que o `cascadeFix` aceita: uma raiz para o build todo, ou uma por entrada. */
export type CascadeScope = string | ScopeMap

export function isScopeMap(scope: CascadeScope): scope is ScopeMap {
  return typeof scope !== 'string'
}

/**
 * Marcador usado no CSS do pacote, em modo por entrada, até o `generateBundle`
 * saber a que entrada ele pertence (o `transform` enxerga um módulo, não a
 * entrada que o importa). É um seletor de id válido, então atravessa o
 * pipeline de CSS e a minificação do Vite sem ser tocado, e é substituído pela
 * raiz real da entrada antes de o bundle sair.
 */
export const ENTRY_ROOT_PLACEHOLDER = '#v3r-front-entry-root'

/**
 * Para cada arquivo de CSS do bundle, a raiz da entrada a que ele pertence, ou
 * `null` quando pertence a entrada sem raiz declarada (fica intocado).
 * Arquivo que nenhuma entrada alcança não aparece.
 *
 * Falha alto (nunca escolhe por conta própria) em dois casos que seriam
 * correção silenciosa errada:
 * - uma chave do mapa que não bate com nenhuma entrada do build (erro de
 *   digitação: a entrada ficaria sem a correção sem ninguém ver);
 * - um mesmo arquivo de CSS alcançado por entradas com raízes diferentes
 *   (CSS compartilhado entre painel e site — só ganha uma raiz).
 */
export function cssOwnerRoots(bundle: Rollup.OutputBundle, scopes: ScopeMap): Map<string, string | null> {
  const chunks = Object.values(bundle).filter((item): item is Rollup.OutputChunk => item.type === 'chunk')
  const entries = chunks.filter((chunk) => chunk.isEntry)

  const entryNames = entries.map((entry) => entry.name)
  for (const key of Object.keys(scopes)) {
    if (!entryNames.includes(key)) {
      throw new Error(
        `[v3r-front] cascadeFix: a entrada "${key}" não existe neste build. ` +
          `Entradas encontradas: ${entryNames.join(', ') || '(nenhuma)'}. ` +
          'A chave é o nome em build.rollupOptions.input.'
      )
    }
  }

  const owners = new Map<string, Map<string, string | null>>() // css -> (entrada -> raiz)
  for (const entry of entries) {
    const root = Object.prototype.hasOwnProperty.call(scopes, entry.name) ? scopes[entry.name]! : null
    const seen = new Set<string>()
    const visit = (chunk: Rollup.OutputChunk): void => {
      if (seen.has(chunk.fileName)) return
      seen.add(chunk.fileName)
      for (const css of chunk.viteMetadata?.importedCss ?? []) {
        const byEntry = owners.get(css) ?? new Map<string, string | null>()
        byEntry.set(entry.name, root)
        owners.set(css, byEntry)
      }
      for (const next of [...chunk.imports, ...chunk.dynamicImports]) {
        const target = bundle[next]
        if (target && target.type === 'chunk') visit(target)
      }
    }
    visit(entry)
  }

  const result = new Map<string, string | null>()
  for (const [css, byEntry] of owners) {
    const roots = new Set(byEntry.values())
    if (roots.size > 1) {
      const detalhe = [...byEntry].map(([name, root]) => `${name} → ${root ?? '(sem raiz)'}`).join('; ')
      throw new Error(
        `[v3r-front] cascadeFix: o CSS "${css}" é alcançado por entradas com raízes diferentes (${detalhe}). ` +
          'Um mesmo arquivo de CSS só pode ter uma raiz — separe o CSS compartilhado ou use um vite.config por raiz.'
      )
    }
    result.set(css, [...roots][0] ?? null)
  }
  return result
}
