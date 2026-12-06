import { defineConfig } from 'vitest/config'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  define: { __HBC_DEMO__: 'false' },
  test: { environment: 'node', include: ['src/__tests__/**/*.test.ts'], testTimeout: 20000, sequence: { concurrent: false } },
})
