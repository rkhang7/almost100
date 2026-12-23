import { expect, test, type Page } from '@playwright/test';
import {
  detectCircleCenterFromCanvas,
  isMobileProject,
  tapOrClick,
  tapOrClickLocator,
} from '../helpers/gameplay';
import {
  buildLogicalCirclePoints,
  drawLogicalStroke,
} from '../perfect-circle/helpers';
import { playTimedRound, openPerfectSecondWithClock } from '../perfect-second/helpers';

async function waitForCanvasDrawn(page: Page): Promise<void> {
  await expect(page.getByTestId('game-canvas')).toBeVisible();
  await page.waitForFunction(() => {
    const cv = document.querySelector('[data-testid="game-canvas"]') as HTMLCanvasElement | null;
    return Boolean(cv && cv.width > 0 && cv.height > 0);
  });
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

test.describe('Website Homepage, Navigation & Sharing E2E', () => {
  test('WEB-E2E-01: homepage loads with hero, featured CTA, registry cards, and zero prototype/harness links', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto('/');
    await expect(page).toHaveTitle('Almost100 — Bạn có thể đạt 100%?');
    await expect(
      page.getByRole('heading', { level: 1, name: /Bạn có thể đạt 100%\s*\?/ }),
    ).toBeVisible();
    await expect(
      page.getByText('Những thử thách tưởng chừng đơn giản. Nhưng hoàn hảo thì không dễ.'),
    ).toBeVisible();
    await expect(page.getByTestId('hero-try-now')).toHaveAttribute(
      'href',
      '/vi/perfect-circle/',
    );

    const cards = page.getByTestId('home-games-grid').locator('article');
    await expect(cards).toHaveCount(3);
    await expect(cards.nth(0)).toContainText('Vẽ vòng tròn');
    await expect(cards.nth(1)).toContainText('Tìm tâm');
    await expect(cards.nth(2)).toContainText('Đếm 10 giây');

    await expect(page.locator('a[href*="prototype.html"]')).toHaveCount(0);
    await expect(page.locator('a[href*="engine-harness"]')).toHaveCount(0);
    await expect(page.getByText('Xếp hạng mẫu')).toHaveCount(0);
    await expect(page.getByText('Quy chuẩn giao diện')).toHaveCount(0);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('WEB-E2E-02: featured Thử ngay and each game card navigate to real game routes and return home', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/');

    // Featured CTA -> Perfect Circle
    await tapOrClickLocator(page, isMobile, page.getByTestId('hero-try-now'));
    await expect(page).toHaveURL(/\/vi\/perfect-circle\/$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Vẽ vòng tròn' })).toBeVisible();
    await tapOrClickLocator(page, isMobile, page.getByRole('link', { name: 'Về trang chủ Almost100' }));
    await expect(page).toHaveURL(/\/$/);

    // Find Center card -> /vi/find-center/ -> exit home
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByTestId('game-card-find-center').getByRole('link', { name: 'Chơi ngay' }),
    );
    await expect(page).toHaveURL(/\/vi\/find-center\/$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Tìm tâm' })).toBeVisible();
    await tapOrClickLocator(page, isMobile, page.getByRole('link', { name: 'Thoát trò chơi' }));
    await expect(page).toHaveURL(/\/$/);

    // Perfect Second card -> /vi/perfect-second/ -> exit home
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByTestId('game-card-perfect-second').getByRole('link', { name: 'Chơi ngay' }),
    );
    await expect(page).toHaveURL(/\/vi\/perfect-second\/$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Đếm 10 giây' })).toBeVisible();
    await tapOrClickLocator(page, isMobile, page.getByRole('link', { name: 'Thoát trò chơi' }));
    await expect(page).toHaveURL(/\/$/);
  });

  test('WEB-E2E-03: cross-game navigation cycles perfect-circle -> find-center -> perfect-second -> perfect-circle after completion only', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);

    // 1. Perfect Circle -> complete -> next-game-link points to Find Center
    await page.goto('/vi/perfect-circle/');
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');
    await expect(page.getByTestId('next-game-link')).toHaveCount(0);
    await waitForCanvasDrawn(page);

    await drawLogicalStroke(page, isMobile, buildLogicalCirclePoints({ radius: 260, steps: 96 }));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    const next1 = page.getByTestId('next-game-link');
    await expect(next1).toContainText('Tìm tâm');
    await expect(next1).toHaveAttribute('href', '/vi/find-center/');

    await tapOrClickLocator(page, isMobile, next1);
    await expect(page).toHaveURL(/\/vi\/find-center\/$/);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');
    await expect(page.getByTestId('next-game-link')).toHaveCount(0);
    await waitForCanvasDrawn(page);

    // 2. Find Center -> complete -> next-game-link points to Perfect Second
    const detected = await detectCircleCenterFromCanvas(page.getByTestId('game-canvas'));
    await tapOrClick(page, isMobile, detected.centerCss.x, detected.centerCss.y);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    const next2 = page.getByTestId('next-game-link');
    await expect(next2).toContainText('Đếm 10 giây');
    await expect(next2).toHaveAttribute('href', '/vi/perfect-second/');

    await tapOrClickLocator(page, isMobile, next2);
    await expect(page).toHaveURL(/\/vi\/perfect-second\/$/);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');

    // 3. Perfect Second -> start then abandon via Exit before completing -> must NOT save G03
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');
    await tapOrClickLocator(page, isMobile, page.getByRole('link', { name: 'Thoát trò chơi' }));
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByTestId('home-best-empty-perfect-second')).toBeVisible();

    // 4. Complete Perfect Second -> next-game-link points back to Perfect Circle
    await page.clock.install({ time: 1_700_000_000_000 });
    await page.clock.pauseAt(1_700_000_000_000);
    await openPerfectSecondWithClock(page);
    await playTimedRound(page, testInfo, 10_037);
    const next3 = page.getByTestId('next-game-link');
    await expect(next3).toContainText('Vẽ vòng tròn');
    await expect(next3).toHaveAttribute('href', '/vi/perfect-circle/');
    await tapOrClickLocator(page, isMobile, next3);
    await expect(page).toHaveURL(/\/vi\/perfect-circle\/$/);
  });

  test('WEB-E2E-04: standardized Thách bạn button and success message across all 3 games', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.addInitScript(() => {
      let copied = '';
      Object.defineProperty(window, '__webCopiedShare', {
        get: () => copied,
        configurable: true,
      });
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (text: string) => {
            copied = text;
          },
        },
      });
    });

    // Perfect Circle
    await page.goto('/vi/perfect-circle/');
    await waitForCanvasDrawn(page);
    await drawLogicalStroke(page, isMobile, buildLogicalCirclePoints({ radius: 260, steps: 96 }));
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thách bạn' }));
    await expect(page.getByTestId('clipboard-success')).toHaveText(
      'Đã sao chép thử thách! Gửi cho bạn bè ngay nhé.',
    );

    // Find Center
    await page.goto('/vi/find-center/');
    await waitForCanvasDrawn(page);
    const detected = await detectCircleCenterFromCanvas(page.getByTestId('game-canvas'));
    await tapOrClick(page, isMobile, detected.centerCss.x, detected.centerCss.y);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thách bạn' }));
    await expect(page.getByTestId('clipboard-success')).toHaveText(
      'Đã sao chép thử thách! Gửi cho bạn bè ngay nhé.',
    );

    // Perfect Second
    await openPerfectSecondWithClock(page);
    await playTimedRound(page, testInfo, 10_037);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thách bạn' }));
    await expect(page.getByTestId('clipboard-success')).toHaveText(
      'Đã sao chép thử thách! Gửi cho bạn bè ngay nhé.',
    );
  });

  test('WEB-E2E-05: About page (/vi/about/) renders all required sections and current nav state', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/');

    if (isMobile) {
      await tapOrClickLocator(page, true, page.getByRole('button', { name: 'Mở menu điều hướng' }));
      await tapOrClickLocator(
        page,
        true,
        page.locator('#mobile-nav-menu').getByRole('link', { name: 'Giới thiệu' }),
      );
    } else {
      await page.locator('header').getByRole('link', { name: 'Giới thiệu' }).click();
    }

    await expect(page).toHaveURL(/\/vi\/about\/$/);
    await expect(page).toHaveTitle('Giới thiệu — Almost100');

    for (const heading of [
      'Almost100 là gì?',
      'Cách tính điểm',
      'Khi nào đạt 100%?',
      'Ba thử thách hiện có',
      'Cách lưu kỷ lục',
      'Giới hạn độ chính xác của thiết bị',
      'Quyền riêng tư',
    ]) {
      await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    }

    await expect(page.getByText(/Chỉ khi sai số đo được đúng bằng 0/)).toBeVisible();
    await expect(page.getByText(/không phải bài kiểm tra trí tuệ/i)).toBeVisible();
  });

  test('WEB-E2E-06: homepage reflects new personal best immediately after client-side navigation from game', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectSecondWithClock(page);
    await playTimedRound(page, testInfo, 10_037);
    await expect(page.getByTestId('result-score')).toHaveText('99,63%');

    // Client-side SPA navigation back home via Trang chủ link
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByRole('link', { name: 'Trang chủ', exact: true }),
    );
    await expect(page).toHaveURL(/\/$/);

    const bestList = page.getByTestId('home-best-list-perfect-second');
    await expect(bestList).toBeVisible();
    await expect(bestList).toContainText('99,63%');
    await expect(bestList).toContainText(isMobile ? 'Kỷ lục cảm ứng:' : 'Kỷ lục chuột:');
  });
});
