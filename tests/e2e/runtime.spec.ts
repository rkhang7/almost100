import { expect, test } from '@playwright/test';
import { PRODUCTION_ROUTES } from './helpers/routes';
import { attachRuntimeErrorCollectors } from './helpers/runtime';

test.describe('Runtime diagnostics', () => {
  test('UI-10: zero pageerror and zero console.error across production routes', async ({
    page,
  }) => {
    const collector = attachRuntimeErrorCollectors(page);

    for (const route of PRODUCTION_ROUTES) {
      await page.goto(route.url);
      await route.waitForReady(page);

      // Verify zero production links to prototype.html or dev harnesses
      await expect(page.locator('a[href*="prototype.html"]')).toHaveCount(0);
      await expect(page.getByTestId('harness-controls')).toHaveCount(0);
    }

    expect(
      collector.pageErrors,
      `Uncaught page errors: ${collector.pageErrors.join(' | ')}`,
    ).toEqual([]);
    expect(
      collector.consoleErrors,
      `Console errors: ${collector.consoleErrors.join(' | ')}`,
    ).toEqual([]);
  });

  test('UI-11: zero unexpected failed requests and zero HTTP >= 400 responses', async ({
    page,
  }) => {
    const collector = attachRuntimeErrorCollectors(page);

    for (const route of PRODUCTION_ROUTES) {
      await page.goto(route.url);
      await route.waitForReady(page);
    }

    const unexpectedFailures = collector.failedRequests.filter(
      (req) => !req.isNavigationAbort,
    );

    expect(
      unexpectedFailures,
      `Unexpected failed requests: ${JSON.stringify(unexpectedFailures)}`,
    ).toEqual([]);
    expect(
      collector.errorResponses,
      `HTTP >= 400 responses: ${JSON.stringify(collector.errorResponses)}`,
    ).toEqual([]);
  });
});
