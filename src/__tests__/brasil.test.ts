// Moeda e telefone: os testes da V3RLib portados (`packages/brasil/tests`,
// issues 392 e 441; os de moeda vêm de `tests/aceite`, H1-C3 e H25-C6), o
// vetor comum com o servidor e os casos de cursor.
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, test } from 'vitest'
import {
  aplicarMascaraBRLComCursor,
  aplicarMascaraTelefoneComCursor,
  digitosDoTelefone,
  formatarMoedaBRL,
  formatarTelefone,
  parseMoedaBRL,
  validarTelefone,
} from '../brasil'
import casos from './brasil-cases.json'

// o `Intl` separa "R$" do número com espaço não separável
const semNbsp = (t: string) => t.replace(/\u00a0/g, ' ')

describe('vetor comum com a v3r-core: telefone', () => {
  test.each(casos.telefones)('$nome', ({ entrada, valido, digitos, formatado }) => {
    expect(validarTelefone(entrada)).toBe(valido)
    expect(digitosDoTelefone(entrada)).toBe(digitos)
    expect(formatarTelefone(entrada)).toBe(formatado)
  })
})

describe('vetor comum com a v3r-core: moeda', () => {
  test.each(casos.moedas)('$nome', ({ entrada, centavos }) => {
    if (centavos === null) expect(() => parseMoedaBRL(entrada)).toThrow()
    else expect(parseMoedaBRL(entrada)).toBe(centavos)
  })
})

// Só roda com os dois repositórios lado a lado (a pasta de trabalho da casa); num clone isolado não há com o que comparar.
const original = resolve(import.meta.dirname, '../../../Code/src/Assets/data/brasil-cases.json')
test.skipIf(!existsSync(original))('a cópia do vetor é idêntica à da v3r-core', () => {
  expect(readFileSync(resolve(import.meta.dirname, 'brasil-cases.json'), 'utf8')).toBe(readFileSync(original, 'utf8'))
})

describe('telefone: formato e dígitos', () => {
  test('vai formatando enquanto a pessoa digita', () => {
    const passos = ['', '6', '61', '619', '619876', '6198765', '6198765432', '619876543210000']
    expect(passos.map(formatarTelefone)).toEqual(['', '(6', '(61', '(61) 9', '(61) 9876', '(61) 9876-5', '(61) 9876-5432', '(61) 98765-4321'])
  })
  test('não string não vale', () => {
    expect(validarTelefone(null as unknown as string)).toBe(false)
  })
})

describe('aplicarMascaraTelefoneComCursor (issue 392)', () => {
  const mascara = aplicarMascaraTelefoneComCursor
  test('digitar no fim: o cursor fica no fim', () => {
    expect(mascara('(61) 9876', '(61) 98765', 10)).toEqual({ texto: '(61) 9876-5', cursor: 11, digitos: '6198765' })
  })
  test('digitar no meio: o cursor fica logo depois do dígito digitado', () => {
    expect(mascara('(61) 3456-7890', '(61) 93456-7890', 6)).toEqual({ texto: '(61) 93456-7890', cursor: 6, digitos: '61934567890' })
  })
  test('apagar um dígito do meio: o cursor fica onde estava', () => {
    expect(mascara('(61) 98765-4321', '(61) 9765-4321', 6)).toMatchObject({ texto: '(61) 9765-4321', cursor: 6 })
  })
  test('apagar o traço apaga o dígito de antes', () => {
    expect(mascara('(61) 9876-5432', '(61) 98765432', 9)).toEqual({ texto: '(61) 9875-432', cursor: 8, digitos: '619875432' })
  })
  test('colar com +55 no começo: o cursor fica no fim do número', () => {
    expect(mascara('', '+55 61 98765-4321', 17)).toEqual({ texto: '(61) 98765-4321', cursor: 15, digitos: '61987654321' })
  })
  test('colar com +55 com o cursor no meio: os dígitos que saem do começo são descontados', () => {
    expect(mascara('', '+55 61 98765-4321', 8)).toMatchObject({ texto: '(61) 98765-4321', cursor: 6 })
  })
  test('letra digitada some e o cursor não anda', () => {
    expect(mascara('(61) 9876', '(61) 98a76', 8)).toMatchObject({ texto: '(61) 9876', cursor: 7 })
  })
  test('apagar o primeiro dígito do número deixa o cursor depois do ") "', () => {
    expect(mascara('(61) 98765-4321', '(61) 8765-4321', 5)).toMatchObject({ texto: '(61) 8765-4321', cursor: 5 })
  })
  test('digitar o último dígito antes do traço deixa o cursor depois do traço', () => {
    expect(mascara('(61) 3457-890', '(61) 34567-890', 9)).toMatchObject({ texto: '(61) 3456-7890', cursor: 10 })
  })
  test('apagar tudo deixa vazio', () => {
    expect(mascara('(6', '', 0)).toEqual({ texto: '', cursor: 0, digitos: '' })
  })
})

