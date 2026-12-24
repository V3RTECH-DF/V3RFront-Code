import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import * as pure from '../pure'
import * as principal from '../index'

const src = (file: string) => readFileSync(resolve(import.meta.dirname, '..', file), 'utf8')

describe('subcaminho /pure (V3RFront-Code#1)', () => {
  it('exporta as funções puras, as mesmas do import principal (retrocompatível)', () => {
    expect(Object.keys(pure).sort()).toEqual([
      'aplicarMascaraBRLComCursor',
      'aplicarMascaraTelefoneComCursor',
      'buildRestUrl',
      'buscarEnderecoPorCep',
      'canOpen',
      'digitosDoCep',
      'digitosDoTelefone',
      'formatarCep',
      'formatarMoedaBRL',
      'formatarTelefone',
      'parseMoedaBRL',
      'validarFormatoCep',
      'validarTelefone',
    ])
    expect(pure.canOpen).toBe(principal.canOpen)
    expect(pure.buildRestUrl).toBe(principal.buildRestUrl)
  })

  it('o código que o subcaminho alcança não importa CSS nem componente', () => {
    for (const file of ['pure.ts', 'access.ts', 'rest.ts', 'cep.ts', 'brasil.ts']) {
      const imports = [...src(file).matchAll(/^\s*(?:import|export)\b[^'"]*['"]([^'"]+)['"]/gm)].map((m) => m[1])
      for (const specifier of imports) {
        expect(specifier, `${file} importa ${specifier}`).not.toMatch(/\.css$|components|react/i)
      }
    }
  })
})

describe('subcaminho /endereco (V3RFront-Code#5)', () => {
  // A conferência sobre o `dist` não vê isto: o Vite em modo lib tira o import
  // de CSS do JS emitido e grava a folha por cima de `dist/v3r-front.css`.
  it('o código que o subcaminho alcança não importa CSS nem componente', () => {
    for (const file of ['endereco.ts', 'useBuscaCep.ts', 'cep.ts']) {
      const imports = [...src(file).matchAll(/(?:\bfrom|^\s*import)\s*['"]([^'"]+)['"]/gm)].map((m) => m[1])
      for (const specifier of imports) {
        expect(specifier, `${file} importa ${specifier}`).not.toMatch(/\.css$|components|^\.\/(index|entry)$/)
      }
    }
  })
})

describe('subcaminho /campos', () => {
  it('o código que o subcaminho alcança não importa CSS nem componente', () => {
    for (const file of ['campos.ts', 'brasil.ts', 'useCampoMoeda.ts', 'useCampoTelefone.ts', 'useAvisoDeSaida.ts']) {
      const imports = [...src(file).matchAll(/(?:\bfrom|^\s*import)\s*['"]([^'"]+)['"]/gm)].map((m) => m[1])
      for (const specifier of imports) {
        expect(specifier, `${file} importa ${specifier}`).not.toMatch(/\.css$|components|^\.\/(index|entry)$/)
      }
    }
  })
})
