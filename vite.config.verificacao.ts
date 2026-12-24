// Sexta passada de build: gera `dist/verificacao.js`, o subcaminho
// `@v3rtech/v3r-front/verificacao` — verificação contra robô (funções, hook e
// componente), com React externo e SEM CSS.
//
// `emptyOutDir: false` pelo mesmo motivo dos outros builds encadeados.
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

const rootDir = import.meta.dirname

export default defineConfig({
  build: {
    emptyOutDir: false,
    lib: {
      entry: resolve(rootDir, 'src/verificacao.ts'),
      formats: ['es'],
      fileName: () => 'verificacao.js',
    },
    rollupOptions: {
      external: ['react', 'react-dom', 'react/jsx-runtime'],
    },
  },
})
