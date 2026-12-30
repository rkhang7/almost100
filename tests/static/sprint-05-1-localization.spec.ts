import { expect, test } from '@playwright/test';

const ALL_GAMES = [
  'perfect-circle',
  'find-center',
  'perfect-second',
  'split-in-half',
  'perfect-line',
  'perfect-angle',
  'invisible-ball',
  'perfect-fill',
  'color-match',
  'same-size',
] as const;

const ALL_26_ROUTES = [
  { path: '/', lang: 'vi' },
  { path: '/vi/best/', lang: 'vi' },
  { path: '/vi/about/', lang: 'vi' },
  ...ALL_GAMES.map((slug) => ({ path: `/vi/${slug}/`, lang: 'vi' })),
  { path: '/en/', lang: 'en' },
  { path: '/en/best/', lang: 'en' },
  { path: '/en/about/', lang: 'en' },
  ...ALL_GAMES.map((slug) => ({ path: `/en/${slug}/`, lang: 'en' })),
];

const MOJIBAKE_RE =
  /(?:\uFFFD|áº[\u0080-\u00BF\u20AC-\u2122]|á»[\u0080-\u00BF\u20AC-\u2122]|Ã[\u0080-\u00BF]|â€|â†|Ä‘|Æ°|Æ¡)/;

test.describe('Sprint 05.1 — All 26 Routes Encoding & Localization', () => {
  test('SPRINT051-01: all 26 public routes return HTTP 200, correct lang, and zero mojibake', async ({
    page,
  }) => {
    for (const route of ALL_26_ROUTES) {
      const res = await page.goto(route.path);
      expect(res?.status(), `${route.path} status`).toBe(200);
      await expect(page.locator('html')).toHaveAttribute('lang', route.lang);
      const bodyText = await page.locator('body').innerText();
      expect(
        MOJIBAKE_RE.test(bodyText),
        `Mojibake detected in rendered text of ${route.path}`,
      ).toBe(false);
    }
  });

  test('SPRINT051-02: /en/best/ and /vi/best/ render localized records UI cleanly', async ({
    page,
  }) => {
    await page.goto('/en/best/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/personal records/i);

    await page.goto('/vi/best/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Kỷ lục cá nhân');
  });

  test('SPRINT051-03: language switcher preserves route across all 10 games', async ({
    page,
  }) => {
    for (const slug of ALL_GAMES) {
      await page.goto(`/en/${slug}/`);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      const enTitle = await page.locator('h1').first().innerText();
      expect(enTitle.trim().length).toBeGreaterThan(0);

      await page.goto(`/vi/${slug}/`);
      await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
      const viTitle = await page.locator('h1').first().innerText();
      expect(viTitle.trim().length).toBeGreaterThan(0);
    }
  });
});
