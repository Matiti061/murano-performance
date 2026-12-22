import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json';

// Rutas relativas (base './') para que la app funcione en la raíz de un dominio
// o dentro de una subcarpeta (por ejemplo GitHub Pages) sin cambiar nada.
export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icons/favicon.png', 'icons/apple-touch-icon.png', 'brand/*.png'],
      manifest: {
        name: 'Murano Performance',
        short_name: 'Murano',
        description: 'Planificación de entrenamientos de voleibol: mensual, semanal y sesión diaria, biblioteca de ejercicios, asistencia y wellness.',
        lang: 'es',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#f3f6fa',
        theme_color: '#0b1f3a',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest}'],
        // Solo se guardan offline las tipografías latinas (español e inglés)
        // y se omiten partes de la librería de PDF que la app no usa
        globIgnores: ['**/*cyrillic*', '**/*greek*', '**/*vietnamese*', '**/html2canvas*', '**/purify*', '**/index.es-*'],
        navigateFallback: 'index.html',
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
    }),
  ],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
  },
});
