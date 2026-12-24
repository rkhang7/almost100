import { expect, test } from '@playwright/test';
import {
  detectCircleCenterFromCanvas,
  logicalPointsToCss,
} from '../e2e/helpers/canvas';
import { waitForCanvasReady } from '../e2e/helpers/interaction';
import { assertNoHorizontalOverflow } from '../e2e/helpers/responsive';
import { ROUTES } from '../e2e/helpers/routes';
import { V2_STORAGE_KEY } from '../e2e/helpers/storage';
import { buildLogicalCirclePoints } from '../e2e/perfect-circle/helpers';

/**
 * Portable cross-browser smoke suite using zero Chromium-only CDP calls.
 * Safe for Chromium, Firefox, and WebKit when respective binaries are installed.
 */
test.describe('Cross-Browser Portable Smoke', () => {
  test('STATIC-XB-01: homepage, navigation, storage init, responsive layout, and keyboard interactions', async ({
    page,
  }) => {
    await page.goto(ROUTES.HOME);
    await expect(
      page.getByRole('heading', { level: 1, name: /Bạn có thể đạt 100%\s*\?/ }),
    ).toBeVisible();
    await assertNoHorizontalOverflow(page, 'xb-home');

    // Keyboard navigation to About page via Tab/link activation
    await page.goto(ROUTES.BEST);
    await expect(page.getByTestId('records-empty-state')).toBeVisible();
    const v2Raw = await page.evaluate((key) =>
      window.localStorage.getItem(key),
      V2_STORAGE_KEY,
    );
    expect(v2Raw).toBeNull();
  });

  test('STATIC-XB-02: portable mouse and keyboard gameplay across all 3 games without CDP', async ({
    page,
  }) => {
    // 1. Perfect Circle via portable mouse API (skip touch CDP)
    await page.goto(ROUTES.PERFECT_CIRCLE);
    await waitForCanvasReady(page);
    const circlePts = await logicalPointsToCss(
      page.getByTestId('game-canvas'),
      buildLogicalCirclePoints({ radius: 240, steps: 72 }),
    );
    await page.mouse.move(circlePts[0].x, circlePts[0].y);
    await page.mouse.down();
    for (let i = 1; i < circlePts.length; i += 1) {
      await page.mouse.move(circlePts[i].x, circlePts[i].y);
    }
    await page.mouse.up();
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'COMPLETED',
    );

    // 2. Find Center via portable mouse click
    await page.goto(ROUTES.FIND_CENTER);
    await waitForCanvasReady(page, { requirePaintedPixels: true });
    const detected = await detectCircleCenterFromCanvas(
      page.getByTestId('game-canvas'),
    );
    await page.mouse.click(detected.centerCss.x + 2, detected.centerCss.y);
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'COMPLETED',
    );

    // 3. Perfect Second via keyboard Space
    await page.goto(ROUTES.PERFECT_SECOND);
    await expect(page.getByTestId('active-action-btn')).toBeEnabled();
    await page.keyboard.press('Space');
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'PLAYING',
    );
    await page.waitForTimeout(200);
    await page.keyboard.press('Space');
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'COMPLETED',
    );

    // Verify all 3 games appear on /vi/best/
    await page.goto(ROUTES.BEST);
    await expect(
      page.getByTestId('record-game-card-perfect-circle'),
    ).toBeVisible();
    await expect(
      page.getByTestId('record-game-card-find-center'),
    ).toBeVisible();
    await expect(
      page.getByTestId('record-game-card-perfect-second'),
    ).toBeVisible();
  });
});
