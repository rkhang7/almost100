import { expect, test } from '@playwright/test';
import { PRODUCTION_ROUTES } from './helpers/routes';

test.describe('Responsive layout on production routes', () => {
  test('UI-09: no horizontal overflow on all production routes', async ({
    page,
  }, testInfo) => {
    const prefix = testInfo.project.name.startsWith('mobile') ? 'mobile' : 'desktop';

    for (const route of PRODUCTION_ROUTES) {
      await page.goto(route.url);
      await route.waitForReady(page);

      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));

      expect(
        scrollWidth,
        `${prefix} ${route.name} (${route.url}) horizontal overflow: scrollWidth=${scrollWidth}, clientWidth=${clientWidth}`,
      ).toBeLessThanOrEqual(clientWidth);
    }
  });
});
