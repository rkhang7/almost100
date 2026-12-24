import { expect, test } from '@playwright/test';
import {
  isMobileProject,
  tapOrClickLocator,
} from '../e2e/helpers/gameplay';
import { ROUTES } from '../e2e/helpers/routes';
import { attachRuntimeErrorCollectors } from '../e2e/helpers/runtime';

test.describe('Static Production Link & Nested Route Navigation', () => {
  test('STATIC-NAV-01: Next.js Link navigation and RSC segment fetches succeed across all routes', async ({
    page,
    baseURL,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    const collector = attachRuntimeErrorCollectors(page, {
      allowedOrigin: baseURL ? new URL(baseURL).origin : undefined,
    });

    await page.goto(ROUTES.HOME, { waitUntil: 'networkidle' });

    // Hero CTA -> Perfect Circle -> Brand home
    await tapOrClickLocator(page, isMobile, page.getByTestId('hero-try-now'));
    await expect(page).toHaveURL(/\/vi\/perfect-circle\/$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Vẽ vòng tròn' }),
    ).toBeVisible();
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByRole('link', { name: 'Về trang chủ Almost100' }),
    );
    await expect(page).toHaveURL(/\/$/);

    // Card -> Find Center -> Exit link/button home
    await tapOrClickLocator(
      page,
      isMobile,
      page
        .getByTestId('game-card-find-center')
        .getByRole('link', { name: 'Chơi ngay' }),
    );
    await expect(page).toHaveURL(/\/vi\/find-center\/$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Tìm tâm' }),
    ).toBeVisible();
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByRole('link', { name: 'Thoát trò chơi' }),
    );
    await expect(page).toHaveURL(/\/$/);

    // Card -> Perfect Second -> Exit home
    await tapOrClickLocator(
      page,
      isMobile,
      page
        .getByTestId('game-card-perfect-second')
        .getByRole('link', { name: 'Chơi ngay' }),
    );
    await expect(page).toHaveURL(/\/vi\/perfect-second\/$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Đếm 10 giây' }),
    ).toBeVisible();
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByRole('link', { name: 'Thoát trò chơi' }),
    );
    await expect(page).toHaveURL(/\/$/);

    // Header navigation -> /vi/best/
    if (isMobile) {
      await tapOrClickLocator(
        page,
        true,
        page.getByRole('button', { name: 'Mở menu điều hướng' }),
      );
      await tapOrClickLocator(
        page,
        true,
        page.locator('#mobile-nav-menu').getByRole('link', { name: 'Kỷ lục' }),
      );
    } else {
      await page.locator('header').getByRole('link', { name: 'Kỷ lục' }).click();
    }
    await expect(page).toHaveURL(/\/vi\/best\/$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Kỷ lục cá nhân' }),
    ).toBeVisible();

    // Footer Link -> /vi/about/ -> Link back home
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByTestId('site-footer').getByRole('link', { name: 'Giới thiệu' }),
    );
    await expect(page).toHaveURL(/\/vi\/about\/$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Almost100 là gì?' }),
    ).toBeVisible();

    await tapOrClickLocator(
      page,
      isMobile,
      page.getByRole('link', { name: 'Về trang chủ', exact: true }),
    );
    await expect(page).toHaveURL(/\/$/);

    // Verify RSC segment .txt requests succeeded (ISSUE-P3-10 regression check)
    expect(collector.rscResponses.length).toBeGreaterThan(0);
    expect(
      collector.rscResponses.every((r) => r.status === 200),
      `RSC segment responses: ${JSON.stringify(collector.rscResponses)}`,
    ).toBe(true);

    collector.assertNoErrors('STATIC-NAV-01');
  });
});
