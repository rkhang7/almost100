import { EXPECTED_RELEASED_GAMES } from './helpers/routes';
import { expect, test } from '@playwright/test';
import {
  detectCircleCenterFromCanvas,
  drawStroke,
  generateCirclePoints,
  isMobileProject,
  tapOrClick,
  tapOrClickLocator,
} from './helpers/gameplay';
import {
  waitForCanvasReady,
  waitForCanvasResizeSettlement,
} from './helpers/interaction';
import {
  assertInsideViewport,
  assertNoHorizontalOverflow,
  assertTouchTargetSize,
  boxesOverlap,
  getRequiredBox,
  VIEWPORT_MATRIX,
} from './helpers/responsive';

test.describe('Responsive UI & Gameplay Experience', () => {
  test('RESP-01: homepage does not overflow horizontally across viewport matrix', async ({
    page,
  }) => {
    for (const vp of VIEWPORT_MATRIX) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await assertNoHorizontalOverflow(page, `Home ${vp.name}`);
    }
  });

  test('RESP-02: mobile header links do not overlap and hamburger menu is visible on mobile widths', async ({
    page,
  }) => {
    for (const vp of VIEWPORT_MATRIX.filter((v) => v.width <= 768)) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/');

      const brandBox = await getRequiredBox(page.locator('header .brand'), `${vp.name} brand`);
      const toggle = page.getByRole('button', { name: 'Mở menu điều hướng' });
      const toggleBox = await getRequiredBox(toggle, `${vp.name} menu toggle`);

      await expect(page.locator('header .desktop-nav')).toBeHidden();
      expect(boxesOverlap(brandBox, toggleBox, 0)).toBe(false);
      assertInsideViewport(brandBox, vp, `${vp.name} brand`);
      assertInsideViewport(toggleBox, vp, `${vp.name} menu toggle`);
    }
  });

  test('RESP-03: mobile menu opens and closes on toggle click and outside click', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    if (!isMobile) {
      await page.setViewportSize({ width: 390, height: 844 });
    }

    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Mở menu điều hướng' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toHaveAttribute('aria-controls', 'mobile-nav-menu');

    await tapOrClickLocator(page, isMobile, toggle);
    const closeToggle = page.getByRole('button', { name: 'Đóng menu điều hướng' });
    await expect(closeToggle).toHaveAttribute('aria-expanded', 'true');
    const menu = page.locator('#mobile-nav-menu');
    await expect(menu).toBeVisible();

    const menuLinks = menu.locator('a');
    await expect(menuLinks).toHaveCount(2);
    const link0Box = await getRequiredBox(menuLinks.nth(0), 'Mobile menu link 0');
    const link1Box = await getRequiredBox(menuLinks.nth(1), 'Mobile menu link 1');
    expect(boxesOverlap(link0Box, link1Box, 0)).toBe(false);
    assertInsideViewport(
      await getRequiredBox(menu, 'Mobile menu dropdown'),
      { width: 390, height: 844 },
      'Mobile menu dropdown',
    );

    const headingBox = await getRequiredBox(page.getByRole('heading', { level: 1 }), 'Home heading');
    await tapOrClick(page, isMobile, headingBox.x + 10, headingBox.y + 10);
    await expect(menu).toBeHidden();
    await expect(page.getByRole('button', { name: 'Mở menu điều hướng' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  test('RESP-04: mobile menu closes on Escape and restores focus to menu button', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    if (!isMobile) {
      await page.setViewportSize({ width: 390, height: 844 });
    }
    await page.goto('/');

    const toggle = page.getByRole('button', { name: 'Mở menu điều hướng' });
    await tapOrClickLocator(page, isMobile, toggle);
    await expect(page.locator('#mobile-nav-menu')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.locator('#mobile-nav-menu')).toBeHidden();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toBeFocused();
  });

  test('RESP-05: mobile menu navigation works correctly', async ({ page }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    if (!isMobile) {
      await page.setViewportSize({ width: 390, height: 844 });
    }

    await page.goto('/');
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Mở menu điều hướng' }));
    await tapOrClickLocator(
      page,
      isMobile,
      page.locator('#mobile-nav-menu').getByRole('link', { name: 'Kỷ lục' }),
    );
    await expect(page).toHaveURL(/\/vi\/best\/$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Kỷ lục cá nhân' })).toBeVisible();
  });

  test('RESP-06: desktop navigation remains visible, spaced, and accessible', async ({
    page,
  }) => {
    for (const vp of [
      { width: 1366, height: 768 },
      { width: 1920, height: 1080 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto('/');

      await expect(page.locator('header .mobile-nav')).toBeHidden();
      const links = page.locator('header .desktop-nav a');
      await expect(links).toHaveCount(2);

      const box0 = await getRequiredBox(links.nth(0), 'Desktop nav link 0');
      const box1 = await getRequiredBox(links.nth(1), 'Desktop nav link 1');
      expect(boxesOverlap(box0, box1, 0)).toBe(false);
      expect(box1.x - (box0.x + box0.width)).toBeGreaterThanOrEqual(8);
    }
  });

  test('RESP-07: game cards do not overflow or overlap across viewports', async ({ page }) => {
    for (const vp of VIEWPORT_MATRIX) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/');

      const cards = page.getByTestId('home-games-grid').locator('article');
      await expect(cards).toHaveCount(EXPECTED_RELEASED_GAMES.length);
      const boxes = [];
      for (let i = 0; i < EXPECTED_RELEASED_GAMES.length; i += 1) {
        boxes.push(await getRequiredBox(cards.nth(i), `${vp.name} card ${i}`));
      }

      for (let i = 0; i < boxes.length; i += 1) {
        expect(boxes[i].x).toBeGreaterThanOrEqual(0);
        expect(boxes[i].x + boxes[i].width).toBeLessThanOrEqual(vp.width + 1);
        for (let j = i + 1; j < boxes.length; j += 1) {
          expect(boxesOverlap(boxes[i], boxes[j], 0)).toBe(false);
        }
      }
    }
  });

  test('RESP-08: canvas remains square within 1 CSS pixel across all viewports', async ({
    page,
  }) => {
    for (const vp of VIEWPORT_MATRIX) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/vi/perfect-circle/');
      const canvasBox = await getRequiredBox(page.getByTestId('game-canvas'), `${vp.name} canvas`);
      expect(
        Math.abs(canvasBox.width - canvasBox.height),
        `${vp.name} canvas width=${canvasBox.width}, height=${canvasBox.height}`,
      ).toBeLessThanOrEqual(1);
      await assertNoHorizontalOverflow(page, `Game G01 ${vp.name}`);
    }
  });

  test('RESP-09: game stage fits within visible viewport on normal-size game screens', async ({
    page,
  }) => {
    for (const vp of VIEWPORT_MATRIX.filter((v) => v.normalFit)) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of [
        { url: '/vi/perfect-circle/', testId: 'game-canvas' },
        { url: '/vi/find-center/', testId: 'game-canvas' },
        { url: '/vi/perfect-second/', testId: 'timer-surface' },
      ]) {
        await page.goto(route.url);
        await expect(page.getByTestId('site-footer')).toHaveCount(0);
        const stageBox = await getRequiredBox(
          page.getByTestId(route.testId),
          `${vp.name} ${route.url} stage`,
        );
        assertInsideViewport(stageBox, vp, `${vp.name} ${route.url} stage`);
      }
    }
  });

  test('RESP-10: primary controls fit within visible viewport on normal-size game screens', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    for (const vp of VIEWPORT_MATRIX.filter((v) => v.normalFit)) {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      await page.goto('/vi/perfect-circle/');
      assertInsideViewport(
        await getRequiredBox(page.getByRole('button', { name: 'Hủy lượt' }), `${vp.name} G01 Hủy lượt`),
        vp,
        `${vp.name} G01 Hủy lượt`,
      );
      assertInsideViewport(
        await getRequiredBox(
          page.getByRole('link', { name: 'Thoát trò chơi' }),
          `${vp.name} G01 Thoát`,
        ),
        vp,
        `${vp.name} G01 Thoát`,
      );

      await page.goto('/vi/perfect-second/');
      const startBtn = page.getByTestId('active-action-btn');
      assertInsideViewport(
        await getRequiredBox(startBtn, `${vp.name} G03 Bắt đầu`),
        vp,
        `${vp.name} G03 Bắt đầu`,
      );
      await tapOrClickLocator(page, isMobile, startBtn);
      assertInsideViewport(
        await getRequiredBox(page.getByTestId('active-action-btn'), `${vp.name} G03 Dừng`),
        vp,
        `${vp.name} G03 Dừng`,
      );
      assertInsideViewport(
        await getRequiredBox(page.getByRole('button', { name: 'Hủy lượt' }), `${vp.name} G03 Hủy lượt`),
        vp,
        `${vp.name} G03 Hủy lượt`,
      );
    }
  });

  test('RESP-11: primary interactive controls meet 44x44 CSS pixel minimum touch target', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    if (!isMobile) {
      await page.setViewportSize({ width: 390, height: 844 });
    }

    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Mở menu điều hướng' });
    assertTouchTargetSize(await getRequiredBox(toggle, 'Hamburger toggle'), 'Hamburger toggle');

    const ctaButtons = page.getByRole('link', { name: 'Chơi ngay' });
    for (let i = 0; i < 3; i += 1) {
      assertTouchTargetSize(await getRequiredBox(ctaButtons.nth(i), `CTA ${i}`), `CTA ${i}`);
    }

    await tapOrClickLocator(page, isMobile, toggle);
    const menuLinks = page.locator('#mobile-nav-menu a');
    for (let i = 0; i < 2; i += 1) {
      assertTouchTargetSize(await getRequiredBox(menuLinks.nth(i), `Menu link ${i}`), `Menu link ${i}`);
    }

    await page.goto('/vi/perfect-second/');
    assertTouchTargetSize(
      await getRequiredBox(page.getByRole('link', { name: 'Thoát trò chơi' }), 'Exit button'),
      'Exit button',
    );
    assertTouchTargetSize(
      await getRequiredBox(page.getByTestId('active-action-btn'), 'Start button'),
      'Start button',
    );
    assertTouchTargetSize(
      await getRequiredBox(page.getByRole('button', { name: 'Hủy lượt' }), 'Cancel button'),
      'Cancel button',
    );
  });

  test('RESP-12: game result screen reached via real gameplay has no overlap', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/vi/perfect-circle/');

    const canvas = page.getByTestId('game-canvas');
    const canvasBox = await getRequiredBox(canvas, 'G01 canvas');
    await drawStroke(page, isMobile, generateCirclePoints(canvasBox, { radiusRatio: 0.32, steps: 96 }));

    await expect(page.getByRole('button', { name: 'Chơi lại' })).toBeVisible();

    const artBox = await getRequiredBox(canvas, 'Result canvas');
    const scoreBox = await getRequiredBox(page.getByTestId('result-score'), 'Result score');
    const summaryBox = await getRequiredBox(page.getByTestId('result-summary'), 'Result summary');
    const retryBox = await getRequiredBox(page.getByRole('button', { name: 'Chơi lại' }), 'Result Chơi lại');
    const shareBox = await getRequiredBox(page.getByRole('button', { name: 'Thách bạn' }), 'Result Thách bạn');
    const nextBox = await getRequiredBox(page.getByTestId('next-game-link'), 'Result next game');

    expect(boxesOverlap(artBox, scoreBox)).toBe(false);
    expect(boxesOverlap(artBox, summaryBox)).toBe(false);
    expect(boxesOverlap(artBox, retryBox)).toBe(false);
    expect(boxesOverlap(scoreBox, summaryBox)).toBe(false);
    expect(boxesOverlap(retryBox, shareBox)).toBe(false);
    expect(boxesOverlap(retryBox, nextBox)).toBe(false);
    await assertNoHorizontalOverflow(page, 'Result screen');
  });

  test('RESP-13: cancelled screen reached via real action has no overlap and preserves aria-live', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/vi/perfect-second/');

    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Hủy lượt' }));

    await expect(page.getByTestId('cancelled-heading')).toHaveText('Lượt chơi đã hủy');
    await expect(page.getByTestId('cancelled-detail')).toHaveAttribute('aria-live', 'polite');

    const artBox = await getRequiredBox(page.getByTestId('timer-surface'), 'Cancel surface');
    const headingBox = await getRequiredBox(page.getByTestId('cancelled-heading'), 'Cancel heading');
    const detailBox = await getRequiredBox(page.getByTestId('cancelled-detail'), 'Cancel detail');
    const retryBox = await getRequiredBox(page.getByRole('button', { name: 'Thử lại' }), 'Cancel Thử lại');
    const homeBox = await getRequiredBox(
      page.getByRole('link', { name: 'Trang chủ', exact: true }),
      'Cancel Trang chủ',
    );

    expect(boxesOverlap(artBox, headingBox)).toBe(false);
    expect(boxesOverlap(headingBox, detailBox)).toBe(false);
    expect(boxesOverlap(detailBox, retryBox)).toBe(false);
    expect(boxesOverlap(retryBox, homeBox)).toBe(false);
    await assertNoHorizontalOverflow(page, 'Cancelled screen');
  });

  test('RESP-14: portrait to landscape adaptation keeps canvas square and coordinate mapping accurate', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/vi/find-center/');

    const canvas = page.getByTestId('game-canvas');
    const portraitArt = await getRequiredBox(canvas, 'Portrait canvas');
    expect(Math.abs(portraitArt.width - portraitArt.height)).toBeLessThanOrEqual(1);

    await page.setViewportSize({ width: 844, height: 390 });
    await waitForCanvasResizeSettlement(page);
    const landscapeArt = await getRequiredBox(canvas, 'Landscape canvas');
    expect(Math.abs(landscapeArt.width - landscapeArt.height)).toBeLessThanOrEqual(1);
    assertInsideViewport(landscapeArt, { width: 844, height: 390 }, 'Landscape canvas');

    const detected = await detectCircleCenterFromCanvas(canvas);
    await tapOrClick(page, isMobile, detected.centerCss.x, detected.centerCss.y);
    await expect(page.getByRole('button', { name: 'Chơi lại' })).toBeVisible();
    const scoreText = (await page.getByTestId('result-score').textContent()) ?? '';
    expect(scoreText).toMatch(/^(9\d|100),\d{2}%$/);
  });

  test('RESP-15: long Vietnamese text wraps cleanly without horizontal overflow', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/vi/perfect-circle/');
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Hủy lượt' }));

    await expect(page.getByTestId('cancelled-detail')).toContainText('Bạn đã hủy lượt chơi này.');
    const detailBox = await getRequiredBox(page.getByTestId('cancelled-detail'), '320px detail');
    expect(detailBox.x + detailBox.width).toBeLessThanOrEqual(320);
    await assertNoHorizontalOverflow(page, '320px wrapped detail');
  });

  test('RESP-16: zero console errors and page errors across responsive gameplay and navigation', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];

    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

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
    await expect(page.getByRole('heading', { level: 1, name: 'Almost100 là gì?' })).toBeVisible();

    await page.goto('/vi/find-center/');
    await waitForCanvasReady(page, { requirePaintedPixels: true });
    const detected = await detectCircleCenterFromCanvas(page.getByTestId('game-canvas'));
    await tapOrClick(page, isMobile, detected.centerCss.x, detected.centerCss.y);
    await expect(page.getByRole('button', { name: 'Chơi lại' })).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
