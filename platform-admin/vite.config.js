import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
export default defineConfig(({ mode }) => ({
  publicDir: loadEnv(mode, process.cwd()).VITE_DATA_MODE === 'http' ? false : 'public',
  base: './',
  plugins: [vue(), Components({ resolvers: [ElementPlusResolver()], dts: false })],
  server: {
    port: 5186,
    proxy: process.env.ADMIN_PROXY
      ? { '/api': { target: process.env.ADMIN_PROXY, changeOrigin: true } }
      : {},
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes('/node_modules/element-plus/es/components/date-picker') ||
            id.includes('/node_modules/element-plus/es/components/time-picker')
          )
            return 'datetime'
          if (id.includes('/node_modules/@vue/') || id.includes('/node_modules/vue-router/'))
            return 'vue'
        },
      },
    },
  },
}))
