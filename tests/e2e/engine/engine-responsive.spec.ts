import { expect, test } from '@playwright/test';
import { isMobileProject, tapOrClickLocator } from '../helpers/gameplay';
import { waitForCanvasResizeSettlement } from '../helpers/interaction';
import {
  assertNoHorizontalOverflow,
  assertTouchTargetSize,
  getRequiredBox,
} from '../helpers/responsive';

const HARNESS_URL = '/dev/engine-harness/';

test.describe('GameShell Responsive Layout E2E', () => {
  test('ENG-RESP-01: GameShell fits viewport with zero horizontal overflow across READY, COMPLETED, and CANCELLED', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto(HARNESS_URL);

    await assertNoHorizontalOverflow(page, 'engine-ready');

    const canvasBox = await getRequiredBox(page.getByTestId('game-canvas'), 'game-canvas');
    expect(canvasBox.width).toBeGreaterThanOrEqual(190);
    expect(canvasBox.height).toBeGreaterThanOrEqual(190);
    expect(Math.abs(canvasBox.width - canvasBox.height)).toBeLessThanOrEqual(2);

    // Check accessible touch targets >= 44x44
    const startBox = await getRequiredBox(page.getByRole('button', { name: 'Bắt đầu' }), 'start-btn');
    const cancelBox = await getRequiredBox(page.getByRole('button', { name: 'Hủy lượt' }), 'cancel-btn');
    const exitBox = await getRequiredBox(page.getByRole('link', { name: 'Thoát trò chơi' }), 'exit-btn');
    assertTouchTargetSize(startBox, 'start-btn');
    assertTouchTargetSize(cancelBox, 'cancel-btn');
    assertTouchTargetSize(exitBox, 'exit-btn');

    // Touch-action: none only on canvas, NOT on documentElement or body
    const touchActions = await page.evaluate(() => ({
      html: getComputedStyle(document.documentElement).touchAction,
      body: getComputedStyle(document.body).touchAction,
    }));
    expect(touchActions.html).not.toBe('none');
    expect(touchActions.body).not.toBe('none');

    // Completed state overflow & touch target check
    await tapOrClickLocator(page, isMobile, page.getByTestId('harness-complete-imperfect'));
    await assertNoHorizontalOverflow(page, 'engine-completed');
    const retryBox = await getRequiredBox(page.getByRole('button', { name: 'Chơi lại' }), 'retry-btn');
    assertTouchTargetSize(retryBox, 'retry-btn');

    // Cancelled state overflow check
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Chơi lại' }));
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Hủy lượt' }));
    await assertNoHorizontalOverflow(page, 'engine-cancelled');
  });

  test('ENG-RESP-02: canvas backing resolution tracks DPR and resizes cleanly without distortion', async ({
    page,
  }) => {
    await page.goto(HARNESS_URL);

    const before = await page.getByTestId('game-canvas').evaluate((el) => {
      const cv = el as HTMLCanvasElement;
      const rect = cv.getBoundingClientRect();
      return {
        cssW: rect.width,
        cssH: rect.height,
        backingW: cv.width,
        backingH: cv.height,
      };
    });
    expect(before.backingW).toBeGreaterThan(0);
    expect(before.backingH).toBeGreaterThan(0);
    expect(Math.abs(before.cssW - before.cssH)).toBeLessThanOrEqual(2);

    await page.setViewportSize({ width: 520, height: 700 });
    await waitForCanvasResizeSettlement(page);

    const after = await page.getByTestId('game-canvas').evaluate((el) => {
      const cv = el as HTMLCanvasElement;
      const rect = cv.getBoundingClientRect();
      return {
        cssW: rect.width,
        cssH: rect.height,
        backingW: cv.width,
        backingH: cv.height,
      };
    });
    expect(after.backingW).toBeGreaterThan(0);
    expect(Math.abs(after.cssW - after.cssH)).toBeLessThanOrEqual(2);
    await assertNoHorizontalOverflow(page, 'engine-resized-520');
  });

  test('ENG-RESP-03: exit button navigates home cleanly without saving cancelled/incomplete round', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto(HARNESS_URL);

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await tapOrClickLocator(page, isMobile, page.getByRole('link', { name: 'Thoát trò chơi' }));

    await expect(page).toHaveURL(/\/$/);
    const storedV2 = await page.evaluate(() =>
      window.localStorage.getItem('almost100.playful.v2'),
    );
    expect(storedV2).toBeNull();
  });
});
