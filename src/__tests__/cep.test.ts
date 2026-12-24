import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  buscarEnderecoPorCep,
  digitosDoCep,
  formatarCep,
  validarFormatoCep,
  type ResultadoBuscaCep,
} from '../cep'

const VIACEP = { cep: '70040-010', logradouro: 'SBN Quadra 1', bairro: 'Asa Norte', localidade: 'Brasília', uf: 'DF' }
const responde = (corpo: unknown, status = 200) =>
  vi.fn<typeof fetch>(async () => new Response(JSON.stringify(corpo), { status }))
const novoCache = () => new Map<string, ResultadoBuscaCep>()

afterEach(() => {
  vi.useRealTimers()
})

describe('formato do CEP', () => {
  it('só os dígitos, até 8', () => {
    expect(digitosDoCep('70.040-010')).toBe('70040010')
    expect(digitosDoCep('a7b0c')).toBe('70')
    expect(digitosDoCep('700400109999')).toBe('70040010')
    expect(digitosDoCep(undefined as unknown as string)).toBe('')
  })

  it('formata enquanto a pessoa digita', () => {
    expect(formatarCep('70040')).toBe('70040')
    expect(formatarCep('700400')).toBe('70040-0')
    expect(formatarCep('70040010')).toBe('70040-010')
    expect(formatarCep('abc')).toBe('')
  })

  it.each(['70040-010', '70040010', ' 70040-010 '])('aceita %j', (t) => {
    expect(validarFormatoCep(t)).toBe(true)
  })

  it.each(['', '7004001', '700400100', '00000-000', '00000000', '7004a-010', '70040 010', '70-040010', 'abcde-fgh'])(
    'recusa %j',
    (t) => {
      expect(validarFormatoCep(t)).toBe(false)
    },
  )
})

describe('buscarEnderecoPorCep', () => {
  it('encontrado: devolve o endereço e só o CEP sai, sem cookie, referência ou corpo', async () => {
    const fetch = responde(VIACEP)
    const r = await buscarEnderecoPorCep('70040-010', { fetch, cache: novoCache() })
    expect(r).toEqual({
      tipo: 'encontrado',
      endereco: { cep: '70040010', logradouro: 'SBN Quadra 1', bairro: 'Asa Norte', cidade: 'Brasília', uf: 'DF' },
    })
    const [url, init] = fetch.mock.calls[0]!
    expect(url).toBe('https://viacep.com.br/ws/70040010/json/')
    expect(init).toMatchObject({ method: 'GET', credentials: 'omit', referrerPolicy: 'no-referrer' })
    expect(init?.body).toBeUndefined()
  })

  it.each([true, 'true'])('erro %j do serviço é nao_encontrado', async (erro) => {
    expect(await buscarEnderecoPorCep('99999-999', { fetch: responde({ erro }), cache: novoCache() })).toEqual({
      tipo: 'nao_encontrado',
    })
  })

  it('formato inválido não sai da máquina', async () => {
    const fetch = responde(VIACEP)
    expect(await buscarEnderecoPorCep('00000-000', { fetch, cache: novoCache() })).toEqual({ tipo: 'invalido' })
    expect(fetch).not.toHaveBeenCalled()
  })

  it.each([
    ['HTTP 500', responde(VIACEP, 500)],
    ['corpo que não é JSON', vi.fn<typeof fetch>(async () => new Response('<html>'))],
    ['lista', responde([VIACEP])],
    ['sem cidade', responde({ ...VIACEP, localidade: '' })],
    ['UF fora do formato', responde({ ...VIACEP, uf: 'df' })],
    ['logradouro que não é texto', responde({ ...VIACEP, logradouro: 7 })],
    ['rede caída', vi.fn<typeof fetch>(async () => Promise.reject(new TypeError('rede')))],
  ])('%s é falha, e a falha não fica guardada', async (_nome, fetch) => {
    const cache = novoCache()
    expect(await buscarEnderecoPorCep('70040010', { fetch, cache })).toEqual({ tipo: 'falha' })
    expect(cache.size).toBe(0)
  })

  it('desiste no tempo-limite (padrão de 4000 ms) com falha', async () => {
    vi.useFakeTimers()
    const fetch = vi.fn<typeof globalThis.fetch>(
      (_url, init) =>
        new Promise((_ok, erro) => init?.signal?.addEventListener('abort', () => erro(new Error('abortado')))),
    )
    let r: ResultadoBuscaCep | undefined
    void buscarEnderecoPorCep('70040010', { fetch, cache: novoCache() }).then((x) => (r = x))
    await vi.advanceTimersByTimeAsync(3999)
    expect(r).toBeUndefined()
    await vi.advanceTimersByTimeAsync(1)
    expect(r).toEqual({ tipo: 'falha' })
  })

  it('guarda o que já buscou e descarta o mais antigo depois de 200', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async () => new Response(JSON.stringify(VIACEP)))
    const cache = novoCache()
    const cep = (i: number) => String(10000000 + i)
    await buscarEnderecoPorCep(cep(0), { fetch, cache })
    await buscarEnderecoPorCep(cep(0), { fetch, cache })
    expect(fetch).toHaveBeenCalledTimes(1)
    for (let i = 1; i <= 200; i++) await buscarEnderecoPorCep(cep(i), { fetch, cache })
    expect(cache.size).toBe(200)
    expect(cache.has(cep(0))).toBe(false)
    expect(cache.has(cep(1))).toBe(true)
  })
})
