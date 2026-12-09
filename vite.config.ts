import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// Khi deploy lên GitHub Pages, app nằm ở /daily-me/ nên đặt BASE=/daily-me/
const base = process.env.BASE ?? '/'

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      pwaAssets: { config: true, overrideManifestIcons: true },
      manifest: {
        name: 'Daily Me',
        short_name: 'Daily Me',
        description: 'little steps, big changes ♡',
        lang: 'vi',
        theme_color: '#FFE4EE',
        background_color: '#FFF6FA',
        display: 'standalone',
        orientation: 'portrait',
        start_url: base,
        scope: base,
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2,ico}', 'pwa-*.png', 'maskable-*.png', 'apple-touch-icon*.png'],
        navigateFallback: 'index.html',
        // ảnh Bông vẽ tay: tải lần đầu rồi giữ lại, mất mạng vẫn thấy Bông
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /\/assets\/[^/]+\.(png|jpg)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'bong-art', expiration: { maxEntries: 80 } },
          },
        ],
      },
    }),
  ],
})
