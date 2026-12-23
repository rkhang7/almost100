import { expect, test } from '@playwright/test';
import { isMobileProject, tapOrClickLocator } from '../helpers/gameplay';
import {
  assertNoHorizontalOverflow,
  assertTouchTargetSize,
  getRequiredBox,
} from '../helpers/responsive';
import {
  installDeterministicSeedSequence,
  openFindCenter,
  submitKeyboardSelection,
} from '../find-center/helpers';
import {
  openPerfectSecondWithClock,
  playTimedRound,
} from '../perfect-second/helpers';
import {
  GAME_ROUTE,
  assertRetryVisibleInViewport,
  buildLogicalCirclePoints,
  drawLogicalStroke,
  openPerfectCircle,
  saveNamedScreenshot,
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

test.describe('Perfect Circle Responsive, DPR & Shared Replay UX E2E', () => {
  test('PC-E2E-23: responsive matrix 320px to 1920px keeps square 1:1 board, >=44px controls, and zero overflow', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);

    for (const vp of RESPONSIVE_VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await openPerfectCircle(page);
      await assertNoHorizontalOverflow(page, `pc-${vp.name}-ready`);

      const surfaceBox = await getRequiredBox(
        page.getByTestId('game-stage-surface'),
        `pc-surface-${vp.name}`,
      );
      const cancelBox = await getRequiredBox(
        page.getByRole('button', { name: 'Hủy lượt' }),
        `pc-cancel-${vp.name}`,
      );

      assertTouchTargetSize(cancelBox, `pc-cancel-${vp.name}`);
      expect(Math.abs(surfaceBox.width - surfaceBox.height)).toBeLessThanOrEqual(2);
      expect(surfaceBox.width).toBeGreaterThanOrEqual(190);
      expect(surfaceBox.x + surfaceBox.width).toBeLessThanOrEqual(vp.width + 1);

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

  test('PC-E2E-24: DPR 1, 2, and 3 scaling preserves square backing-store geometry', async ({
    browser,
  }) => {
    for (const dpr of [1, 2, 3]) {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: dpr,
      });
      const p = await context.newPage();
      await p.goto(GAME_ROUTE);
      await expect(p.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');
      await p.waitForFunction((expectedDpr: number) => {
        const cv = document.querySelector('[data-testid="game-canvas"]') as HTMLCanvasElement | null;
        if (!cv) return false;
        const rect = cv.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return false;
        return Math.abs(cv.width - Math.round(rect.width * expectedDpr)) <= 2;
      }, dpr);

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

  test('PC-E2E-25: shared replay UX keeps Chơi lại inside initial viewport on 390x844 and 360x800 across ALL THREE migrated games', async ({
    browser,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);

    for (const vp of [
      { width: 390, height: 844, capture: true },
      { width: 360, height: 800, capture: false },
    ]) {
      // 1. Perfect Second (fresh page)
      {
        const ctx = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          hasTouch: isMobile,
          isMobile,
        });
        const p = await ctx.newPage();
        await openPerfectSecondWithClock(p);
        await playTimedRound(p, testInfo, 10_037);
        await assertRetryVisibleInViewport(p, `perfect-second-${vp.width}x${vp.height}`);
        if (!isMobile && vp.capture) {
          await saveNamedScreenshot(p, 'ux-perfect-second-result-mobile-viewport', {
            fullPage: false,
          });
          await saveNamedScreenshot(p, 'ux-perfect-second-result-mobile-fullpage', {
            fullPage: true,
          });
        }
        await ctx.close();
      }

      // 2. Find Center (fresh page)
      {
        const ctx = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          hasTouch: isMobile,
          isMobile,
        });
        const p = await ctx.newPage();
        const [challenge] = await installDeterministicSeedSequence(p, [[303, 404]]);
        await openFindCenter(p);
        await submitKeyboardSelection(p, challenge.centerX + 1, challenge.centerY);
        await assertRetryVisibleInViewport(p, `find-center-${vp.width}x${vp.height}`);
        if (!isMobile && vp.capture) {
          await saveNamedScreenshot(p, 'ux-find-center-result-mobile-viewport', {
            fullPage: false,
          });
          await saveNamedScreenshot(p, 'ux-find-center-result-mobile-fullpage', {
            fullPage: true,
          });
        }
        await ctx.close();
      }

      // 3. Perfect Circle (fresh page)
      {
        const ctx = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          hasTouch: isMobile,
          isMobile,
        });
        const p = await ctx.newPage();
        await openPerfectCircle(p);
        await drawLogicalStroke(p, isMobile, buildLogicalCirclePoints({ radius: 260, steps: 96 }));
        await expect(p.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
        await assertRetryVisibleInViewport(p, `perfect-circle-${vp.width}x${vp.height}`);
        if (!isMobile && vp.capture) {
          await saveNamedScreenshot(p, 'ux-perfect-circle-result-mobile-viewport', {
            fullPage: false,
          });
          await saveNamedScreenshot(p, 'ux-perfect-circle-result-mobile-fullpage', {
            fullPage: true,
          });
        }
        await ctx.close();
      }
    }
  });

  test('PC-E2E-26: reduced motion and narrow 320px completed result remain usable and retryable', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 320, height: 568 });
    await openPerfectCircle(page);

    await drawLogicalStroke(page, isMobile, buildLogicalCirclePoints({ radius: 260, steps: 90 }));
    await assertNoHorizontalOverflow(page, 'pc-320-completed-reduced');
    const retryBtn = page.getByRole('button', { name: 'Chơi lại' });
    assertTouchTargetSize(await getRequiredBox(retryBtn, 'pc-retry-320'), 'pc-retry-320');
    await tapOrClickLocator(page, isMobile, retryBtn);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');
  });
});
