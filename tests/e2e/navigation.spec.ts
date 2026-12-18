import { expect, test } from '@playwright/test';

test.describe('Navigation', () => {
  test('UI-04: navigates to Vẽ vòng tròn (view=0) with canvas and instructions', async ({ page }) => {
    await page.goto('/');
    await page
      .locator('article')
      .filter({ hasText: 'Vẽ vòng tròn' })
      .getByRole('link', { name: 'Chơi ngay' })
      .click();

    await expect(page).toHaveURL(/\/prototype\.html\?view=0$/);
    await expect(page.locator('canvas')).toBeVisible();
    await expect(page.getByText('Vẽ một nét quanh chấm giữa rồi nhả tay.')).toBeVisible();
  });

  test('UI-05: navigates to Tìm tâm (view=1) with canvas and instructions', async ({ page }) => {
    await page.goto('/');
    await page
      .locator('article')
      .filter({ hasText: 'Tìm tâm' })
      .getByRole('link', { name: 'Chơi ngay' })
      .click();

    await expect(page).toHaveURL(/\/prototype\.html\?view=1$/);
    await expect(page.locator('canvas')).toBeVisible();
    await expect(page.getByText('Chạm vào vị trí bạn cho là tâm hình tròn.')).toBeVisible();
  });

  test('UI-06: navigates to Đếm 10 giây (view=2) with Bắt đầu button', async ({ page }) => {
    await page.goto('/');
    await page
      .locator('article')
      .filter({ hasText: 'Đếm 10 giây' })
      .getByRole('link', { name: 'Chơi ngay' })
      .click();

    await expect(page).toHaveURL(/\/prototype\.html\?view=2$/);
    await expect(page.getByRole('button', { name: 'Bắt đầu' })).toBeVisible();
  });

  test('UI-07: navigates to Kỷ lục page and displays main content', async ({ page }, testInfo) => {
    await page.goto('/');
    if (testInfo.project.name === 'mobile-chromium') {
      await page.getByRole('button', { name: 'Mở menu điều hướng' }).click();
    }
    await page.getByRole('link', { name: 'Kỷ lục' }).click();

    await expect(page).toHaveURL(/\/prototype\.html\?view=best$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Kỷ lục của bạn' })).toBeVisible();
    await expect(
      page.getByText('Điểm cao nhất trên trình duyệt này. Lượt bị hủy không tính điểm.')
    ).toBeVisible();
  });

  test('UI-08: navigates to Xếp hạng mẫu page and displays sample data notice', async ({ page }, testInfo) => {
    await page.goto('/');
    if (testInfo.project.name === 'mobile-chromium') {
      await page.getByRole('button', { name: 'Mở menu điều hướng' }).click();
    }
    await page.getByRole('link', { name: 'Xếp hạng mẫu' }).click();

    await expect(page).toHaveURL(/\/prototype\.html\?view=rank$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Bảng xếp hạng' })).toBeVisible();
    await expect(
      page.getByText('Dữ liệu minh họa · Điểm của bạn không được gửi lên mạng.')
    ).toBeVisible();
  });

  test('UI-12: navigates from game back to homepage', async ({ page }) => {
    await page.goto('/');
    await page
      .locator('article')
      .filter({ hasText: 'Vẽ vòng tròn' })
      .getByRole('link', { name: 'Chơi ngay' })
      .click();

    await expect(page).toHaveURL(/\/prototype\.html\?view=0$/);
    await page.getByRole('button', { name: 'Almost100' }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(
      page.getByRole('heading', { level: 1, name: /Chạm tới 100% nhé\?/ })
    ).toBeVisible();
  });
});
