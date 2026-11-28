import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  server: {
    host: true,
    allowedHosts: true
  },
  preview: {
    host: true,
    allowedHosts: true,
    port: 5173
  },
  build: {
    chunkSizeWarningLimit: 700,
    modulePreload: {
      resolveDependencies(_filename, deps, context) {
        if (context.hostType === 'html') {
          return deps.filter(
            (dep) =>
              !dep.includes('vendor-pdf') &&
              !dep.includes('vendor-charts') &&
              !dep.includes('vendor-leaflet') &&
              !dep.includes('vendor-dexie') &&
              !dep.includes('purify')
          );
        }
        return deps;
      }
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('jspdf') || id.includes('html2canvas')) return 'vendor-pdf';
          if (id.includes('recharts') || id.includes('d3-')) return 'vendor-charts';
          if (id.includes('leaflet')) return 'vendor-leaflet';
          if (id.includes('dexie')) return 'vendor-dexie';
          if (id.includes('lucide-react')) return 'vendor-icons';
          if (id.includes('date-fns')) return 'vendor-date';
          if (id.includes('react') || id.includes('scheduler')) return 'vendor-react';
          return undefined;
        }
      }
    }
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'favicon.svg',
        'apple-touch-icon.png',
        'pwa-192x192.png',
        'pwa-512x512.png',
        'maskable-512x512.png',
        'img/hero/hero-filari-640w.avif',
        'img/hero/hero-filari-1280w.avif',
        'robots.txt'
      ],
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        globPatterns: [
          '**/*.{js,css,html}',
          'fonts/fraunces-latin-wght-normal.woff2',
          'img/empty/*.svg'
        ],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//, /^\/\.netlify\//, /\/[^/?]+\.[^/]+$/],
        runtimeCaching: [
          {
            urlPattern: /\/img\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'forterra-images-cache',
              expiration: {
                maxEntries: 120,
                maxAgeSeconds: 60 * 60 * 24 * 60
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            urlPattern: /\/fonts\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'forterra-fonts-cache',
              expiration: {
                maxEntries: 12,
                maxAgeSeconds: 60 * 60 * 24 * 365
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            urlPattern: /^https:\/\/api\.open-meteo\.com\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'open-meteo-cache',
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 60 * 6
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            urlPattern: /^https:\/\/geocoding-api\.open-meteo\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'open-meteo-geocoding',
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60 * 24 * 30
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          }
        ]
      },
      manifest: {
        name: 'ForTerra — Quaderno di Campagna e Impianti',
        short_name: 'ForTerra',
        lang: 'it',
        description:
          'Quaderno di campagna, calcolatore botte, progettista impianti su mappa e rendiconti conto terzi utilizzabili anche senza internet.',
        theme_color: '#F7F6F2',
        background_color: '#F7F6F2',
        display: 'standalone',
        start_url: '/app',
        scope: '/',
        categories: ['productivity', 'utilities', 'business'],
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: '/maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          },
          {
            src: '/favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any'
          }
        ],
        screenshots: [
          {
            src: '/img/app/pwa-screen-mobile-oggi.png',
            sizes: '390x844',
            type: 'image/png',
            form_factor: 'narrow',
            label: 'Situazione giornaliera dei campi e trattabilità meteo'
          },
          {
            src: '/img/app/pwa-screen-mobile-botte.png',
            sizes: '390x844',
            type: 'image/png',
            form_factor: 'narrow',
            label: 'Calcolatore botte e dosi per atomizzatore'
          },
          {
            src: '/img/app/pwa-screen-wide-oggi.png',
            sizes: '1440x900',
            type: 'image/png',
            form_factor: 'wide',
            label: 'Cruscotto giornaliero appezzamenti, meteo e scadenze'
          },
          {
            src: '/img/app/pwa-screen-wide-cad.png',
            sizes: '1440x900',
            type: 'image/png',
            form_factor: 'wide',
            label: 'Progettista CAD nuovi impianti multi-coltura e distinta materiali'
          }
        ]
      }
    })
  ]
});
