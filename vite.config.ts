import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath, URL } from 'node:url'
import { readFileSync } from 'node:fs'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8'))

export default defineConfig({
  // Relative paths so the build runs from any folder of the tablet's file server.
  base: './',
  define: { __APP_VERSION__: JSON.stringify(version) },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { port: 8080 },
  // VexFlow embeds its music fonts as data, so its chunk is large by design.
  // licenses.md lists every bundled library with its license text; it ships with the app.
  build: { chunkSizeWarningLimit: 1100, license: { fileName: 'licenses.md' } },
  plugins: [
    vue(),
    VitePWA({
      // "prompt": never reload in the middle of an exercise; the user confirms the update.
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Klavier-Trainer',
        short_name: 'Klavier',
        description: 'Noten, Tonleitern, Akkorde und Intervalle am E-Piano üben',
        lang: 'de',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'landscape',
        background_color: '#f7f5f0',
        theme_color: '#2d3a4a',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // The piano samples are included, so the sound also works offline.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest,mp3}'],
        // VexFlow embeds its music fonts and is larger than Workbox' 2 MB default.
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
      },
    }),
  ],
})
