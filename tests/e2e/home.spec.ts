import { expect, test } from '@playwright/test';

test.describe('Home page', () => {
  test('UI-01: homepage returns HTTP 200 and renders main content', async ({ page }) => {
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('main')).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 1, name: /Bạn có thể đạt 100%\s*\?/ }),
    ).toBeVisible();
    await expect(page.getByTestId('hero-try-now')).toHaveAttribute(
      'href',
      '/vi/perfect-circle/',
    );
  });

  test('UI-02: displays Almost100 brand and expected page title', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('header').getByText('Almost100')).toBeVisible();
    await expect(page).toHaveTitle('Almost100 — Bạn có thể đạt 100%?');
  });

  test('UI-03: displays all 3 registry games with 3 Chơi ngay links and zero prototype links', async ({
    page,
  }) => {
    await page.goto('/');
    const cards = page.getByTestId('home-games-grid').locator('article');
    await expect(cards).toHaveCount(3);
    await expect(
      cards.nth(0).getByRole('heading', { level: 2, name: 'Vẽ vòng tròn' }),
    ).toBeVisible();
    await expect(
      cards.nth(1).getByRole('heading', { level: 2, name: 'Tìm tâm' }),
    ).toBeVisible();
    await expect(
      cards.nth(2).getByRole('heading', { level: 2, name: 'Đếm 10 giây' }),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Chơi ngay' })).toHaveCount(3);
    await expect(page.locator('a[href*="prototype.html"]')).toHaveCount(0);
    await expect(page.locator('a[href*="engine-harness"]')).toHaveCount(0);
  });
});
