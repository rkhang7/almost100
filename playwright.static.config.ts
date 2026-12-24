import { defineConfig } from '@playwright/test';

const configuredBaseUrl = process.env.STATIC_BASE_URL;
const fallbackPort = Number(process.env.PLAYWRIGHT_STATIC_PORT ?? '4174');
const baseURL = configuredBaseUrl ?? `http://127.0.0.1:${fallbackPort}`;
const includeCrossBrowser = process.env.PW_CROSS_BROWSER === '1';

export default defineConfig({
  testDir: './tests/static',
  workers: 1,
  retries: 0,
  timeout: 30_000,
  expect: {
    timeout: 5_000,
  },
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report/static', open: 'never' }],
  ],
  use: {
    baseURL,
    headless: true,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    video: 'off',
  },
  projects: [
    {
      name: 'desktop-chromium',
      use: {
        browserName: 'chromium',
        viewport: { width: 1366, height: 768 },
      },
    },
    {
      name: 'mobile-chromium',
      use: {
        browserName: 'chromium',
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
    ...(includeCrossBrowser
      ? [
          {
            name: 'firefox-desktop',
            use: {
              browserName: 'firefox' as const,
              viewport: { width: 1366, height: 768 },
            },
          },
          {
            name: 'webkit-desktop',
            use: {
              browserName: 'webkit' as const,
              viewport: { width: 1366, height: 768 },
            },
          },
        ]
      : []),
  ],
  ...(configuredBaseUrl
    ? {}
    : {
        webServer: {
          command: `node scripts/static-server.mjs --port ${fallbackPort}`,
          url: baseURL,
          timeout: 30_000,
          reuseExistingServer: false,
        },
      }),
});
