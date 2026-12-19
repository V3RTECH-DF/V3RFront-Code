import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import * as pure from '../pure'
import * as principal from '../index'

const src = (file: string) => readFileSync(resolve(import.meta.dirname, '..', file), 'utf8')

describe('subcaminho /pure (V3RFront-Code#1)', () => {
  it('exporta as funções puras, as mesmas do import principal (retrocompatível)', () => {
    expect(Object.keys(pure).sort()).toEqual(['buildRestUrl', 'canOpen'])
    expect(pure.canOpen).toBe(principal.canOpen)
    expect(pure.buildRestUrl).toBe(principal.buildRestUrl)
  })

  it('o código que o subcaminho alcança não importa CSS nem componente', () => {
    for (const file of ['pure.ts', 'access.ts', 'rest.ts']) {
      const imports = [...src(file).matchAll(/^\s*(?:import|export)\b[^'"]*['"]([^'"]+)['"]/gm)].map((m) => m[1])
      for (const specifier of imports) {
        expect(specifier, `${file} importa ${specifier}`).not.toMatch(/\.css$|components|react/i)
      }
    }
  })
})
