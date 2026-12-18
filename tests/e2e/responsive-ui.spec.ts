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
  assertInsideViewport,
  assertNoHorizontalOverflow,
  assertTouchTargetSize,
  boxesOverlap,
  getRequiredBox,
  saveP2043Screenshot,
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
    await expect(page).toHaveURL(/\/prototype\.html\?view=best$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Kỷ lục của bạn' })).toBeVisible();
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

      const cards = page.locator('.grid .card');
      await expect(cards).toHaveCount(3);
      const boxes = [
        await getRequiredBox(cards.nth(0), `${vp.name} card 0`),
        await getRequiredBox(cards.nth(1), `${vp.name} card 1`),
        await getRequiredBox(cards.nth(2), `${vp.name} card 2`),
      ];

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
      await page.goto('/prototype.html?view=0');
      const canvasBox = await getRequiredBox(page.locator('.art canvas'), `${vp.name} canvas`);
      expect(
        Math.abs(canvasBox.width - canvasBox.height),
        `${vp.name} canvas width=${canvasBox.width}, height=${canvasBox.height}`,
      ).toBeLessThanOrEqual(1);
      await assertNoHorizontalOverflow(page, `Game G01 ${vp.name}`);
    }
  });

  test('RESP-09: canvas fits within visible viewport on normal-size game screens', async ({
    page,
  }) => {
    for (const vp of VIEWPORT_MATRIX.filter((v) => v.normalFit)) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const view of ['0', '1', '2']) {
        await page.goto(`/prototype.html?view=${view}`);
        await expect(page.locator('footer')).toBeHidden();
        const canvasBox = await getRequiredBox(
          page.locator('.art canvas'),
          `${vp.name} view=${view} canvas`,
        );
        assertInsideViewport(canvasBox, vp, `${vp.name} view=${view} canvas`);
      }
    }
  });

  test('RESP-10: primary controls fit within visible viewport on normal-size game screens', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    for (const vp of VIEWPORT_MATRIX.filter((v) => v.normalFit)) {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      await page.goto('/prototype.html?view=0');
      assertInsideViewport(
        await getRequiredBox(page.getByRole('button', { name: 'Hủy lượt' }), `${vp.name} G01 Hủy lượt`),
        vp,
        `${vp.name} G01 Hủy lượt`,
      );
      assertInsideViewport(
        await getRequiredBox(
          page.getByRole('button', { name: 'Thoát trò chơi' }),
          `${vp.name} G01 Thoát`,
        ),
        vp,
        `${vp.name} G01 Thoát`,
      );

      await page.goto('/prototype.html?view=2');
      const startBtn = page.getByRole('button', { name: 'Bắt đầu' });
      assertInsideViewport(
        await getRequiredBox(startBtn, `${vp.name} G03 Bắt đầu`),
        vp,
        `${vp.name} G03 Bắt đầu`,
      );
      await tapOrClickLocator(page, isMobile, startBtn);
      assertInsideViewport(
        await getRequiredBox(page.getByRole('button', { name: 'Dừng' }), `${vp.name} G03 Dừng`),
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

    const ctaButtons = page.locator('.card .cta');
    for (let i = 0; i < 3; i += 1) {
      assertTouchTargetSize(await getRequiredBox(ctaButtons.nth(i), `CTA ${i}`), `CTA ${i}`);
    }

    await tapOrClickLocator(page, isMobile, toggle);
    const menuLinks = page.locator('#mobile-nav-menu a');
    for (let i = 0; i < 2; i += 1) {
      assertTouchTargetSize(await getRequiredBox(menuLinks.nth(i), `Menu link ${i}`), `Menu link ${i}`);
    }

    await page.goto('/prototype.html?view=2');
    assertTouchTargetSize(
      await getRequiredBox(page.getByRole('button', { name: 'Thoát trò chơi' }), 'Exit button'),
      'Exit button',
    );
    assertTouchTargetSize(
      await getRequiredBox(page.getByRole('button', { name: 'Bắt đầu' }), 'Start button'),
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
    await page.goto('/prototype.html?view=0');

    const canvas = page.locator('.art canvas');
    const canvasBox = await getRequiredBox(canvas, 'G01 canvas');
    await drawStroke(page, isMobile, generateCirclePoints(canvasBox, { radiusRatio: 0.32, steps: 120 }));

    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();

    const artBox = await getRequiredBox(page.locator('.art'), 'Result .art');
    const scoreBox = await getRequiredBox(page.locator('.score'), 'Result .score');
    const detailBox = await getRequiredBox(page.locator('.detail'), 'Result .detail');
    const bestBox = await getRequiredBox(page.locator('.best'), 'Result .best');
    const retryBox = await getRequiredBox(page.getByRole('button', { name: 'Thử lại' }), 'Result Thử lại');
    const nextBox = await getRequiredBox(page.getByRole('button', { name: 'Trò tiếp' }), 'Result Trò tiếp');
    const copyBox = await getRequiredBox(page.getByRole('button', { name: 'Sao chép điểm' }), 'Result Sao chép điểm');

    expect(boxesOverlap(artBox, scoreBox)).toBe(false);
    expect(boxesOverlap(artBox, detailBox)).toBe(false);
    expect(boxesOverlap(artBox, retryBox)).toBe(false);
    expect(boxesOverlap(scoreBox, detailBox)).toBe(false);
    expect(boxesOverlap(detailBox, bestBox)).toBe(false);
    expect(boxesOverlap(retryBox, nextBox)).toBe(false);
    expect(boxesOverlap(retryBox, copyBox)).toBe(false);
    await assertNoHorizontalOverflow(page, 'Result screen');
  });

  test('RESP-13: cancelled screen reached via real action has no overlap and preserves aria-live', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=2');

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Hủy lượt' }));

    await expect(page.locator('.score')).toHaveText('Lượt chơi đã hủy');
    await expect(page.locator('.detail')).toHaveAttribute('aria-live', 'polite');

    const artBox = await getRequiredBox(page.locator('.art'), 'Cancel .art');
    const scoreBox = await getRequiredBox(page.locator('.score'), 'Cancel .score');
    const detailBox = await getRequiredBox(page.locator('.detail'), 'Cancel .detail');
    const retryBox = await getRequiredBox(page.getByRole('button', { name: 'Thử lại' }), 'Cancel Thử lại');
    const homeBox = await getRequiredBox(page.getByRole('button', { name: 'Trang chủ' }), 'Cancel Trang chủ');

    expect(boxesOverlap(artBox, scoreBox)).toBe(false);
    expect(boxesOverlap(scoreBox, detailBox)).toBe(false);
    expect(boxesOverlap(detailBox, retryBox)).toBe(false);
    expect(boxesOverlap(retryBox, homeBox)).toBe(false);
    await assertNoHorizontalOverflow(page, 'Cancelled screen');
  });

  test('RESP-14: portrait to landscape adaptation keeps canvas square and coordinate mapping accurate', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/prototype.html?view=1');

    const canvas = page.locator('.art canvas');
    const portraitArt = await getRequiredBox(canvas, 'Portrait canvas');
    const portraitPanel = await getRequiredBox(page.locator('.panel'), 'Portrait panel');
    expect(Math.abs(portraitArt.width - portraitArt.height)).toBeLessThanOrEqual(1);
    expect(portraitPanel.y).toBeGreaterThanOrEqual(portraitArt.y + portraitArt.height - 2);

    await page.setViewportSize({ width: 844, height: 390 });
    const landscapeArt = await getRequiredBox(canvas, 'Landscape canvas');
    const landscapePanel = await getRequiredBox(page.locator('.panel'), 'Landscape panel');
    expect(Math.abs(landscapeArt.width - landscapeArt.height)).toBeLessThanOrEqual(1);
    expect(landscapePanel.x).toBeGreaterThanOrEqual(landscapeArt.x + landscapeArt.width - 2);
    assertInsideViewport(landscapeArt, { width: 844, height: 390 }, 'Landscape canvas');

    const detected = await detectCircleCenterFromCanvas(canvas);
    await tapOrClick(page, isMobile, detected.centerCss.x, detected.centerCss.y);
    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    const detailText = (await page.locator('.detail').textContent()) ?? '';
    const match = detailText.match(/Lệch ngang ([+-]?\d+) và dọc ([+-]?\d+)/);
    expect(match, `Expected coordinate deviation in "${detailText}"`).not.toBeNull();
    expect(Math.abs(Number(match![1]))).toBeLessThanOrEqual(3);
    expect(Math.abs(Number(match![2]))).toBeLessThanOrEqual(3);
  });

  test('RESP-15: long Vietnamese text wraps cleanly without horizontal overflow', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/prototype.html?view=0');
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Hủy lượt' }));

    await expect(page.locator('.detail')).toContainText('Bạn đã hủy lượt chơi này.');
    const detailBox = await getRequiredBox(page.locator('.detail'), '320px detail');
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
        page.locator('#mobile-nav-menu').getByRole('link', { name: 'Xếp hạng mẫu' }),
      );
    } else {
      await page.getByRole('link', { name: 'Xếp hạng mẫu' }).click();
    }
    await expect(page.getByRole('heading', { level: 1, name: 'Bảng xếp hạng' })).toBeVisible();

    await page.goto('/prototype.html?view=1');
    const detected = await detectCircleCenterFromCanvas(page.locator('.art canvas'));
    await tapOrClick(page, isMobile, detected.centerCss.x, detected.centerCss.y);
    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('SCREENSHOTS: capture all P2-04.3 evidence screenshots', async ({ page }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.clock.install();

    if (!isMobile) {
      // Desktop 1366x768
      await page.setViewportSize({ width: 1366, height: 768 });
      await page.goto('/');
      await saveP2043Screenshot(page, 'desktop-home.png', true);

      await page.goto('/prototype.html?view=0');
      await saveP2043Screenshot(page, 'desktop-circle-ready.png', false);

      const b1 = await getRequiredBox(page.locator('.art canvas'), 'Desktop circle canvas');
      await drawStroke(page, false, generateCirclePoints(b1, { radiusRatio: 0.32, steps: 120 }));
      await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
      await saveP2043Screenshot(page, 'desktop-circle-result.png', false);

      await page.goto('/prototype.html?view=1');
      await saveP2043Screenshot(page, 'desktop-center.png', false);

      await page.goto('/prototype.html?view=2');
      await saveP2043Screenshot(page, 'desktop-timer.png', false);

      await page.getByRole('button', { name: 'Hủy lượt' }).click();
      await expect(page.locator('.score')).toHaveText('Lượt chơi đã hủy');
      await saveP2043Screenshot(page, 'desktop-cancelled.png', false);

      // Additional viewports
      await page.setViewportSize({ width: 320, height: 568 });
      await page.goto('/');
      await saveP2043Screenshot(page, 'small-320-home.png', true);
      await page.goto('/prototype.html?view=0');
      await saveP2043Screenshot(page, 'small-320-game.png', false);

      await page.setViewportSize({ width: 360, height: 800 });
      await page.goto('/prototype.html?view=0');
      await saveP2043Screenshot(page, 'mobile-360-game.png', false);

      await page.setViewportSize({ width: 430, height: 932 });
      await page.goto('/prototype.html?view=0');
      await saveP2043Screenshot(page, 'mobile-430-game.png', false);

      await page.setViewportSize({ width: 844, height: 390 });
      await page.goto('/prototype.html?view=0');
      await saveP2043Screenshot(page, 'landscape-844-game.png', false);

      await page.setViewportSize({ width: 768, height: 1024 });
      await page.goto('/');
      await saveP2043Screenshot(page, 'tablet-768-home.png', true);
      await page.goto('/prototype.html?view=0');
      await saveP2043Screenshot(page, 'tablet-768-game.png', false);

      await page.setViewportSize({ width: 1920, height: 1080 });
      await page.goto('/prototype.html?view=0');
      await saveP2043Screenshot(page, 'desktop-1920-game.png', false);
      return;
    }

    // Mobile 390x844
    await page.goto('/');
    await saveP2043Screenshot(page, 'mobile-home.png', true);

    await tapOrClickLocator(page, true, page.getByRole('button', { name: 'Mở menu điều hướng' }));
    await expect(page.locator('#mobile-nav-menu')).toBeVisible();
    await saveP2043Screenshot(page, 'mobile-menu-open.png', false);

    await page.goto('/prototype.html?view=0');
    await saveP2043Screenshot(page, 'mobile-circle-ready.png', false);

    const b1 = await getRequiredBox(page.locator('.art canvas'), 'Mobile circle canvas');
    await drawStroke(page, true, generateCirclePoints(b1, { radiusRatio: 0.32, steps: 120 }));
    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    await saveP2043Screenshot(page, 'mobile-circle-result.png', false);

    await page.goto('/prototype.html?view=1');
    await saveP2043Screenshot(page, 'mobile-center.png', false);

    await page.goto('/prototype.html?view=2');
    await saveP2043Screenshot(page, 'mobile-timer-ready.png', false);

    await tapOrClickLocator(page, true, page.getByRole('button', { name: 'Bắt đầu' }));
    await expect(page.getByRole('button', { name: 'Dừng' })).toBeVisible();
    await saveP2043Screenshot(page, 'mobile-timer-playing.png', false);

    await page.clock.fastForward(10_037);
    await tapOrClickLocator(page, true, page.getByRole('button', { name: 'Dừng' }));
    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    await saveP2043Screenshot(page, 'mobile-timer-result.png', false);

    await page.goto('/prototype.html?view=0');
    await tapOrClickLocator(page, true, page.getByRole('button', { name: 'Hủy lượt' }));
    await expect(page.locator('.score')).toHaveText('Lượt chơi đã hủy');
    await saveP2043Screenshot(page, 'mobile-cancelled.png', false);
  });
});
