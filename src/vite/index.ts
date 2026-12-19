/**
 * Correção da cascata do wp-admin, empacotada como ferramenta de build —
 * `@v3rtech/v3r-front/vite`, subcaminho separado da entrada dos componentes
 * (`@v3rtech/v3r-front`) para o artefato React não ganhar peso com Vite/
 * PostCSS (ver `docs/contrato-do-pacote.md`, seção "Ferramenta de build",
 * para o racional completo).
 *
 * Uma chamada resolve as duas responsabilidades:
 *
 * ```ts
 * import { cascadeFix } from '@v3rtech/v3r-front/vite'
 *
 * export default defineConfig({
 *   plugins: [react(), tailwindcss(), ...cascadeFix('#meu-plugin-app')],
 * })
 * ```
 *
 * `scopeId` é o id da raiz da aplicação do plugin — o mesmo elemento em que
 * `--v3r-accent` é declarada (contrato §4). Cada plugin passa o próprio; o
 * mesmo plugin de build, chamado com ids diferentes, serve dois bundles do
 * mesmo plugin (ex.: painel e área pública) sem eles se confundirem.
 *
 * A ordem dos dois plugins na lista retornada importa e é interna: o
 * re-escopo do CSS deste pacote roda `enforce: 'pre'`, sobre o módulo de CSS
 * ainda isolado; o desembrulho de `@layer` do consumidor roda depois, em
 * `generateBundle`, sobre o CSS final já concatenado.
 *
 * Build com VÁRIAS entradas e raízes diferentes (`V3RCore-Code#47`) — painel e
 * página pública no mesmo Vite: passe um mapa nome-da-entrada → raiz, com os
 * nomes de `build.rollupOptions.input`:
 *
 * ```ts
 * cascadeFix({ painel: '#meu-plugin-admin', publico: '#meu-plugin-site' })
 * ```
 *
 * Cada CSS é ancorado só na raiz da própria entrada; entrada ausente do mapa
 * fica intocada (CSS idêntico ao build sem `cascadeFix`). A forma antiga — uma
 * string, um `vite.config` por raiz — continua valendo e não mudou. Ver
 * `entryScopes.ts` e o contrato §13.
 *
 * `options.wpOwnedTrees` (`V3RCore-Code#51`) substitui a lista padrão de
 * árvores que o WordPress desenha DENTRO da raiz (editor de texto, TinyMCE,
 * botões de mídia, modal) e que o reset da camada `base` passa a excluir —
 * ver `wpOwnedTrees.ts` e o contrato §13. Para acrescentar sem perder o
 * padrão:
 *
 * ```ts
 * import { cascadeFix, WP_OWNED_TREES } from '@v3rtech/v3r-front/vite'
 *
 * cascadeFix('#meu-plugin-app', { wpOwnedTrees: [...WP_OWNED_TREES, '.meu-color-picker'] })
 * ```
 */

import type { Plugin } from 'vite'
import type { CascadeScope } from './entryScopes'
import { rescopeVendorCssPlugin, unwrapCssLayersPlugin } from './plugin'
import type { CascadeFixOptions } from './wpOwnedTrees'

export function cascadeFix(scope: CascadeScope, options: CascadeFixOptions = {}): Plugin[] {
  return [rescopeVendorCssPlugin(scope), unwrapCssLayersPlugin(scope, options)]
}

// Peças individuais, para quem precisar compor de outro jeito (ex.: um
// bundle que não deve re-escopar o CSS do pacote, por não importá-lo).
export { unwrapCssLayersPlugin, rescopeVendorCssPlugin }
export { unwrapAndRescopeCss } from './unwrapCssLayers'
export { rescopeVendorCss } from './rescopeVendorCss'
export { rescopeSelector, splitTopLevelSelectors } from './rescopeSelectors'
export { WP_OWNED_TREES, wpOwnedTreesGuard, optOutSelector } from './wpOwnedTrees'
export type { CascadeFixOptions } from './wpOwnedTrees'
export { ENTRY_ROOT_PLACEHOLDER, cssOwnerRoots } from './entryScopes'
export type { CascadeScope, ScopeMap } from './entryScopes'
