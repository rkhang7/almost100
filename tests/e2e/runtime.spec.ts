import { expect, test, type Page } from '@playwright/test';

interface RouteCheck {
  name: string;
  url: string;
  waitForReady: (page: Page) => Promise<void>;
}

const routes: RouteCheck[] = [
  {
    name: 'home',
    url: '/',
    waitForReady: async (page) => {
      await expect(
        page.getByRole('heading', { level: 1, name: /Chạm tới 100% nhé\?/ })
      ).toBeVisible();
    },
  },
  {
    name: 'circle',
    url: '/prototype.html?view=0',
    waitForReady: async (page) => {
      await expect(page.locator('canvas')).toBeVisible();
      await expect(page.getByText('Vẽ một nét quanh chấm giữa rồi nhả tay.')).toBeVisible();
    },
  },
  {
    name: 'center',
    url: '/prototype.html?view=1',
    waitForReady: async (page) => {
      await expect(page.locator('canvas')).toBeVisible();
      await expect(page.getByText('Chạm vào vị trí bạn cho là tâm hình tròn.')).toBeVisible();
    },
  },
  {
    name: 'timer',
    url: '/prototype.html?view=2',
    waitForReady: async (page) => {
      await expect(page.getByRole('button', { name: 'Bắt đầu' })).toBeVisible();
    },
  },
  {
    name: 'best',
    url: '/prototype.html?view=best',
    waitForReady: async (page) => {
      await expect(page.getByRole('heading', { level: 1, name: 'Kỷ lục của bạn' })).toBeVisible();
    },
  },
  {
    name: 'leaderboard',
    url: '/prototype.html?view=rank',
    waitForReady: async (page) => {
      await expect(page.getByRole('heading', { level: 1, name: 'Bảng xếp hạng' })).toBeVisible();
    },
  },
];

test.describe('Runtime diagnostics', () => {
  test('UI-10: zero pageerror and zero console.error across key routes', async ({ page }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];

    page.on('pageerror', (error) => {
      pageErrors.push(error.message);
    });

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    for (const route of routes) {
      await page.goto(route.url);
      await route.waitForReady(page);
    }

    expect(pageErrors, `Uncaught page errors: ${pageErrors.join(' | ')}`).toEqual([]);
    expect(consoleErrors, `Console errors: ${consoleErrors.join(' | ')}`).toEqual([]);
  });

  test('UI-11: zero unexpected failed requests and zero HTTP >= 400 responses', async ({
    page,
  }) => {
    const failedRequests: { url: string; reason: string; isNavigationAbort: boolean }[] = [];
    const errorResponses: { url: string; status: number }[] = [];

    page.on('requestfailed', (request) => {
      const reason = request.failure()?.errorText ?? 'unknown';
      const isNavigationAbort =
        request.isNavigationRequest() && reason === 'net::ERR_ABORTED';
      failedRequests.push({ url: request.url(), reason, isNavigationAbort });
    });

    page.on('response', (response) => {
      if (response.status() >= 400) {
        errorResponses.push({ url: response.url(), status: response.status() });
      }
    });

    for (const route of routes) {
      await page.goto(route.url);
      await route.waitForReady(page);
    }

    const unexpectedFailures = failedRequests.filter((req) => !req.isNavigationAbort);

    expect(
      unexpectedFailures,
      `Unexpected failed requests: ${JSON.stringify(unexpectedFailures)}`
    ).toEqual([]);
    expect(
      errorResponses,
      `HTTP >= 400 responses: ${JSON.stringify(errorResponses)}`
    ).toEqual([]);
  });
});