describe('moeda: formato e máscara com cursor', () => {
  const mascara = (antes: string, novo: string, cursor: number) => {
    const r = aplicarMascaraBRLComCursor(antes, novo, cursor)
    return { ...r, texto: semNbsp(r.texto) }
  }
  test('formata centavos', () => {
    expect([123456, 1245000, 5, 0].map((c) => semNbsp(formatarMoedaBRL(c)))).toEqual(['R$ 1.234,56', 'R$ 12.450,00', 'R$ 0,05', 'R$ 0,00'])
    expect(() => formatarMoedaBRL(Number.NaN)).toThrow()
  })
  test('os dígitos entram pela direita', () => {
    expect(mascara('', '5', 1)).toEqual({ texto: 'R$ 0,05', cursor: 7, centavos: 5 })
    expect(mascara('R$ 0,05', 'R$ 0,056', 8)).toEqual({ texto: 'R$ 0,56', cursor: 7, centavos: 56 })
  })
  test('digitar no meio: o cursor fica logo depois do dígito digitado, mesmo ganhando um ponto de milhar', () => {
    // "R$ 234,56" e a pessoa digita 1 antes do 2
    expect(mascara('R$ 234,56', 'R$ 1234,56', 4)).toEqual({ texto: 'R$ 1.234,56', cursor: 4, centavos: 123456 })
    // 9 entre o 2 e o 3
    expect(mascara('R$ 1.234,56', 'R$ 1.2934,56', 7)).toEqual({ texto: 'R$ 12.934,56', cursor: 7, centavos: 1293456 })
  })
  test('apagar a vírgula não muda o valor e o cursor vai para antes dela', () => {
    expect(mascara('R$ 1.234,56', 'R$ 1.23456', 8)).toEqual({ texto: 'R$ 1.234,56', cursor: 8, centavos: 123456 })
  })
  test('apagar um dígito do meio', () => {
    expect(mascara('R$ 1.234,56', 'R$ 1.24,56', 6)).toEqual({ texto: 'R$ 124,56', cursor: 5, centavos: 12456 })
  })
  test('colar no campo vazio', () => {
    expect(mascara('', 'R$ 1.234,56', 11)).toEqual({ texto: 'R$ 1.234,56', cursor: 11, centavos: 123456 })
  })
  test('cursor antes do primeiro dígito', () => {
    expect(mascara('R$ 1.234,56', 'R$ .234,56', 3)).toEqual({ texto: 'R$ 234,56', cursor: 3, centavos: 23456 })
  })
  test('zero a mais antes do valor não deixa o cursor dentro do "R$ "', () => {
    expect(mascara('R$ 0,05', 'R$ 00,05', 3)).toEqual({ texto: 'R$ 0,05', cursor: 3, centavos: 5 })
  })
  test('apagar tudo vira zero', () => {
    expect(mascara('R$ 0,05', '', 0)).toEqual({ texto: 'R$ 0,00', cursor: 7, centavos: 0 })
  })
})
