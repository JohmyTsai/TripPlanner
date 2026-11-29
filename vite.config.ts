import path from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
// `vite build --mode artifact`:發布到 claude.ai artifact 用
// - 相對路徑(artifact 不在網域根目錄)
// - 不要 PWA(artifact 沙箱不能註冊 service worker)
export default defineConfig(({ mode }) => {
  const artifact = mode === 'artifact'
  // GitHub Pages 放在 /<repo>/ 子路徑下,由 workflow 以 BASE_PATH 傳入;本機為 /
  const base = artifact ? './' : (process.env.BASE_PATH ?? '/')
  return {
    base,
    build: artifact ? { outDir: 'dist-artifact', emptyOutDir: true } : undefined,
    plugins: [
      react(),
      tailwindcss(),
      !artifact &&
        VitePWA({
          registerType: 'autoUpdate',
          includeAssets: ['favicon.svg'],
          manifest: {
            name: 'TripPlanner',
            short_name: 'TripPlanner',
            description: '旅遊行程規劃工具',
            lang: 'zh-TW',
            theme_color: '#0d9488',
            background_color: '#ffffff',
            display: 'standalone',
            start_url: base,
            scope: base,
            icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
          },
          workbox: {
            // 地圖圖磚不快取(OSM 政策、且體積大);其餘靜態資源預快取
            globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
            navigateFallback: `${base}index.html`,
          },
        }),
    ],
    resolve: {
      alias: { '@': path.resolve(import.meta.dirname, './src') },
    },
    server: { host: true },
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts'],
    },
  }
})
