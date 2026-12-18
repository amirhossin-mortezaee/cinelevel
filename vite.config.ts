import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// BASE_PATH=/cinelevel/ for GitHub Pages, default './' for local/offline builds (EXE / APK).
const base = process.env.BASE_PATH || './';

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // Registered manually in src/lib/pwa.ts (skipped inside the Android WebView shell).
      injectRegister: false,
      includeAssets: ['favicon.ico', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'سینما لِوِل — دفترچهٔ تماشا',
        short_name: 'سینما لِوِل',
        description: 'ثبت فیلم و سریال‌هایی که می‌بینی، امتیازدهی و لِوِل گرفتن!',
        lang: 'fa',
        dir: 'rtl',
        theme_color: '#f2e7d3',
        background_color: '#f2e7d3',
        display: 'standalone',
        orientation: 'portrait-primary',
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Icons/favicon come from includeAssets + the manifest; keep the glob to code/fonts
        // and wasm so precache entries are not listed twice.
        globPatterns: ['**/*.{js,css,html,wasm,woff,woff2,ttf}'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        // injectRegister is off (manual registration in src/lib/pwa.ts), so the plugin does
        // not turn these on by itself. Without them a new sw.js waits forever behind the
        // old one and the app keeps showing the previous version from cache.
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173 },
});
