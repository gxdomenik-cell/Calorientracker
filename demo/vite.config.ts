// Testversion: dieselbe App mit Beispieldaten, ohne echten Server.
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url))

export default defineConfig({
  root: here('.'),
  base: './',
  plugins: [
    {
      name: 'testversion',
      enforce: 'pre',
      resolveId: (id, from) => (id === 'virtual:pwa-register' ? here('pwa.ts') : id.endsWith('/config.ts') ? here('config.ts') : id.endsWith('/push.ts') ? here('push.ts')
        : id.endsWith('/recorder.ts') && !from?.includes('/demo/') ? here('recorder.ts') : null),
    },
    react(),
  ],
  // Bilder stecken mit in der App, so bleiben es wenige Dateien
  build: { target: 'es2022', assetsInlineLimit: (file) => file.endsWith('.webp'), chunkSizeWarningLimit: 4000, outDir: here('../dist-demo'), emptyOutDir: true },
})
