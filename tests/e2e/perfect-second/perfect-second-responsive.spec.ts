import { expect, test } from '@playwright/test';
import { isMobileProject, tapOrClickLocator } from '../helpers/gameplay';
import {
  assertNoHorizontalOverflow,
  assertTouchTargetSize,
  getRequiredBox,
} from '../helpers/responsive';
import {
  GAME_ROUTE,
  openPerfectSecondWithClock,
  playTimedRound,
  saveResponsiveScreenshot,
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

test.describe('Perfect Second Responsive & Accessibility E2E', () => {
  test('PS-E2E-21: responsive matrix 320px to 1920px has no overflow, clipping, or overlap', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);

    for (const vp of RESPONSIVE_VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(GAME_ROUTE);

      await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');
      await assertNoHorizontalOverflow(page, `ps-${vp.name}-ready`);

      // Primary action and surface visible without unnecessary scrolling
      const startBtn = page.getByRole('button', { name: 'Bắt đầu' });
      const cancelBtn = page.getByRole('button', { name: 'Hủy lượt' });
      const surface = page.getByTestId('timer-surface');

      const startBox = await getRequiredBox(startBtn, `start-${vp.name}`);
      const cancelBox = await getRequiredBox(cancelBtn, `cancel-${vp.name}`);
      const surfaceBox = await getRequiredBox(surface, `surface-${vp.name}`);

      assertTouchTargetSize(startBox, `start-${vp.name}`);
      assertTouchTargetSize(cancelBox, `cancel-${vp.name}`);
      expect(startBox.y + startBox.height).toBeLessThanOrEqual(vp.height + 24);
      expect(surfaceBox.width).toBeGreaterThanOrEqual(180);
      expect(surfaceBox.x + surfaceBox.width).toBeLessThanOrEqual(
        vp.width + 1,
      );

      // Verify Start and Cancel buttons do not overlap
      const buttonsOverlap =
        startBox.x < cancelBox.x + cancelBox.width &&
        startBox.x + startBox.width > cancelBox.x &&
        startBox.y < cancelBox.y + cancelBox.height &&
        startBox.y + startBox.height > cancelBox.y;
      expect(buttonsOverlap).toBe(false);

      // Ensure browser zoom/scroll is not globally blocked
      const touchAction = await page.evaluate(() => ({
        html: getComputedStyle(document.documentElement).touchAction,
        body: getComputedStyle(document.body).touchAction,
      }));
      expect(touchAction.html).not.toBe('none');
      expect(touchAction.body).not.toBe('none');

      if (!isMobile && vp.capture) {
        await saveResponsiveScreenshot(page, `responsive-${vp.name}`);
      }
    }
  });

  test('PS-E2E-22: reduced motion support and accessible COMPLETED layout on small viewport', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 320, height: 568 });
    await openPerfectSecondWithClock(page);

    await playTimedRound(page, testInfo, 10_000);
    await assertNoHorizontalOverflow(page, 'ps-320-completed-reduced-motion');

    await expect(page.getByTestId('result-score')).toHaveText('100,00%');
    await expect(page.getByTestId('perfect-celebration')).toBeVisible();

    const retryBox = await getRequiredBox(
      page.getByRole('button', { name: 'Chơi lại' }),
      'retry-320',
    );
    assertTouchTargetSize(retryBox, 'retry-320');

    // Verify retry works cleanly under reduced motion
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Chơi lại' }));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');
  });
});
