import { defineConfig, mergeConfig } from 'vite'
import base from './vite.config.ts'
import { singleFile } from './scripts/vite-single-file.ts'

/**
 * Static demo: ONE self-contained index.html (JS, CSS, fonts, icons and the seed data inlined) that runs from disk — double-click
 * it on any PC, no server, no install. Data lives in the browser's IndexedDB like the real app. `npm run build:demo` → demo/.
 */
export default mergeConfig(base, defineConfig({
  base: './',
  publicDir: false, // seed is imported into the bundle; icons are copied by scripts/build-demo.mjs
  define: { __HBC_DEMO__: 'true' },
  plugins: [singleFile()],
  build: {
    outDir: 'demo', emptyOutDir: true, assetsInlineLimit: 1e9, cssCodeSplit: false, reportCompressedSize: false,
    rollupOptions: { output: { inlineDynamicImports: true, manualChunks: undefined } },
  },
}))
