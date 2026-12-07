import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

// 删减版本地代理，与原 vue.config.js 一致。生产环境以 public/config.js 为准。
const proxyTarget = {
  api: 'http://YOUR_DOMAIN/api',
  manage: 'http://YOUR_DOMAIN/manage',
}

export default defineConfig({
  base: './',
  plugins: [vue(), vueDevTools()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  css: {
    preprocessorOptions: {
      scss: {
        additionalData(content: string, filepath: string) {
          const normalized = filepath.replace(/\\/g, '/')
          // src/styles 里自己 @use 变量；避免 @use 子文件时 additionalData 不注入导致变量丢失
          if (normalized.includes('/src/styles/')) {
            return content
          }
          return `@use "@/styles/variables.scss" as *;\n${content}`
        },
      },
    },
  },
  server: {
    host: true, // 允许通过局域网 IP（如 192.168.x.x）访问
    proxy: {
      '/DEV-API-MANAGE': {
        target: proxyTarget.manage,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/DEV-API-MANAGE/, ''),
      },
      // 必须写在 /DEV-API 前面，否则 /DEV-APISUB 会被 /DEV-API 截走。
      // 订阅提交、跳过订阅，对应 v2 vue.config.js 的 /DEV-APISUB。
      '/DEV-APISUB': {
        target: 'https://support.clklog.com/public',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/DEV-APISUB/, ''),
      },
      '/DEV-API': {
        target: proxyTarget.api,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/DEV-API/, ''),
      },
    },
  },
})
