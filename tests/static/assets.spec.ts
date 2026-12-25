import { expect, test } from '@playwright/test';
import { PRODUCTION_ROUTES } from '../e2e/helpers/routes';
import { attachRuntimeErrorCollectors } from '../e2e/helpers/runtime';

test.describe('Static Production Assets & Links', () => {
  test('STATIC-ASSET-01: all routes load required CSS and JS with zero 404s, console errors, hydration warnings, or external requests', async ({
    page,
    baseURL,
  }) => {
    const allowedOrigin = baseURL ? new URL(baseURL).origin : undefined;
    const collector = attachRuntimeErrorCollectors(page, { allowedOrigin });

    for (const route of PRODUCTION_ROUTES) {
      await page.goto(route.url, { waitUntil: 'networkidle' });
      await route.waitForReady(page);
    }

    expect(
      collector.cssResponses.length,
      'Production pages must load CSS bundles',
    ).toBeGreaterThan(0);
    expect(
      collector.cssResponses.every((r) => r.status === 200),
      `CSS responses: ${JSON.stringify(collector.cssResponses)}`,
    ).toBe(true);

    expect(
      collector.jsResponses.length,
      'Production pages must load JS bundles',
    ).toBeGreaterThan(0);
    expect(
      collector.jsResponses.every((r) => r.status === 200),
      `JS responses: ${JSON.stringify(collector.jsResponses)}`,
    ).toBe(true);

    collector.assertNoErrors('STATIC-ASSET-01');
  });

  test('STATIC-ASSET-02: every internal anchor link across all 13 production routes resolves to HTTP 200', async ({
    page,
    request,
    baseURL,
  }) => {
    const checkedHrefs = new Set<string>();

    for (const route of PRODUCTION_ROUTES) {
      await page.goto(route.url);
      await route.waitForReady(page);

      const hrefs = await page
        .locator('a[href]')
        .evaluateAll((els) =>
          els
            .map((el) => el.getAttribute('href'))
            .filter((href): href is string => Boolean(href)),
        );

      for (const href of hrefs) {
        if (href.startsWith('#') || href.startsWith('mailto:')) {
          continue;
        }
        const resolved = new URL(href, `${baseURL}${route.url}`);
        expect(
          resolved.origin,
          `Unexpected external anchor href "${href}" on ${route.url}`,
        ).toBe(new URL(baseURL!).origin);

        if (!checkedHrefs.has(resolved.pathname)) {
          checkedHrefs.add(resolved.pathname);
          const res = await request.get(resolved.toString());
          expect(
            res.status(),
            `Broken internal link ${href} (from ${route.url})`,
          ).toBe(200);
        }
      }
    }

    expect(checkedHrefs.size).toBeGreaterThanOrEqual(13);
  });
});
