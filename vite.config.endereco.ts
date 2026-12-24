// Quinta passada de build: gera `dist/endereco.js`, o subcaminho
// `@v3rtech/v3r-front/endereco` — busca de endereço pelo CEP (funções puras e
// o hook `useBuscaCep`), com React externo e SEM CSS (V3RFront-Code#5).
//
// `emptyOutDir: false` pelo mesmo motivo dos outros builds encadeados.
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

const rootDir = import.meta.dirname

export default defineConfig({
  build: {
    emptyOutDir: false,
    lib: {
      entry: resolve(rootDir, 'src/endereco.ts'),
      formats: ['es'],
      fileName: () => 'endereco.js',
    },
    rollupOptions: {
      external: ['react', 'react-dom', 'react/jsx-runtime'],
    },
  },
})
