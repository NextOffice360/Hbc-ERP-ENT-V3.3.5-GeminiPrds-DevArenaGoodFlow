import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

// Vite 8 · React 19 · Tailwind 4 (runtime CSS variables via @theme inline).
// Capacitor / Tauri wrap the same `dist/` output; the API base URL comes from VITE_API_BASE_URL.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // __HBC_DEMO__ is true only in the single-file static demo build (vite.demo.config.ts): seed embedded, no service worker.
  define: { __HBC_DEMO__: 'false' },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { host: '0.0.0.0', port: 5174, strictPort: true, allowedHosts: true },
  preview: {
    host: '0.0.0.0',
    port: 4174,
    strictPort: true,
    allowedHosts: true,
    cors: true,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, PATCH, OPTIONS',
      'Access-Control-Allow-Headers': '*',
      'Permissions-Policy': 'fullscreen=*',
    },
  },
  build: { target: 'es2022', chunkSizeWarningLimit: 1500, sourcemap: false },
})
