// Prova, com consumidores fictícios construídos com Vite de verdade, o que o
// pacote promete a quem o instala — coisas que só existem depois do build do
// consumidor e por isso não cabem em teste de unidade:
//
//  A. `@v3rtech/v3r-front/pure` (V3RFront-Code#1): quem importa só as funções
//     puras NÃO leva o CSS do pacote; o import principal continua levando.
//     O mesmo vale para `/endereco` (V3RFront-Code#5), que tem hook React, para
//     `/verificacao`, que tem hook e componente, e para `/campos`.
//  B. `cascadeFix` com várias entradas (V3RCore-Code#47): cada CSS ancorado só
//     na raiz da própria entrada, e o CSS da entrada sem raiz declarada
//     idêntico, byte a byte, ao do build sem `cascadeFix`.
//  C. Fonte Exo 2 como arquivo (V3RCore-Code#48): sai no `dist` do consumidor,
//     o CSS a referencia por caminho relativo que resolve, e o CSS encolhe.
//
// O pacote é INSTALADO de verdade no workspace (cópia de `dist/` e
// `package.json` em `node_modules/@v3rtech/v3r-front/`, não link simbólico): o
// Vite resolve link simbólico para o caminho real, e o filtro do
// `cascadeFix` (`/@v3rtech/v3r-front/`) só reconhece o caminho de uma
// instalação. Roda depois do `verify-dist.mjs`, no encadeamento do `build`.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, relative, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import { cascadeFix } from '../dist/vite/index.js'

const root = dirname(dirname(fileURLToPath(import.meta.url)))

function fail(message) {
  console.error(`[verify-consumers] FALHOU: ${message}`)
  process.exitCode = 1
}
function ok(message) {
  console.log(`[verify-consumers] ok: ${message}`)
}
function check(condition, okMessage, failMessage) {
  if (condition) ok(okMessage)
  else fail(failMessage)
}

const workspace = mkdtempSync(resolve(tmpdir(), 'v3r-front-verify-consumers-'))
const installed = resolve(workspace, 'node_modules/@v3rtech/v3r-front')
mkdirSync(installed, { recursive: true })
cpSync(resolve(root, 'dist'), resolve(installed, 'dist'), { recursive: true })
cpSync(resolve(root, 'package.json'), resolve(installed, 'package.json'))
for (const dep of ['react', 'react-dom']) {
  symlinkSync(resolve(root, 'node_modules', dep), resolve(workspace, 'node_modules', dep), 'dir')
}

let counter = 0

/** Constrói um consumidor de app (várias entradas possíveis) e devolve os arquivos gerados. */
async function buildConsumer({ files, input, plugins = [], base = './', assetsInlineLimit, warnings }) {
  counter += 1
  const dir = resolve(workspace, `consumer-${counter}`)
  mkdirSync(dir, { recursive: true })
  for (const [name, content] of Object.entries(files)) writeFileSync(resolve(dir, name), content)
  const outDir = resolve(workspace, `out-${counter}`)
  await build({
    root: dir,
    configFile: false,
    base,
    plugins,
    logLevel: 'silent',
    customLogger: warnings
      ? { info() {}, warn: (m) => warnings.push(m), warnOnce: (m) => warnings.push(m), error: (m) => warnings.push(m), clearScreen() {}, hasErrorLogged: () => false, hasWarned: false }
      : undefined,
    build: {
      outDir,
      emptyOutDir: true,
      minify: true,
      ...(assetsInlineLimit === undefined ? {} : { assetsInlineLimit }),
      rollupOptions: {
        input: Object.fromEntries(Object.entries(input).map(([name, file]) => [name, resolve(dir, file)])),
        external: ['react', 'react-dom', 'react/jsx-runtime'],
      },
    },
  })
  return collect(outDir)
}

function collect(outDir) {
  const out = new Map()
  const walk = (d) => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const full = resolve(d, entry.name)
      if (entry.isDirectory()) walk(full)
      else out.set(relative(outDir, full), readFileSync(full))
    }
  }
  walk(outDir)
  return out
}

const cssFiles = (files) => [...files.keys()].filter((f) => f.endsWith('.css'))
const cssText = (files, name) => files.get(name).toString('utf8')
const totalCssBytes = (files) => cssFiles(files).reduce((sum, f) => sum + files.get(f).length, 0)
const kb = (n) => `${(n / 1024).toFixed(2)}KB`

