import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: '/Calorientracker/',
  plugins: [
    react(),
    VitePWA({
      // src/lib/worker.ts meldet den Dienst an und lädt neue Versionen erst, wenn gerade niemand etwas eingibt
      registerType: 'prompt', injectRegister: false,
      manifest: {
        id: '/Calorientracker/', name: 'Panda Pax', short_name: 'Panda Pax', description: 'Ein ruhiges Tagebuch für dein Essen.',
        lang: 'de', display: 'standalone', orientation: 'portrait', background_color: '#EDF1E3', theme_color: '#EDF1E3',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      // Nur die Oberfläche liegt im Zwischenspeicher, nie Antworten vom Server oder Fotos
      workbox: { importScripts: ['push.js'], globIgnores: ['**/*{cyrillic,greek,vietnamese}*', 'push.js'], globPatterns: ['**/*.{js,css,html,woff2,webp,svg,wasm}'], maximumFileSizeToCacheInBytes: 3_000_000 },
    }),
  ],
  // Bilder als eigene Dateien, damit der Start schnell bleibt
  build: { target: 'es2022', assetsInlineLimit: 0 },
  test: { include: ['tests/**/*.test.{ts,tsx}'], testTimeout: 60_000, hookTimeout: 120_000 },
})
