import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 30000,
  expect: { timeout: 8500 },
  workers: 1,
  reporter: 'list',
  forbidOnly: true,
  webServer: {
    command: 'node scripts/serve.mjs',
    url: 'http://127.0.0.1:5173/',
    reuseExistingServer: false,
    env: { PORT: '5173' },
  },
  use: {
    baseURL: 'http://127.0.0.1:5173/',
    viewport: { width: 1340, height: 980 },
    locale: 'en-US',
  },
  projects: ['chromium', 'firefox', 'webkit'].map((browserName) => ({
    name: browserName,
    use: { browserName },
  })),
});
