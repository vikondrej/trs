import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  define: {
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'logo-light.svg', 'logo-dark.svg', 'icon-180.png', 'icon-192.png'],
      manifest: {
        name: 'TRS – trvalky a stromy',
        short_name: 'TRS',
        lang: 'cs',
        description: 'TRS – osobní katalog trvalek a stromů, plánovač záhonů a palety kvetení',
        theme_color: '#0b2b26',
        background_color: '#0b2b26',
        display: 'standalone',
        start_url: './',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) =>
              url.hostname.endsWith('wikimedia.org') || url.hostname.includes('inaturalist'),
            handler: 'CacheFirst',
            options: { cacheName: 'plant-photos', expiration: { maxEntries: 2000 } },
          },
        ],
      },
    }),
  ],
})