try {
  // ───────────────────────── A. subcaminho `pure` ─────────────────────────
  const onlyPure = await buildConsumer({
    files: {
      'main.js':
        "import { canOpen, buildRestUrl } from '@v3rtech/v3r-front/pure'\n" +
        "console.log(canOpen({ a: true }, 'a'), buildRestUrl('https://s.test/?rest_route=/', 'n/v1', 'x', { p: 1 }))\n",
    },
    input: { main: 'main.js' },
  })
  const viaMain = await buildConsumer({
    files: {
      'main.js':
        "import { canOpen } from '@v3rtech/v3r-front'\nconsole.log(canOpen({ a: true }, 'a'))\n",
    },
    input: { main: 'main.js' },
  })
  check(
    cssFiles(onlyPure).length === 0 && ![...onlyPure.keys()].some((f) => f.endsWith('.woff2')),
    `consumidor que importa só /pure não recebe CSS nem fonte (CSS: ${kb(totalCssBytes(onlyPure))})`,
    `consumidor que importa só /pure recebeu CSS ou fonte: ${[...onlyPure.keys()].join(', ')}`
  )
  check(
    cssFiles(viaMain).length === 1 && /\.v3r-header\s*\{/.test(cssText(viaMain, cssFiles(viaMain)[0])),
    `import principal segue levando o CSS do pacote, como antes (CSS: ${kb(totalCssBytes(viaMain))})`,
    'import principal deixou de levar o CSS do pacote — quebra de retrocompatibilidade'
  )

  const onlyEndereco = await buildConsumer({
    files: {
      'main.js':
        "import { useBuscaCep, buscarEnderecoPorCep, formatarCep } from '@v3rtech/v3r-front/endereco'\n" +
        'console.log(useBuscaCep, buscarEnderecoPorCep, formatarCep)\n',
    },
    input: { main: 'main.js' },
  })
  check(
    cssFiles(onlyEndereco).length === 0 && ![...onlyEndereco.keys()].some((f) => f.endsWith('.woff2')),
    `consumidor que importa só /endereco não recebe CSS nem fonte (CSS: ${kb(totalCssBytes(onlyEndereco))})`,
    `consumidor que importa só /endereco recebeu CSS ou fonte: ${[...onlyEndereco.keys()].join(', ')}`
  )

  const onlyVerificacao = await buildConsumer({
    files: {
      'main.js':
        "import { VerificacaoHumana, useProvaHumana, resolverProvaHumanaNoNavegador } from '@v3rtech/v3r-front/verificacao'\n" +
        'console.log(VerificacaoHumana, useProvaHumana, resolverProvaHumanaNoNavegador)\n',
    },
    input: { main: 'main.js' },
  })
  const jsVerificacao = [...onlyVerificacao.entries()].filter(([f]) => f.endsWith('.js'))
  check(
    cssFiles(onlyVerificacao).length === 0 && ![...onlyVerificacao.keys()].some((f) => f.endsWith('.woff2')),
    `consumidor que importa só /verificacao não recebe CSS nem fonte (CSS: ${kb(totalCssBytes(onlyVerificacao))}, JS sem React: ${kb(jsVerificacao.reduce((n, [, b]) => n + b.length, 0))})`,
    `consumidor que importa só /verificacao recebeu CSS ou fonte: ${[...onlyVerificacao.keys()].join(', ')}`
  )

  const onlyCampos = await buildConsumer({
    files: {
      'main.js':
        "import { useCampoMoeda, useCampoTelefone, useAvisoDeSaida, validarTelefone } from '@v3rtech/v3r-front/campos'\n" +
        'console.log(useCampoMoeda, useCampoTelefone, useAvisoDeSaida, validarTelefone)\n',
    },
    input: { main: 'main.js' },
  })
  const jsCampos = [...onlyCampos.entries()].filter(([f]) => f.endsWith('.js'))
  check(
    cssFiles(onlyCampos).length === 0 && ![...onlyCampos.keys()].some((f) => f.endsWith('.woff2')),
    `consumidor que importa só /campos não recebe CSS nem fonte (CSS: ${kb(totalCssBytes(onlyCampos))}, JS sem React: ${kb(jsCampos.reduce((n, [, b]) => n + b.length, 0))})`,
    `consumidor que importa só /campos recebeu CSS ou fonte: ${[...onlyCampos.keys()].join(', ')}`
  )

  // Tipos de `/campos`.
  {
    counter += 1
    const dir = resolve(workspace, `consumer-${counter}`)
    mkdirSync(dir, { recursive: true })
    writeFileSync(
      resolve(dir, 'uso.ts'),
      "import { useCampoMoeda, useCampoTelefone, useAvisoDeSaida } from '@v3rtech/v3r-front/campos'\n" +
        'export function usar(centavos: number | null, telefone: string, aoMudar: (v: number | string) => void): string {\n' +
        '  useAvisoDeSaida(true).liberar()\n' +
        '  return useCampoMoeda({ valor: centavos, aoMudar }).texto + useCampoTelefone({ valor: telefone, aoMudar }).digitos\n' +
        '}\n'
    )
    writeFileSync(
      resolve(dir, 'tsconfig.json'),
      JSON.stringify({ compilerOptions: { strict: true, noEmit: true, module: 'esnext', moduleResolution: 'bundler', target: 'es2022', lib: ['es2022', 'dom'], skipLibCheck: true, types: [] }, include: ['uso.ts'] })
    )
    try {
      execFileSync(process.execPath, [resolve(root, 'node_modules/typescript/bin/tsc'), '-p', dir], { stdio: 'pipe', encoding: 'utf8' })
      ok('tipos de @v3rtech/v3r-front/campos resolvem num consumidor TypeScript estrito')
    } catch (error) {
      fail(`tipos de @v3rtech/v3r-front/campos não resolvem: ${error.stdout ?? error.message}`)
    }
  }

  // Tipos de `/verificacao`.
  {
    counter += 1
    const dir = resolve(workspace, `consumer-${counter}`)
    mkdirSync(dir, { recursive: true })
    writeFileSync(
      resolve(dir, 'uso.ts'),
      "import { useProvaHumana } from '@v3rtech/v3r-front/verificacao'\n" +
        'export function usar(urlDesafio: string): string | null {\n' +
        "  return useProvaHumana({ finalidade: 'contato-enviar', urlDesafio }).prova\n" +
        '}\n'
    )
    writeFileSync(
      resolve(dir, 'tsconfig.json'),
      JSON.stringify({ compilerOptions: { strict: true, noEmit: true, module: 'esnext', moduleResolution: 'bundler', target: 'es2022', lib: ['es2022', 'dom'], skipLibCheck: true, types: [] }, include: ['uso.ts'] })
    )
    try {
      execFileSync(process.execPath, [resolve(root, 'node_modules/typescript/bin/tsc'), '-p', dir], { stdio: 'pipe', encoding: 'utf8' })
      ok('tipos de @v3rtech/v3r-front/verificacao resolvem num consumidor TypeScript estrito')
    } catch (error) {
      fail(`tipos de @v3rtech/v3r-front/verificacao não resolvem: ${error.stdout ?? error.message}`)
    }
  }

  // O subcaminho também precisa resolver TIPOS (campo `types` do `exports`).
  {
    counter += 1
    const dir = resolve(workspace, `consumer-${counter}`)
    mkdirSync(dir, { recursive: true })
    writeFileSync(
      resolve(dir, 'uso.ts'),
      "import { canOpen, buildRestUrl } from '@v3rtech/v3r-front/pure'\n" +
        'const a: boolean = canOpen({ x: true }, "x")\n' +
        'const u: string = buildRestUrl("https://s.test/wp-json/", "n/v1", "x", { p: 1 })\n' +
        'export { a, u }\n'
    )
    writeFileSync(
      resolve(dir, 'tsconfig.json'),
      JSON.stringify({ compilerOptions: { strict: true, noEmit: true, module: 'esnext', moduleResolution: 'bundler', target: 'es2022', skipLibCheck: true, types: [] }, include: ['uso.ts'] })
    )
    try {
      execFileSync(process.execPath, [resolve(root, 'node_modules/typescript/bin/tsc'), '-p', dir], { stdio: 'pipe', encoding: 'utf8' })
      ok('tipos de @v3rtech/v3r-front/pure resolvem num consumidor TypeScript estrito')
    } catch (error) {
      fail(`tipos de @v3rtech/v3r-front/pure não resolvem: ${error.stdout ?? error.message}`)
    }
  }

  // Tipos de `/endereco`: o objeto do plugin, com campo a mais, é aceito e volta inteiro.
  {
    counter += 1
    const dir = resolve(workspace, `consumer-${counter}`)
    mkdirSync(dir, { recursive: true })
    writeFileSync(
      resolve(dir, 'uso.ts'),
      "import { useBuscaCep, type ValorEnderecoCep } from '@v3rtech/v3r-front/endereco'\n" +
        'interface Meu extends ValorEnderecoCep { numero: string }\n' +
        'export function usar(valor: Meu, aoMudar: (v: Meu) => void): string {\n' +
        '  return useBuscaCep({ valor, aoMudar }).mensagem\n' +
        '}\n'
    )
    writeFileSync(
      resolve(dir, 'tsconfig.json'),
      JSON.stringify({ compilerOptions: { strict: true, noEmit: true, module: 'esnext', moduleResolution: 'bundler', target: 'es2022', lib: ['es2022', 'dom'], skipLibCheck: true, types: [] }, include: ['uso.ts'] })
    )
    try {
      execFileSync(process.execPath, [resolve(root, 'node_modules/typescript/bin/tsc'), '-p', dir], { stdio: 'pipe', encoding: 'utf8' })
      ok('tipos de @v3rtech/v3r-front/endereco resolvem num consumidor TypeScript estrito')
    } catch (error) {
      fail(`tipos de @v3rtech/v3r-front/endereco não resolvem: ${error.stdout ?? error.message}`)
    }
  }

  // ───────────────────── B. cascadeFix com várias entradas ─────────────────────
  const painelCss =
    '@layer base { *, ::before { margin: 0 } :root { --painel: 1 } }\n' +
    '@layer utilities { .p-1 { padding: 4px } }\n' +
    '.painel-proprio { color: red }\n'
  // A página pública tem @layer E `:root`: é o que um cascadeFix global
  // reescreveria — sem isso o teste não distinguiria "intocado" de "nada a fazer".
  const publicoCss =
    '@layer base { *, ::before { margin: 0 } :root { --pub: 1 } }\n' +
    '@layer utilities { .m-2 { margin: 8px } }\n' +
    '.publico-proprio { color: blue }\n'
  const twoEntries = {
    files: {
      'painel.js': "import '@v3rtech/v3r-front/styles.css'\nimport './painel.css'\nconsole.log('painel')\n",
      'painel.css': painelCss,
      'publico.js': "import './publico.css'\nconsole.log('publico')\n",
      'publico.css': publicoCss,
    },
    input: { painel: 'painel.js', publico: 'publico.js' },
  }
  const cssOf = (files, token) => {
    const name = cssFiles(files).find((f) => f.includes(`/${token}-`))
    return name ? { name, text: cssText(files, name) } : null
  }

  const baseline = await buildConsumer({ ...twoEntries })
  const bPainel = cssOf(baseline, 'painel')
  const bPublico = cssOf(baseline, 'publico')
  check(bPainel && bPublico && cssFiles(baseline).length === 2, 'fixture de duas entradas gera um CSS por entrada', 'fixture de duas entradas não gerou um CSS por entrada')

  // Controle negativo: `cascadeFix` GLOBAL (a forma antiga) com duas entradas
  // altera o CSS da página pública — é o defeito que a opção por entrada fecha,
  // e prova que a comparação byte a byte abaixo é capaz de falhar.
  const global = await buildConsumer({ ...twoEntries, plugins: cascadeFix('#painel-root') })
  check(
    cssOf(global, 'publico').text !== bPublico.text && cssOf(global, 'publico').text.includes('#painel-root'),
    'controle negativo: cascadeFix global re-escopa o CSS da página pública para a raiz do painel',
    'controle negativo falhou: cascadeFix global não alterou o CSS da página pública — a comparação não discrimina'
  )

  // Só o painel declarado: a entrada sem raiz sai idêntica ao build sem cascadeFix.
  const onlyPainel = await buildConsumer({ ...twoEntries, plugins: cascadeFix({ painel: '#painel-root' }) })
  const pPainel = cssOf(onlyPainel, 'painel')
  const pPublico = cssOf(onlyPainel, 'publico')
  check(
    pPublico.name === bPublico.name && Buffer.compare(onlyPainel.get(pPublico.name), baseline.get(bPublico.name)) === 0,
    `CSS da entrada sem raiz declarada é idêntico, byte a byte, ao build sem cascadeFix (${baseline.get(bPublico.name).length} bytes)`,
    'CSS da entrada sem raiz declarada difere do build sem cascadeFix'
  )
  check(
    pPainel.text !== bPainel.text &&
      pPainel.text.includes('#painel-root .v3r-header') &&
      !pPainel.text.includes('@layer') &&
      !pPainel.text.includes('v3r-front-entry-root'),
    'CSS do painel ancorado em #painel-root (pacote e @layer do próprio painel), sem marcador sobrando',
    'CSS do painel não foi ancorado como esperado'
  )

  // Duas raízes: cada CSS só na própria raiz.
  const both = await buildConsumer({ ...twoEntries, plugins: cascadeFix({ painel: '#painel-root', publico: '#site-root' }) })
  const dPainel = cssOf(both, 'painel').text
  const dPublico = cssOf(both, 'publico').text
  check(
    dPainel.includes('#painel-root') && !dPainel.includes('#site-root') && dPublico.includes('#site-root') && !dPublico.includes('#painel-root'),
    'duas entradas, duas raízes: cada CSS ancorado só na própria raiz',
    'CSS ancorado na raiz errada ou em ambas'
  )

  // A forma antiga (string, uma entrada) e o modo por entrada produzem o mesmo CSS do painel.
  const oneEntry = {
    files: { 'painel.js': twoEntries.files['painel.js'], 'painel.css': painelCss },
    input: { painel: 'painel.js' },
  }
  const legacy = await buildConsumer({ ...oneEntry, plugins: cascadeFix('#painel-root') })
  const mapped = await buildConsumer({ ...oneEntry, plugins: cascadeFix({ painel: '#painel-root' }) })
  check(
    cssFiles(legacy).length === 1 && Buffer.compare(legacy.get(cssFiles(legacy)[0]), mapped.get(cssFiles(mapped)[0])) === 0,
    'forma antiga (string) segue funcionando e produz o mesmo CSS que o modo por entrada',
    'forma antiga (string) e modo por entrada produziram CSS diferentes'
  )

  // Falhas altas, nunca correção silenciosa errada.
  const expectError = async (label, run, pattern) => {
    try {
      await run()
      fail(`${label}: não falhou`)
    } catch (error) {
      check(pattern.test(String(error.message)), `${label}: falha com mensagem acionável`, `${label}: mensagem inesperada: ${error.message}`)
    }
  }
  await expectError('chave do mapa que não é entrada (erro de digitação)', () => buildConsumer({ ...twoEntries, plugins: cascadeFix({ painell: '#painel-root' }) }), /entrada "painell" não existe/)
  await expectError('CSS do pacote em entrada sem raiz declarada', () => buildConsumer({ ...twoEntries, plugins: cascadeFix({ publico: '#site-root' }) }), /não tem raiz declarada/)
  await expectError(
    'CSS compartilhado por entradas com raízes diferentes',
    () =>
      buildConsumer({
        files: { ...twoEntries.files, 'publico.js': "import '@v3rtech/v3r-front/styles.css'\nimport './publico.css'\nconsole.log('publico')\n" },
        input: twoEntries.input,
        plugins: cascadeFix({ painel: '#painel-root', publico: '#site-root' }),
      }),
    /raízes diferentes/
  )

  // ───────────────────── C. fonte Exo 2 como arquivo ─────────────────────
  const fontConsumer = {
    files: { 'main.js': "import '@v3rtech/v3r-front/styles.css'\nconsole.log('x')\n" },
    input: { main: 'main.js' },
  }
  const withFont = await buildConsumer({ ...fontConsumer, plugins: cascadeFix('#raiz') })
  const fontFiles = [...withFont.keys()].filter((f) => f.endsWith('.woff2'))
  const fontCssName = cssFiles(withFont)[0]
  const fontCss = cssText(withFont, fontCssName)
  check(fontFiles.length === 1, `dist do consumidor contém a fonte como arquivo (${fontFiles[0]})`, `dist do consumidor não contém exatamente um .woff2: ${fontFiles.join(', ')}`)
  check(!fontCss.includes('data:font/'), 'CSS do consumidor não embarca a fonte em base64', 'CSS do consumidor ainda embarca a fonte em base64')
  const urlMatch = fontCss.match(/@font-face\{[^}]*url\(([^)]+)\)/)
  check(Boolean(urlMatch), 'CSS declara @font-face com url() mesmo depois do cascadeFix', 'cascadeFix removeu ou alterou o @font-face')
  if (urlMatch) {
    const url = urlMatch[1].replace(/['"]/g, '')
    check(url.startsWith('./') || !url.startsWith('/'), `caminho da fonte no CSS é relativo ao próprio CSS (${url})`, `caminho da fonte no CSS não é relativo: ${url}`)
    const resolved = relative(workspace, resolve(dirname(resolve(workspace, 'x', fontCssName)), url))
    const onDisk = withFont.get(relative('x', resolved))
    check(
      onDisk && Buffer.compare(onDisk, readFileSync(resolve(root, 'assets/fonts/exo2-variable-latin.woff2'))) === 0,
      'o caminho relativo ao CSS enfileirado resolve para a fonte, idêntica à do pacote',
      `o caminho ${url} relativo ao CSS ${fontCssName} NÃO resolve para a fonte no dist do consumidor`
    )
  }
  check(/\.v3r-typography/.test(fontCss) && fontCss.includes('#raiz .v3r-typography'), 'cascadeFix continua re-escopando o CSS do pacote com a fonte como arquivo', 'cascadeFix não re-escopou o CSS do pacote')

  // Tamanho: o mesmo consumidor com a fonte embutida (como era antes da mudança).
  const inlined = await buildConsumer({ ...fontConsumer, plugins: cascadeFix('#raiz'), assetsInlineLimit: 100_000 })
  const sizeFile = totalCssBytes(withFont)
  const sizeInline = totalCssBytes(inlined)
  check(
    sizeFile * 5 < sizeInline,
    `CSS do consumidor cai com a fonte como arquivo: ${kb(sizeInline)} (fonte embutida) -> ${kb(sizeFile)}`,
    `CSS do consumidor não caiu de forma relevante: ${kb(sizeInline)} -> ${kb(sizeFile)}`
  )

  // Controle negativo do caminho: base padrão do Vite ('/') quebra no WordPress
  // — sem o cascadeFix o caminho sai absoluto; com ele, o build FALHA com a
  // explicação (aviso passaria despercebido e a fonte trocaria em silêncio).
  const absolute = await buildConsumer({ ...fontConsumer, base: '/' })
  check(/url\(\/assets\//.test(cssText(absolute, cssFiles(absolute)[0])), "controle negativo: com base '/' o caminho da fonte sai absoluto", "controle negativo falhou: com base '/' o caminho continuou relativo")
  let refusal = ''
  try {
    await buildConsumer({ ...fontConsumer, plugins: cascadeFix('#raiz'), base: '/' })
  } catch (e) {
    refusal = String(e?.message ?? e)
  }
  check(/`base` do Vite é '\/'/.test(refusal), "com base '/' o cascadeFix falha o build explicando que a fonte não carregará no WordPress", "com base '/' o cascadeFix NÃO falhou o build")
  for (const okBase of ['./', '']) {
    const quiet = []
    await buildConsumer({ ...fontConsumer, plugins: cascadeFix('#raiz'), base: okBase, warnings: quiet })
    check(!quiet.some((w) => /`base` do Vite/.test(w)), `com base '${okBase}' o build passa sem aviso`, `com base '${okBase}' houve aviso indevido`)
  }
} catch (error) {
  fail(`erro inesperado ao construir consumidores fictícios: ${error.stack ?? error.message}`)
} finally {
  rmSync(workspace, { recursive: true, force: true })
}

if (process.exitCode === 1) {
  console.error('[verify-consumers] build reprovado — corrija antes de publicar.')
  process.exit(1)
}
