import { describe, expect, it } from 'vitest'
import { buildRestUrl } from '../rest'

// As duas formas em que o WordPress entrega a raiz REST (`rest_url()` /
// `wpApiSettings.root`), conforme o permalink do SITE — configuração que não
// é nossa e que o plugin não escolhe.
const RAIZ_BONITA = 'https://site.test/wp-json/'
const RAIZ_SIMPLES = 'https://site.test/?rest_route=/'

/**
 * Faz o papel do WordPress ao receber a chamada: descobre qual rota REST e
 * quais parâmetros de consulta chegaram. Nas duas formas de permalink.
 * É o que dá ao teste o poder de reprovar a montagem defeituosa — conferir só
 * "a string contém page=2" aprova a concatenação ingênua, que contém.
 */
function comoOWordPressVe(url: string): { rota: string | null; params: Record<string, string> } {
  const u = new URL(url)
  const params: Record<string, string> = {}
  u.searchParams.forEach((v, k) => {
    if (k !== 'rest_route') params[k] = v
  })
  const rotaSimples = u.searchParams.get('rest_route')
  if (rotaSimples !== null) return { rota: rotaSimples, params }
  const m = u.pathname.match(/\/wp-json(\/.*)$/)
  return { rota: m ? m[1]! : null, params }
}

/** A montagem ingênua que existia em quatro dos oito plugins medidos. */
function concatenacaoIngenua(raiz: string, ns: string, caminho: string, consulta: string): string {
  return `${raiz.replace(/\/+$/, '')}/${ns}/${caminho}?${consulta}`
}

describe('buildRestUrl — chamada COM parâmetro, nas duas formas de permalink', () => {
  it.each([
    ['permalink bonito', RAIZ_BONITA, 'https://site.test/wp-json/meu/v1/itens?page=2&status=ativo'],
    ['permalink simples', RAIZ_SIMPLES, 'https://site.test/?rest_route=/meu/v1/itens&page=2&status=ativo'],
  ])('%s: URL exata e o servidor enxerga rota e parâmetros', (_forma, raiz, esperada) => {
    const url = buildRestUrl(raiz, 'meu/v1', 'itens', { page: 2, status: 'ativo' })
    expect(url).toBe(esperada)
    expect(comoOWordPressVe(url)).toEqual({ rota: '/meu/v1/itens', params: { page: '2', status: 'ativo' } })
  })

  it('CONTROLE NEGATIVO: a concatenação ingênua falha justamente no permalink simples', () => {
    // bonito: a ingênua funciona — por isso ela passa em qualquer teste sem
    // parâmetro, ou só com permalink bonito.
    const bonitoIngenua = concatenacaoIngenua(RAIZ_BONITA, 'meu/v1', 'itens', 'page=2')
    expect(comoOWordPressVe(bonitoIngenua)).toEqual({ rota: '/meu/v1/itens', params: { page: '2' } })

    // simples: dois `?`, tudo vira valor de rest_route → rota inexistente (404)
    // e o parâmetro some.
    const simplesIngenua = concatenacaoIngenua(RAIZ_SIMPLES, 'meu/v1', 'itens', 'page=2')
    expect(simplesIngenua.split('?')).toHaveLength(3)
    expect(comoOWordPressVe(simplesIngenua)).not.toEqual({ rota: '/meu/v1/itens', params: { page: '2' } })
    expect(comoOWordPressVe(simplesIngenua).rota).toBe('/meu/v1/itens?page=2')
    expect(comoOWordPressVe(simplesIngenua).params).toEqual({})
  })
})

