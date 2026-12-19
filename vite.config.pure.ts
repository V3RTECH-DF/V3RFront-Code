// Quarta passada de build: gera `dist/pure.js`, o subcaminho
// `@v3rtech/v3r-front/pure` — só funções puras (`canOpen`, `buildRestUrl`),
// sem React, sem componente e sem CSS (V3RFront-Code#1). Entrada separada de
// `src/index.ts` de propósito: é o que garante que importar só a guarda de
// rota não carrega a folha de estilo dos componentes.
//
// `emptyOutDir: false` pelo mesmo motivo dos outros builds encadeados: roda
// depois do primeiro e não pode apagar o que ele produziu.
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

const rootDir = import.meta.dirname

export default defineConfig({
  build: {
    emptyOutDir: false,
    lib: {
      entry: resolve(rootDir, 'src/pure.ts'),
      formats: ['es'],
      fileName: () => 'pure.js',
    },
  },
})
