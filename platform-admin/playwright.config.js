import { defineConfig } from '@playwright/test'
const http = process.env.TEST_HTTP === '1'
export default defineConfig({
  testDir: 'tests',
  testMatch: http ? '**/http.spec.mjs' : '**/smoke.spec.mjs',
  use: {
    baseURL: 'http://127.0.0.1:5199',
    channel: 'chrome',
    locale: 'zh-CN',
    viewport: { width: 1440, height: 960 },
    screenshot: 'only-on-failure',
    actionTimeout: 6000,
  },
  timeout: 90000,
  workers: 2,
  webServer: {
    command:
      'npm run preview -- --host 127.0.0.1 --port 5199 --strictPort' +
      (http ? ' --outDir .http-preview' : ' --outDir .mock-preview'),
    url: 'http://127.0.0.1:5199',
  },
})