describe('buildRestUrl — sem parâmetro e normalização', () => {
  it('sem parâmetros não deixa separador sobrando, nas duas formas', () => {
    expect(buildRestUrl(RAIZ_BONITA, 'meu/v1', 'itens')).toBe('https://site.test/wp-json/meu/v1/itens')
    expect(buildRestUrl(RAIZ_SIMPLES, 'meu/v1', 'itens')).toBe('https://site.test/?rest_route=/meu/v1/itens')
    expect(buildRestUrl(RAIZ_SIMPLES, 'meu/v1', 'itens', {})).toBe('https://site.test/?rest_route=/meu/v1/itens')
  })

  it('tolera barras sobrando ou faltando na raiz, no namespace e no caminho', () => {
    const esperada = 'https://site.test/wp-json/meu/v1/itens/12'
    expect(buildRestUrl('https://site.test/wp-json', 'meu/v1', 'itens/12')).toBe(esperada)
    expect(buildRestUrl('https://site.test/wp-json/', '/meu/v1/', '/itens/12')).toBe(esperada)
    expect(buildRestUrl('https://site.test/wp-json//', 'meu/v1', 'itens/12/')).toBe(esperada)
  })

  it('site em subdiretório e permalink simples com index.php', () => {
    expect(buildRestUrl('https://site.test/blog/wp-json/', 'meu/v1', 'itens', { a: 1 })).toBe(
      'https://site.test/blog/wp-json/meu/v1/itens?a=1'
    )
    expect(buildRestUrl('https://site.test/blog/index.php?rest_route=/', 'meu/v1', 'itens', { a: 1 })).toBe(
      'https://site.test/blog/index.php?rest_route=/meu/v1/itens&a=1'
    )
  })

  it('pergunta pela URL montada, não pelo formato: outro parâmetro na raiz não engana', () => {
    // O V3RHelp decidia por `rest_route=` no texto. Aqui a raiz tem um `?` que
    // NÃO é rest_route — a pergunta certa ainda acerta o separador.
    const url = buildRestUrl('https://site.test/index.php?lang=pt&rest_route=/', 'meu/v1', 'itens', { a: 1 })
    expect(url).toBe('https://site.test/index.php?lang=pt&rest_route=/meu/v1/itens&a=1')
    expect(url.split('?')).toHaveLength(2)
  })

  it('consulta já embutida no caminho (um só `?`) recebe `&`, no permalink bonito', () => {
    expect(buildRestUrl(RAIZ_BONITA, 'meu/v1', 'itens?status=ativo', { page: 2 })).toBe(
      'https://site.test/wp-json/meu/v1/itens?status=ativo&page=2'
    )
  })
})

describe('buildRestUrl — parâmetros', () => {
  it('codifica valor e chave; & = e acentos não escapam do parâmetro', () => {
    const url = buildRestUrl(RAIZ_SIMPLES, 'meu/v1', 'itens', { busca: 'a&b=c ç', 'x y': 'z' })
    expect(url).toBe('https://site.test/?rest_route=/meu/v1/itens&busca=a%26b%3Dc+%C3%A7&x+y=z')
    expect(comoOWordPressVe(url).params).toEqual({ busca: 'a&b=c ç', 'x y': 'z' })
  })

  it('ignora undefined e null, mas mantém 0, false e string vazia', () => {
    const url = buildRestUrl(RAIZ_BONITA, 'meu/v1', 'itens', {
      a: undefined,
      b: null,
      c: 0,
      d: false,
      e: '',
    })
    expect(url).toBe('https://site.test/wp-json/meu/v1/itens?c=0&d=false&e=')
  })

  it('lista vira chave[] repetida, como o WordPress lê; lista vazia some', () => {
    expect(buildRestUrl(RAIZ_BONITA, 'meu/v1', 'itens', { include: [3, 5], vazio: [] })).toBe(
      'https://site.test/wp-json/meu/v1/itens?include%5B%5D=3&include%5B%5D=5'
    )
  })

  it('se só sobram parâmetros ignorados, não deixa `?` pendurado', () => {
    expect(buildRestUrl(RAIZ_BONITA, 'meu/v1', 'itens', { a: undefined })).toBe(
      'https://site.test/wp-json/meu/v1/itens'
    )
  })
})

describe('buildRestUrl — consulta escrita dentro do caminho (V3RFront-Code#4)', () => {
  // Até a 0.9.0 isto lançava erro, mas SÓ com permalink simples: no permalink
  // bonito, que é o do desenvolvimento, passava. O "erro alto no
  // desenvolvimento" estourava no site do cliente. O `?` do caminho não é
  // ambíguo: o caminho é do plugin, então tudo depois dele é consulta.
  it('permalink simples: a consulta do caminho vira parâmetro, com um `?` só', () => {
    expect(buildRestUrl(RAIZ_SIMPLES, 'meu/v1', 'itens?status=ativo', { page: 2 })).toBe(
      'https://site.test/?rest_route=/meu/v1/itens&status=ativo&page=2'
    )
  })

  it('permalink bonito: mesma consulta, mesma ordem', () => {
    expect(buildRestUrl(RAIZ_BONITA, 'meu/v1', 'itens?status=ativo', { page: 2 })).toBe(
      'https://site.test/wp-json/meu/v1/itens?status=ativo&page=2'
    )
  })

  it('sem params e com consulta já codificada no caminho, preserva o valor', () => {
    expect(buildRestUrl(RAIZ_SIMPLES, 'meu/v1', 'itens/?q=a%20b')).toBe('https://site.test/?rest_route=/meu/v1/itens&q=a+b')
  })

  it('lado "não deve": nunca sai URL com dois `?`', () => {
    const url = buildRestUrl(RAIZ_SIMPLES, 'meu/v1', 'itens?status=ativo', { page: 2 })
    expect(url.split('?').length).toBe(2)
  })

  it('raiz REST com mais de um `?` continua recusada: essa não é do plugin', () => {
    expect(() => buildRestUrl('https://site.test/?a=1?rest_route=/', 'meu/v1', 'itens')).toThrow(/mais de um `\?`/)
  })
})
