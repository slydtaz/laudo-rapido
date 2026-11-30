import { fileURLToPath } from 'node:url'

import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Vite 8 transforma com oxc; o JSX de .tsx precisa virar createElement.
  oxc: { jsx: { runtime: 'automatic' } },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    // Several integration suites set and restore process.env for auth secrets
    // and allowlists. Run files sequentially so those test-local values cannot
    // race across suites in a shared worker.
    fileParallelism: false,
    include: ['tests/**/*.test.{ts,tsx}'],
    // O PGlite (WASM) leva alguns segundos para iniciar e aplicar as migrações.
    testTimeout: 30_000,
    hookTimeout: 30_000,
    coverage: {
      provider: 'v8',
      include: ['src/**'],
    },
  },
})
