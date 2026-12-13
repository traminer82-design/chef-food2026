import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  define: { __PREVIEW__: false },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Ricettario',
        short_name: 'Ricettario',
        lang: 'it',
        start_url: '/',
        display: 'standalone',
        background_color: '#0e0c0a',
        theme_color: '#0e0c0a',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
        ]
      },
      workbox: { navigateFallbackDenylist: [/^\/api\//] }
    })
  ]
});
