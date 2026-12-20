import { defineConfig } from '@playwright/test';

const live = process.env['STUDIO_LOCAL_E2E'] === '1';
export default defineConfig({
  testDir: 'e2e',
  testMatch: live ? 'local.spec.ts' : 'studio.spec.ts',
  timeout: 60000,
  workers: 1,
  use: {
    baseURL: live ? 'http://127.0.0.1:5187' : 'http://127.0.0.1:4291',
    viewport: { width: 1440, height: 1000 },
    launchOptions: {
      executablePath: process.env['PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH'],
      args: ['--disable-gpu'],
    },
  },
  webServer: live
    ? undefined
    : { command: 'node e2e/serve.mjs', url: 'http://127.0.0.1:4291', reuseExistingServer: false },
});
