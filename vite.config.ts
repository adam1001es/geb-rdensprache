import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './',
  // Auch ältere Handys: Browser ab etwa Ende 2020
  build: { target: ['chrome87', 'safari14', 'firefox78'], cssTarget: ['chrome87', 'safari14', 'firefox78'] },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Handzeichen – ÖGS lernen', short_name: 'Handzeichen', lang: 'de-AT',
        description: 'Österreichische Gebärdensprache Schritt für Schritt lernen', display: 'standalone',
        background_color: '#eef4f3', theme_color: '#00756c',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globIgnores: ['umstieg.js'], globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        importScripts: ['umstieg.js'],
        // Gebärden kommen beim ersten Ansehen in den Speicher und gehen danach auch offline.
        runtimeCaching: [{
          urlPattern: ({ url }) => url.pathname.includes('/gebaerden/'), handler: 'CacheFirst',
          options: { cacheName: 'gebaerden-bilder', rangeRequests: true, cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 4000 } },
        }],
      },
    }),
  ],
  test: { include: ['tests/*.test.ts'] },
})
