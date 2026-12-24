// Sétima passada de build: gera `dist/campos.js`, o subcaminho
// `@v3rtech/v3r-front/campos` — campos de dinheiro e telefone e aviso de saída,
// com React externo e SEM CSS.
//
// `emptyOutDir: false` pelo mesmo motivo dos outros builds encadeados.
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

const rootDir = import.meta.dirname

export default defineConfig({
  build: {
    emptyOutDir: false,
    lib: {
      entry: resolve(rootDir, 'src/campos.ts'),
      formats: ['es'],
      fileName: () => 'campos.js',
    },
    rollupOptions: {
      external: ['react', 'react-dom', 'react/jsx-runtime'],
    },
  },
})
