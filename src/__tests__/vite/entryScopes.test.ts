import { describe, expect, it } from 'vitest'
import type { Rollup } from 'vite'
import { cascadeFix } from '../../vite/index'
import { cssOwnerRoots, isScopeMap } from '../../vite/entryScopes'

type FakeChunk = Partial<Rollup.OutputChunk> & { fileName: string; name: string }

/** Bundle mínimo: só os campos que a resolução de dono do CSS lê. */
function bundleOf(chunks: FakeChunk[]): Rollup.OutputBundle {
  const bundle: Record<string, unknown> = {}
  for (const c of chunks) {
    bundle[c.fileName] = {
      type: 'chunk',
      isEntry: false,
      imports: [],
      dynamicImports: [],
      viteMetadata: { importedCss: new Set<string>() },
      ...c,
    }
  }
  return bundle as unknown as Rollup.OutputBundle
}

const css = (...files: string[]) =>
  ({ importedCss: new Set(files), importedAssets: new Set<string>() }) as unknown as Rollup.OutputChunk['viteMetadata']

describe('cssOwnerRoots — de que entrada é cada CSS', () => {
  it('cada CSS recebe a raiz da própria entrada; entrada sem raiz declarada devolve null', () => {
    const bundle = bundleOf([
      { fileName: 'painel.js', name: 'painel', isEntry: true, viteMetadata: css('painel.css') },
      { fileName: 'publico.js', name: 'publico', isEntry: true, viteMetadata: css('publico.css') },
    ])
    const owners = cssOwnerRoots(bundle, { painel: '#painel-root' })
    expect(owners.get('painel.css')).toBe('#painel-root')
    expect(owners.get('publico.css')).toBeNull()
  })

  it('segue os imports estáticos e dinâmicos da entrada até o CSS', () => {
    const bundle = bundleOf([
      { fileName: 'painel.js', name: 'painel', isEntry: true, imports: ['comum.js'], dynamicImports: ['lazy.js'] },
      { fileName: 'comum.js', name: 'comum', viteMetadata: css('comum.css') },
      { fileName: 'lazy.js', name: 'lazy', viteMetadata: css('lazy.css') },
    ])
    const owners = cssOwnerRoots(bundle, { painel: '#painel-root' })
    expect(owners.get('comum.css')).toBe('#painel-root')
    expect(owners.get('lazy.css')).toBe('#painel-root')
  })

  it('chave do mapa sem entrada correspondente lança erro (erro de digitação)', () => {
    const bundle = bundleOf([{ fileName: 'painel.js', name: 'painel', isEntry: true }])
    expect(() => cssOwnerRoots(bundle, { painell: '#x' })).toThrow(/entrada "painell" não existe/)
  })

  it('CSS alcançado por entradas com raízes diferentes lança erro', () => {
    const bundle = bundleOf([
      { fileName: 'a.js', name: 'a', isEntry: true, imports: ['comum.js'] },
      { fileName: 'b.js', name: 'b', isEntry: true, imports: ['comum.js'] },
      { fileName: 'comum.js', name: 'comum', viteMetadata: css('comum.css') },
    ])
    expect(() => cssOwnerRoots(bundle, { a: '#a', b: '#b' })).toThrow(/raízes diferentes/)
  })

  it('lado "não deve": CSS compartilhado por entradas com a MESMA raiz não é recusado', () => {
    const bundle = bundleOf([
      { fileName: 'a.js', name: 'a', isEntry: true, imports: ['comum.js'] },
      { fileName: 'b.js', name: 'b', isEntry: true, imports: ['comum.js'] },
      { fileName: 'comum.js', name: 'comum', viteMetadata: css('comum.css') },
    ])
    expect(cssOwnerRoots(bundle, { a: '#r', b: '#r' }).get('comum.css')).toBe('#r')
  })

  it('CSS compartilhado entre entrada com raiz e entrada sem raiz também é recusado', () => {
    const bundle = bundleOf([
      { fileName: 'a.js', name: 'a', isEntry: true, imports: ['comum.js'] },
      { fileName: 'b.js', name: 'b', isEntry: true, imports: ['comum.js'] },
      { fileName: 'comum.js', name: 'comum', viteMetadata: css('comum.css') },
    ])
    expect(() => cssOwnerRoots(bundle, { a: '#a' })).toThrow(/raízes diferentes/)
  })
})

describe('cascadeFix — aceita string ou mapa por entrada', () => {
  it('as duas formas devolvem os mesmos dois plugins, na mesma ordem', () => {
    for (const scope of ['#raiz', { painel: '#painel', publico: '#site' }] as const) {
      const plugins = cascadeFix(scope)
      expect(plugins.map((p) => p.name)).toEqual(['v3r-front-rescope-vendor-css', 'v3r-front-unwrap-css-layers'])
    }
  })

  it('isScopeMap distingue as duas formas', () => {
    expect(isScopeMap('#raiz')).toBe(false)
    expect(isScopeMap({ painel: '#painel' })).toBe(true)
  })
})
