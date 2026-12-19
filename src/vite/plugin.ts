/**
 * Plugins de build do Vite, um para cada responsabilidade (ver
 * `docs/contrato-do-pacote.md`). `cascadeFix` (em `index.ts`) compõe os
 * dois, para o consumidor não ter de lembrar de encaixar os dois na mão.
 */

import type { Plugin } from 'vite'
import { ENTRY_ROOT_PLACEHOLDER, cssOwnerRoots, isScopeMap } from './entryScopes'
import type { CascadeScope } from './entryScopes'
import { unwrapAndRescopeCss } from './unwrapCssLayers'
import { rescopeVendorCss } from './rescopeVendorCss'
import { WP_OWNED_TREES } from './wpOwnedTrees'
import type { CascadeFixOptions } from './wpOwnedTrees'

/**
 * Responsabilidade 1 — roda em `generateBundle`, sobre TODO CSS que sair do
 * build do consumidor: desembrulha `@layer` e ancora `base`/`utilities` no
 * `scopeId`. Só no build de produção (`apply: 'build'`) — é o bundle final
 * que o WordPress enfileira.
 *
 * ⚠️ Não toca em nenhuma folha do próprio plugin fora do que o Tailwind
 * gerou dentro de `@layer` — CSS de autor escrito à mão pelo plugin,
 * sem `@layer`, passa por este plugin sem qualquer alteração (não há
 * `@layer` para desembrulhar, e fora de `@layer` nada é reescrito aqui).
 *
 * `options.wpOwnedTrees` (`V3RCore-Code#51`) substitui a lista padrão de
 * árvores do WordPress excluídas do reset da camada `base` — ver
 * `wpOwnedTrees.ts` e o contrato §13.
 */
export function unwrapCssLayersPlugin(scope: CascadeScope, options: CascadeFixOptions = {}): Plugin {
  const wpOwnedTrees = options.wpOwnedTrees ?? WP_OWNED_TREES
  return {
    name: 'v3r-front-unwrap-css-layers',
    apply: 'build',
    generateBundle(_options, bundle) {
      // Raiz por entrada (V3RCore-Code#47): cada CSS recebe a raiz da própria
      // entrada; CSS de entrada sem raiz declarada não é tocado.
      const roots = isScopeMap(scope) ? cssOwnerRoots(bundle, scope) : null

      for (const fileName of Object.keys(bundle)) {
        if (!fileName.endsWith('.css')) continue
        const asset = bundle[fileName]
        if (!asset || asset.type !== 'asset' || typeof asset.source !== 'string') continue
        const scopeId = roots ? roots.get(fileName) : scope
        if (typeof scopeId !== 'string') continue
        asset.source = unwrapAndRescopeCss(asset.source, scopeId, wpOwnedTrees)
      }
    },
  }
}

/**
 * Responsabilidade 2 — intercepta SÓ o CSS publicado por ESTE pacote
 * (`@v3rtech/v3r-front/styles.css`, resolvido para
 * `node_modules/@v3rtech/v3r-front/dist/v3r-front.css`) e o re-escopa para
 * `scopeId` — ver `rescopeVendorCss.ts` para o racional completo.
 *
 * ⚠️ Filtra por CAMINHO DO MÓDULO (`/@v3rtech/v3r-front/`), nunca por nome de
 * classe ou propriedade: pega o pacote inteiro, hoje e em qualquer versão
 * futura dele, sem listar seletor por seletor — e sem tocar em nenhuma outra
 * folha do bundle do consumidor (seu `index.css`, CSS de terceiro, etc.).
 *
 * `enforce: 'pre'` garante que o CSS ainda está em texto bruto (como saiu do
 * pacote) quando este plugin roda, antes do pipeline padrão de CSS do Vite
 * processar/concatenar o arquivo.
 */
export function rescopeVendorCssPlugin(scope: CascadeScope): Plugin {
  const perEntry = isScopeMap(scope)
  let isBuild = false
  let base = '/'
  let sawPackageCss = false

  return {
    name: 'v3r-front-rescope-vendor-css',
    enforce: 'pre',
    configResolved(config) {
      isBuild = config.command === 'build'
      base = config.base
    },
    transform(code, id) {
      if (!id.includes('/@v3rtech/v3r-front/') || !id.endsWith('.css')) return null
      sawPackageCss = true
      // Por entrada, a raiz só é conhecida no `generateBundle` (o módulo não
      // sabe que entrada o importa): aqui entra o marcador, trocado lá. Só
      // existe bundle em build — no servidor de desenvolvimento o CSS do pacote
      // fica como veio (o desembrulho de `@layer` também é só de build).
      if (perEntry) return isBuild ? { code: rescopeVendorCss(code, ENTRY_ROOT_PLACEHOLDER), map: null } : null
      return { code: rescopeVendorCss(code, scope), map: null }
    },
    generateBundle(_options, bundle) {
      if (sawPackageCss && base === '/') {
        // A fonte do pacote (Exo 2) é arquivo, referenciado pelo CSS. Com a
        // base padrão `/` o caminho sai absoluto (`/assets/...`) e no
        // wp-admin aponta para a raiz do site, onde a fonte não está: cai na
        // fonte do sistema, sem erro nenhum. `base: './'` deixa o caminho
        // relativo ao CSS que o plugin enfileira (contrato §3). Falha o build
        // em vez de só avisar: aviso de build passa despercebido, e o
        // sintoma (fonte trocada em silêncio) só apareceria no site.
        this.error(
          "[v3r-front] `base` do Vite é '/': a fonte Exo 2 sairá com caminho absoluto e não carregará no " +
            "WordPress. Use `base: './'` (caminho relativo ao CSS enfileirado) — contrato do pacote, §3."
        )
      }
      if (!perEntry) return

      const roots = cssOwnerRoots(bundle, scope)
      for (const fileName of Object.keys(bundle)) {
        if (!fileName.endsWith('.css')) continue
        const asset = bundle[fileName]
        if (!asset || asset.type !== 'asset' || typeof asset.source !== 'string') continue
        if (!asset.source.includes(ENTRY_ROOT_PLACEHOLDER)) continue
        const root = roots.get(fileName)
        if (typeof root !== 'string') {
          // O CSS do pacote caiu numa entrada sem raiz declarada: deixar o
          // marcador seria entregar um seletor quebrado, e tirá-lo, entregar o
          // pacote sem âncora. Nenhum dos dois é silencioso aceitável.
          throw new Error(
            `[v3r-front] cascadeFix: o CSS "${fileName}" traz o CSS do pacote, mas a entrada que o importa ` +
              'não tem raiz declarada. Acrescente a entrada ao mapa do cascadeFix.'
          )
        }
        asset.source = asset.source.split(ENTRY_ROOT_PLACEHOLDER).join(root)
      }
    },
  }
}
