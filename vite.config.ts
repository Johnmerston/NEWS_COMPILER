import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  const base = process.env.VITE_BASE_PATH || '/';

  return {
    base,
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'script-defer',
        includeAssets: ['favicon.ico', 'favicon.svg', 'favicon-16.png', 'favicon-32.png', 'apple-touch-icon.png', 'robots.txt'],
        manifest: {
          name: 'News Compiler — one-screen news deck',
          short_name: 'News Compiler',
          description:
            'Trustable news, one screen at a time. Compiled from publisher feeds for Coimbatore, Tamil Nadu, India and the world.',
          lang: 'en-IN',
          dir: 'ltr',
          id: './',
          start_url: '.',
          scope: '.',
          display: 'standalone',
          display_override: ['standalone', 'minimal-ui'],
          orientation: 'portrait-primary',
          theme_color: '#07080a',
          background_color: '#07080a',
          categories: ['news', 'magazines'],
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // The JSON snapshot is network-first at runtime, not precached, so a
          // new cloud compile is picked up even if the app shell is a version behind.
          globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,woff2}'],
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
          navigateFallback: 'index.html',
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          runtimeCaching: [
            {
              urlPattern: ({ url }) => url.pathname.endsWith('/data/news.json'),
              handler: 'NetworkFirst',
              options: {
                cacheName: 'news-data',
                networkTimeoutSeconds: 4,
                expiration: { maxEntries: 3 },
                cacheableResponse: { statuses: [200] },
              },
            },
            {
              urlPattern: ({ request }) => request.destination === 'image',
              handler: 'CacheFirst',
              options: {
                cacheName: 'news-images',
                expiration: { maxEntries: 70, maxAgeSeconds: 6 * 60 * 60 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
        devOptions: { enabled: false },
      }),
    ],
    server: { host: true, port: 5173 },
    preview: { host: true, port: 4173 },
  };
});
