import { expect, test } from '@playwright/test';

test.describe('Navigation', () => {
  test('UI-04: navigates to Vẽ vòng tròn (/vi/perfect-circle/) with canvas and instructions', async ({
    page,
  }) => {
    await page.goto('/');
    await page
      .getByTestId('game-card-perfect-circle')
      .getByRole('link', { name: 'Chơi ngay' })
      .click();

    await expect(page).toHaveURL(/\/vi\/perfect-circle\/$/);
    await expect(page.getByTestId('game-canvas')).toBeVisible();
    await expect(
      page.getByText('Bạn có thể vẽ một vòng tròn hoàn hảo?'),
    ).toBeVisible();
  });

  test('UI-05: navigates to Tìm tâm (/vi/find-center/) with canvas and instructions', async ({
    page,
  }) => {
    await page.goto('/');
    await page
      .getByTestId('game-card-find-center')
      .getByRole('link', { name: 'Chơi ngay' })
      .click();

    await expect(page).toHaveURL(/\/vi\/find-center\/$/);
    await expect(page.getByTestId('game-canvas')).toBeVisible();
    await expect(
      page.getByText('Bạn có thể tìm chính xác tâm hình tròn?'),
    ).toBeVisible();
  });

  test('UI-06: navigates to Đếm 10 giây (/vi/perfect-second/) with Bắt đầu button', async ({
    page,
  }) => {
    await page.goto('/');
    await page
      .getByTestId('game-card-perfect-second')
      .getByRole('link', { name: 'Chơi ngay' })
      .click();

    await expect(page).toHaveURL(/\/vi\/perfect-second\/$/);
    await expect(page.getByRole('button', { name: /Bắt đầu/ })).toBeVisible();
  });

  test('UI-07: navigates to Kỷ lục page (/vi/best/) and displays main content', async ({
    page,
  }, testInfo) => {
    await page.goto('/');
    if (testInfo.project.name === 'mobile-chromium') {
      await page.getByRole('button', { name: 'Mở menu điều hướng' }).click();
    }
    await page.locator('header').getByRole('link', { name: 'Kỷ lục' }).click();

    await expect(page).toHaveURL(/\/vi\/best\/$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Kỷ lục cá nhân' }),
    ).toBeVisible();
    await expect(page.getByTestId('records-empty-state')).toBeVisible();
  });

  test('UI-08: navigates to Giới thiệu page (/vi/about/) and displays scoring explanation', async ({
    page,
  }, testInfo) => {
    await page.goto('/');
    if (testInfo.project.name === 'mobile-chromium') {
      await page.getByRole('button', { name: 'Mở menu điều hướng' }).click();
    }
    await page.locator('header').getByRole('link', { name: 'Giới thiệu' }).click();

    await expect(page).toHaveURL(/\/vi\/about\/$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Almost100 là gì?' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 2, name: 'Khi nào đạt 100%?' }),
    ).toBeVisible();
  });

  test('UI-12: navigates from game back to homepage', async ({ page }) => {
    await page.goto('/');
    await page
      .getByTestId('game-card-perfect-circle')
      .getByRole('link', { name: 'Chơi ngay' })
      .click();

    await expect(page).toHaveURL(/\/vi\/perfect-circle\/$/);
    await page.getByRole('link', { name: 'Về trang chủ Almost100' }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(
      page.getByRole('heading', { level: 1, name: /Bạn có thể đạt 100%\s*\?/ }),
    ).toBeVisible();
  });
});
