import { defineConfig } from '@playwright/test';

const npmCommand = process.platform === 'win32' ? 'npm.exe' : 'npm';

export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  retries: 0,
  timeout: 30_000,
  expect: {
    timeout: 5_000,
  },
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
  ],
  use: {
    baseURL: 'http://127.0.0.1:3100',
    browserName: 'chromium',
    headless: true,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    video: 'off',
  },
  projects: [
    {
      name: 'desktop-chromium',
      use: {
        viewport: { width: 1366, height: 768 },
      },
    },
    {
      name: 'mobile-chromium',
      use: {
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: [
    {
      command: `${npmCommand} run dev -- --hostname 127.0.0.1 --port 3100`,
      url: 'http://127.0.0.1:3100',
      timeout: 120_000,
      reuseExistingServer: false,
    },
    {
      command: 'node tests/fixtures/legacy/server.mjs',
      url: 'http://127.0.0.1:3101/prototype.html',
      timeout: 30_000,
      reuseExistingServer: false,
    },
  ],
});
