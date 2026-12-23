import { expect, test } from '@playwright/test';
import { PRODUCTION_ROUTES } from './helpers/routes';

test.describe('Runtime diagnostics', () => {
  test('UI-10: zero pageerror and zero console.error across production routes', async ({
    page,
  }) => {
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

    for (const route of PRODUCTION_ROUTES) {
      await page.goto(route.url);
      await route.waitForReady(page);

      // Verify zero production links to prototype.html or dev harnesses
      await expect(page.locator('a[href*="prototype.html"]')).toHaveCount(0);
      await expect(page.getByTestId('harness-controls')).toHaveCount(0);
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

    for (const route of PRODUCTION_ROUTES) {
      await page.goto(route.url);
      await route.waitForReady(page);
    }

    const unexpectedFailures = failedRequests.filter((req) => !req.isNavigationAbort);

    expect(
      unexpectedFailures,
      `Unexpected failed requests: ${JSON.stringify(unexpectedFailures)}`,
    ).toEqual([]);
    expect(
      errorResponses,
      `HTTP >= 400 responses: ${JSON.stringify(errorResponses)}`,
    ).toEqual([]);
  });
});
