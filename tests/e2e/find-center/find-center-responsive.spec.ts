import { expect, test } from '@playwright/test';
import { isMobileProject, tapOrClickLocator } from '../helpers/gameplay';
import { waitForCanvasResizeSettlement } from '../helpers/interaction';
import {
  assertNoHorizontalOverflow,
  assertTouchTargetSize,
  getRequiredBox,
} from '../helpers/responsive';
import {
  GAME_ROUTE,
  installDeterministicSeedSequence,
  logicalToCssPoint,
  openFindCenter,
  saveNamedScreenshot,
  startPointerDrag,
  submitKeyboardSelection,
} from './helpers';

const RESPONSIVE_VIEWPORTS = [
  { name: '320px', width: 320, height: 568, capture: true },
  { name: '360px', width: 360, height: 800, capture: true },
  { name: '375px', width: 375, height: 812, capture: true },
  { name: '390px', width: 390, height: 844, capture: false },
  { name: '430px', width: 430, height: 932, capture: true },
  { name: '768px', width: 768, height: 1024, capture: true },
  { name: '1366px', width: 1366, height: 768, capture: false },
  { name: '1920px', width: 1920, height: 1080, capture: true },
] as const;

test.describe('Find the Center Responsive, DPR & Resize E2E', () => {
  test('FC-E2E-21: responsive matrix 320px to 1920px keeps square 1:1 board, >=44px controls, and zero overflow', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);

    for (const vp of RESPONSIVE_VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await openFindCenter(page);
      await assertNoHorizontalOverflow(page, `fc-${vp.name}-playing`);

      const surfaceBox = await getRequiredBox(
        page.getByTestId('game-stage-surface'),
        `surface-${vp.name}`,
      );
      const cancelBox = await getRequiredBox(
        page.getByRole('button', { name: 'Hủy lượt' }),
        `cancel-${vp.name}`,
      );

      assertTouchTargetSize(cancelBox, `cancel-${vp.name}`);
      // Square 1:1 aspect ratio preserved (no ellipse stretching)
      expect(Math.abs(surfaceBox.width - surfaceBox.height)).toBeLessThanOrEqual(2);
      expect(surfaceBox.width).toBeGreaterThanOrEqual(190);
      expect(surfaceBox.x + surfaceBox.width).toBeLessThanOrEqual(vp.width + 1);

      // Browser zoom/scroll is not globally blocked
      const touchAction = await page.evaluate(() => ({
        html: getComputedStyle(document.documentElement).touchAction,
        body: getComputedStyle(document.body).touchAction,
        canvas: getComputedStyle(document.querySelector('[data-testid="game-canvas"]')!).touchAction,
      }));
      expect(touchAction.html).not.toBe('none');
      expect(touchAction.body).not.toBe('none');
      expect(touchAction.canvas).toBe('none');

      if (!isMobile && vp.capture) {
        await saveNamedScreenshot(page, `responsive-${vp.name}`);
      }
    }
  });

  test('FC-E2E-22: DPR 1, 2, and 3 backing-store scaling preserves square geometry and crisp canvas', async ({
    browser,
  }) => {
    for (const dpr of [1, 2, 3]) {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: dpr,
      });
      const p = await context.newPage();
      await p.goto(GAME_ROUTE);
      await expect(p.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');

      const metrics = await p.evaluate(() => {
        const cv = document.querySelector('[data-testid="game-canvas"]') as HTMLCanvasElement;
        const rect = cv.getBoundingClientRect();
        return {
          dpr: window.devicePixelRatio,
          cssW: rect.width,
          cssH: rect.height,
          backingW: cv.width,
          backingH: cv.height,
        };
      });

      expect(metrics.dpr).toBe(dpr);
      expect(Math.abs(metrics.cssW - metrics.cssH)).toBeLessThanOrEqual(2);
      expect(Math.abs(metrics.backingW - Math.round(metrics.cssW * dpr))).toBeLessThanOrEqual(2);
      expect(Math.abs(metrics.backingH - Math.round(metrics.cssH * dpr))).toBeLessThanOrEqual(2);
      await context.close();
    }
  });

  test('FC-E2E-23: resize before selection, during active gesture, and after completion preserves logical challenge and score', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    const [challenge] = await installDeterministicSeedSequence(page, [[51, 52]]);
    await page.setViewportSize({ width: 1024, height: 768 });
    await openFindCenter(page);

    // Resize before selection
    await page.setViewportSize({ width: 780, height: 700 });
    await waitForCanvasResizeSettlement(page);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');

    // Start gesture, resize mid-gesture, then move & release at exact center of resized board
    const canvas = page.getByTestId('game-canvas');
    const startPt = await logicalToCssPoint(canvas, 300, 300);
    const drag = await startPointerDrag(page, isMobile, startPt);

    await page.setViewportSize({ width: 640, height: 820 });
    await waitForCanvasResizeSettlement(page);
    const centerPtAfterResize = await logicalToCssPoint(
      canvas,
      challenge.centerX,
      challenge.centerY,
    );
    await drag.moveTo(centerPtAfterResize);
    await drag.releaseAt();

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('result-score')).toHaveText('100,00%');

    // Resize after completion must never alter completed score or overflow
    await page.setViewportSize({ width: 320, height: 568 });
    await waitForCanvasResizeSettlement(page);
    await expect(page.getByTestId('result-score')).toHaveText('100,00%');
    await assertNoHorizontalOverflow(page, 'fc-resize-after-completed-320');
  });

  test('FC-E2E-24: reduced motion and narrow 320px zoom detail remain readable and retryable', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    const [challenge] = await installDeterministicSeedSequence(page, [[88, 89]]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 320, height: 568 });
    await openFindCenter(page);

    await submitKeyboardSelection(page, challenge.centerX + 5, challenge.centerY - 5);
    await assertNoHorizontalOverflow(page, 'fc-320-zoom-detail-reduced');

    const zoomBox = await getRequiredBox(
      page.getByTestId('center-zoom-detail'),
      'zoom-320',
    );
    expect(zoomBox.x + zoomBox.width).toBeLessThanOrEqual(320);

    const retryBtn = page.getByRole('button', { name: 'Chơi lại' });
    assertTouchTargetSize(await getRequiredBox(retryBtn, 'retry-320'), 'retry-320');
    await tapOrClickLocator(page, isMobile, retryBtn);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');
  });
});
