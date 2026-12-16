import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import commonjs from 'vite-plugin-commonjs'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    vue(),
    // 小程序 utils 全是 CommonJS，用它原样复用，避免业务逻辑两套漂移
    commonjs({ include: [/src\/utils\//] }),
    VitePWA({
      registerType: 'autoUpdate',
      // 不自动注入 registerSW：index.html 里自己注册 —— Capacitor 安卓包里资产本就
      // 随 APK 本地打包，SW 只会让「更新 APK 后首次打开仍是旧界面」（旧 SW 继续供
      // 旧 precache，要等新 SW 后台 install + activate、重开一次才生效），纯冗余有害。
      injectRegister: null,
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png}'] },
      manifest: {
        name: '逃之幺幺 · 户外安全平台',
        short_name: '逃之幺幺',
        description: '把户外运动的经验判断，变成可计算的数字',
        theme_color: '#1F8A4D',
        background_color: '#0F1A14',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
    }),
  ],
  server: { host: true, port: 5173 },
  build: { target: 'es2018' },
})
