import { expect, test } from '@playwright/test';
import {
  ABSENT_LEGACY_OR_DEV_PATHS,
  PRODUCTION_ROUTES,
  ROUTES,
} from '../e2e/helpers/routes';
import { attachRuntimeErrorCollectors } from '../e2e/helpers/runtime';

test.describe('Static Production Routes', () => {
  test('STATIC-ROUTE-01: all 13 public routes return HTTP 200 on direct navigation and refresh with expected titles and vi lang', async ({
    page,
  }) => {
    const collector = attachRuntimeErrorCollectors(page);

    for (const route of PRODUCTION_ROUTES) {
      const directRes = await page.goto(route.url);
      expect(directRes?.status(), `${route.url} direct status`).toBe(200);
      await route.waitForReady(page);
      await expect(page).toHaveTitle(route.title);
      await expect(page.locator('html')).toHaveAttribute('lang', 'vi');

      if (route.robots) {
        const robotsMeta = page.locator('meta[name="robots"]');
        await expect(robotsMeta).toHaveAttribute('content', /noindex/);
      }

      const reloadRes = await page.reload();
      expect(reloadRes?.status(), `${route.url} reload status`).toBe(200);
      await route.waitForReady(page);
      await expect(page).toHaveTitle(route.title);
    }

    collector.assertNoErrors('STATIC-ROUTE-01');
  });

  test('STATIC-ROUTE-02: query-string routes work cleanly on static server and personal records is noindex', async ({
    page,
  }) => {
    const res = await page.goto(`${ROUTES.FIND_CENTER}?v=1&seed=4281`);
    expect(res?.status()).toBe(200);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Tìm tâm' }),
    ).toBeVisible();

    await page.goto(ROUTES.BEST);
    const robots = await page
      .locator('meta[name="robots"]')
      .getAttribute('content');
    expect(robots ?? '').toContain('noindex');
    expect(robots ?? '').toContain('nofollow');
  });

  test('STATIC-ROUTE-03: dev harness, prototype.html, dev controls, and legacy fixture links are absent from production build', async ({
    page,
    request,
    baseURL,
  }) => {
    for (const absentPath of ABSENT_LEGACY_OR_DEV_PATHS) {
      const res = await request.get(`${baseURL}${absentPath}`);
      expect(
        res.status(),
        `${absentPath} must not exist in production out/`,
      ).toBe(404);
    }

    for (const route of PRODUCTION_ROUTES) {
      await page.goto(route.url);
      await route.waitForReady(page);
      await expect(page.locator('a[href*="prototype.html"]')).toHaveCount(0);
      await expect(page.locator('a[href*="engine-harness"]')).toHaveCount(0);
      await expect(page.locator('script[src*="score-format.js"]')).toHaveCount(
        0,
      );
      await expect(page.getByTestId('harness-controls')).toHaveCount(0);
      const htmlContent = await page.content();
      expect(htmlContent).not.toContain('127.0.0.1:3101');
    }
  });
});
