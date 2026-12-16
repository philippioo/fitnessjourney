import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// base muss zum Repo-Namen passen: https://<nutzer>.github.io/fitnessjourney/
const BASE = '/fitnessjourney/';

export default defineConfig({
  base: BASE,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/apple-touch-icon.png'],
      manifest: {
        name: 'Fitnessjourney',
        short_name: 'Fitness',
        description: 'Ernährung per Foto, Gewicht, Maße, Fortschrittsfotos und Schritte – lokal auf dem Handy.',
        lang: 'de',
        start_url: BASE,
        scope: BASE,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0B0F14',
        theme_color: '#0B0F14',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ],
        shortcuts: [
          { name: 'Mahlzeit fotografieren', short_name: 'Mahlzeit', url: BASE + '?neu=foto' },
          { name: 'Gewicht eintragen', short_name: 'Gewicht', url: BASE + '?neu=gewicht' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,png,svg,woff2,wasm}'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024
      }
    })
  ],
  test: { environment: 'node' }
} as any);
