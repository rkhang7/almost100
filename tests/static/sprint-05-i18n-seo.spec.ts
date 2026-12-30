import { expect, test } from '@playwright/test';
import { EXPECTED_RELEASED_GAMES } from '../e2e/helpers/routes.ts';

test.describe('Sprint 05 — Bilingual UI, Records & Technical SEO', () => {
  test('S05-I18N-01: all 10 games render cleanly in VI and EN with correct html lang and static SEO content', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(`console.error: ${msg.text()}`);
      }
    });

    for (const game of EXPECTED_RELEASED_GAMES) {
      // Vietnamese route
      await page.goto(`/vi/${game.slug}/`);
      await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
      await expect(page.locator('h1')).toHaveCount(1);
      const viSeo = page.getByTestId('game-seo-section');
      await expect(viSeo).toBeVisible();
      const viRelatedCount = await viSeo.locator('[data-testid^="related-game-"]').count();
      expect(viRelatedCount, `VI related games for ${game.slug}`).toBeGreaterThanOrEqual(2);

      // English route
      await page.goto(`/en/${game.slug}/`);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect(page.locator('h1')).toHaveCount(1);
      const enSeo = page.getByTestId('game-seo-section');
      await expect(enSeo).toBeVisible();
      const enRelatedCount = await enSeo.locator('[data-testid^="related-game-"]').count();
      expect(enRelatedCount, `EN related games for ${game.slug}`).toBeGreaterThanOrEqual(2);
    }

    expect(errors).toEqual([]);
  });

  test('S05-I18N-02: language switcher preserves equivalent route and persists preference', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'vi');

    await page.getByTestId('lang-switch-en').click();
    await expect(page).toHaveURL(/\/en\/$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');

    const stored = await page.evaluate(() => window.localStorage.getItem('almost100.locale'));
    expect(stored).toBe('en');

    // Switch on a game route
    await page.goto('/en/perfect-second/');
    await page.getByTestId('lang-switch-vi').click();
    await expect(page).toHaveURL(/\/vi\/perfect-second\/$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  });

  test('S05-SEO-01: records pages are noindex, nofollow and sitemap/robots omit localhost', async ({
    page,
    request,
  }) => {
    for (const recordsPath of ['/vi/best/', '/en/best/']) {
      await page.goto(recordsPath);
      const robotsMeta = await page.locator('meta[name="robots"]').getAttribute('content');
      expect(robotsMeta ?? '').toContain('noindex');
      expect(robotsMeta ?? '').toContain('nofollow');
    }

    const robotsRes = await request.get('/robots.txt');
    expect(robotsRes.status()).toBe(200);
    const robotsText = await robotsRes.text();
    expect(robotsText).not.toContain('localhost');
    expect(robotsText).not.toContain('127.0.0.1');

    const sitemapRes = await request.get('/sitemap.xml');
    expect(sitemapRes.status()).toBe(200);
    const sitemapText = await sitemapRes.text();
    expect(sitemapText).not.toContain('localhost');
    expect(sitemapText).not.toContain('127.0.0.1');
    expect(sitemapText).not.toContain('/best/');
  });
});
