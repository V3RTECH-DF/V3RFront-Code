/**
 * Valor aceito em um parâmetro de consulta. `null` e `undefined` significam
 * "não envie este parâmetro"; lista vira `chave[]` repetida (a forma que o
 * WordPress lê como array).
 */
export type RestParamValue = string | number | boolean | null | undefined | ReadonlyArray<string | number | boolean>

export type RestParams = Record<string, RestParamValue>

/**
 * Monta a URL de uma chamada REST do WordPress a partir da raiz que o próprio
 * WordPress entrega (`rest_url()` no PHP, `wpApiSettings.root` no cliente),
 * do namespace da rota e do caminho, anexando os parâmetros de consulta.
 *
 * ```ts
 * buildRestUrl(root, 'meu-plugin/v1', 'itens', { page: 2 })
 * // permalink bonito:  https://site/wp-json/meu-plugin/v1/itens?page=2
 * // permalink simples: https://site/?rest_route=/meu-plugin/v1/itens&page=2
 * ```
 *
 * ⚠️ POR QUE ESTA FUNÇÃO EXISTE, E POR QUE O COMENTÁRIO FICA (V3RCore-Code#42).
 * Com permalink SIMPLES a raiz já contém um `?` (`.../?rest_route=/`).
 * Concatenar a consulta com outro `?` produz dois pontos de interrogação:
 * tudo depois do primeiro vira o valor de `rest_route`, o parâmetro some e a
 * resposta é 404. O defeito só aparece em chamada COM parâmetro e só em site
 * com permalink simples — configuração do site, que não é nossa e que o
 * desenvolvedor nunca usa. Por isso atravessou oito plugins da casa (quatro
 * defeituosos, e um dos quatro corretos acertava pelo motivo errado) sem
 * ninguém ver: todo teste sem parâmetro, ou só com permalink bonito, passa.
 * Quem "simplificar" a montagem de volta para `base + '?' + consulta` volta a
 * passar em todo teste que não exercite as duas coisas juntas.
 *
 * A pergunta certa é feita sobre a URL JÁ MONTADA (raiz + namespace +
 * caminho): ela contém `?`? Se sim, o separador é `&`; se não, `?`. Não se
 * pergunta pelo FORMATO (`rest_route=` no texto, como fazia o V3RHelp) nem
 * pela raiz sozinha: reconhecer o formato acerta hoje e falha na primeira
 * base que traga qualquer outro parâmetro, e olhar só a raiz não vê um `?`
 * que o caminho tenha trazido. A URL montada é a única fonte de verdade sobre
 * onde a consulta já começou, venha o `?` de onde vier.
 *
 * Consulta escrita DENTRO do caminho (`itens?status=ativo`) é separada e
 * entra antes de `params` (V3RFront-Code#4). Até a 0.9.0 isso lançava erro,
 * mas só com permalink simples: no bonito, que é o do desenvolvimento, a URL
 * saía certa, e o erro estourava no site do cliente. O `?` do caminho não é
 * ambíguo, porque o caminho é do plugin e tudo depois dele é consulta.
 * Continua lançando erro a RAIZ com mais de um `?`, porque essa vem do site e
 * não há como saber qual deles vale.
 *
 * Pura: mesma entrada, mesma saída, sem efeito nenhum e sem depender de DOM.
 *
 * @param restRoot  Raiz REST como o WordPress a entrega, com ou sem `/` final.
 * @param namespace Namespace da rota, ex.: `meu-plugin/v1`.
 * @param path      Caminho da rota depois do namespace, ex.: `itens/12`.
 * @param params    Parâmetros de consulta; ver {@link RestParamValue}.
 */
export function buildRestUrl(restRoot: string, namespace: string, path: string, params: RestParams = {}): string {
  const corte = path.indexOf('?')
  const rota = corte === -1 ? path : path.slice(0, corte)
  const consultaDoCaminho = corte === -1 ? '' : path.slice(corte + 1)
  const base = `${restRoot.replace(/\/+$/, '')}/${trimSlashes(namespace)}/${trimSlashes(rota)}`

  if (base.split('?').length > 2) {
    throw new Error(
      `buildRestUrl: a URL montada tem mais de um \`?\` (${base}). ` +
        'Confira a raiz REST recebida do WordPress.'
    )
  }

  const query = new URLSearchParams(consultaDoCaminho)
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined) continue
    if (Array.isArray(value)) {
      for (const item of value) query.append(`${key}[]`, String(item))
    } else {
      query.append(key, String(value))
    }
  }

  const serialized = query.toString()
  if (serialized === '') return base

  return `${base}${base.includes('?') ? '&' : '?'}${serialized}`
}

function trimSlashes(value: string): string {
  return value.replace(/^\/+|\/+$/g, '')
}
