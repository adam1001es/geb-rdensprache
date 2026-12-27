import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './',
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
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        // Videos kommen beim ersten Ansehen in den Speicher und gehen danach auch offline.
        runtimeCaching: [{
          urlPattern: ({ url }) => url.pathname.includes('/gebaerden/'), handler: 'CacheFirst',
          options: { cacheName: 'gebaerden', rangeRequests: true, cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 4000 } },
        }],
      },
    }),
  ],
  test: { include: ['tests/*.test.ts'] },
})
