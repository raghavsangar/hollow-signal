import { defineConfig } from '@playwright/test';

export default defineConfig({
  projects: [
    { name: 'level-1', testDir: './levels/1/tests' },
    { name: 'level-2', testDir: './levels/2/tests' },
    { name: 'level-3', testDir: './levels/3/tests' },
    { name: 'level-selection', testDir: './tests' },
  ],
  testMatch: '**/*.browser.js',
  timeout: 180000,
  workers: 1,
  reporter: 'list',
  use: {
    channel: 'msedge',
    baseURL: 'http://127.0.0.1:4174',
    viewport: { width: 1440, height: 900 },
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run dev -- --port 4174',
    url: 'http://127.0.0.1:4174',
    reuseExistingServer: false,
    timeout: 30000,
  },
});
