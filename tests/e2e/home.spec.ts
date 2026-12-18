import { expect, test } from '@playwright/test';

test.describe('Home page', () => {
  test('UI-01: homepage returns HTTP 200 and renders main content', async ({ page }) => {
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('main')).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 1, name: /Chạm tới 100% nhé\?/ })
    ).toBeVisible();
  });

  test('UI-02: displays Almost100 brand and expected page title', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('header').getByText('Almost100')).toBeVisible();
    await expect(page).toHaveTitle('Almost100 • Thử thách độ chính xác');
  });

  test('UI-03: displays all 3 games with 3 Chơi ngay links', async ({ page }) => {
    await page.goto('/');
    const gameHeadings = page.getByRole('heading', { level: 2 });
    await expect(gameHeadings).toHaveCount(3);
    await expect(page.getByRole('heading', { level: 2, name: 'Vẽ vòng tròn' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Tìm tâm' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Đếm 10 giây' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Chơi ngay' })).toHaveCount(3);
  });
});
