import { expect, test } from '@playwright/test';
import {
  assertNoHorizontalOverflow,
  assertTouchTargetSize,
  getRequiredBox,
} from '../helpers/responsive';
import { isMobileProject } from '../helpers/screenshots';
import { tapOrClickLocator, waitForCanvasReady } from '../helpers/interaction';
import { ROUTES } from '../helpers/routes';
import {
  buildLogicalCirclePoints,
  drawLogicalStroke,
  openPerfectCircle,
  startPartialLogicalStroke,
} from '../perfect-circle/helpers';
import {
  installDeterministicSeedSequence,
  openFindCenter,
  submitKeyboardSelection,
} from '../find-center/helpers';
import { openPerfectSecondWithClock, playTimedRound } from '../perfect-second/helpers';
import {
  RESPONSIVE_VIEWPORTS_P4021,
  assertPrimaryActionPresentation,
  assertSecondaryCancelPresentation,
  assertVisibleFocusIndicator,
  saveP4021Screenshot,
  saveP4021ViewportScreenshot,
  tabToLocator,
} from './helpers';

test.describe('P4-02.1 Cancel Hierarchy, Focus & Responsive Layout', () => {
  test('INT-01: G01 Cancel is visually secondary in READY and PLAYING while instructions stay clear', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectCircle(page);

    const cancelBtn = page.getByRole('button', { name: 'Hủy lượt' });
    await assertSecondaryCancelPresentation(cancelBtn, 'G01 READY Cancel');
    await expect(page.getByTestId('active-action-btn')).toHaveCount(0);
    await expect(page.getByTestId('active-prompt')).toBeVisible();
    await expect(page.getByText('Bạn có thể vẽ một vòng tròn hoàn hảo?')).toBeVisible();
    await saveP4021Screenshot(page, testInfo, 'circle-ready');

    // Verify PLAYING state while drawing keeps Cancel visually secondary
    const partial = await startPartialLogicalStroke(
      page,
      isMobile,
      buildLogicalCirclePoints({ radius: 240, steps: 24, sweepDeg: 140 }),
    );
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'PLAYING',
    );
    await assertSecondaryCancelPresentation(cancelBtn, 'G01 PLAYING Cancel');
    await saveP4021Screenshot(page, testInfo, 'circle-playing');
    await partial.cancel();

    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'CANCELLED',
    );
    await assertPrimaryActionPresentation(
      page.getByRole('button', { name: 'Thử lại' }),
      'G01 CANCELLED Retry',
    );
    await saveP4021Screenshot(page, testInfo, 'circle-cancelled');

    // Retry and complete a valid stroke -> Chơi lại is primary
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByRole('button', { name: 'Thử lại' }),
    );
    await drawLogicalStroke(
      page,
      isMobile,
      buildLogicalCirclePoints({ radius: 240, steps: 90 }),
    );
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'COMPLETED',
    );
    await assertPrimaryActionPresentation(
      page.getByRole('button', { name: 'Chơi lại' }),
      'G01 COMPLETED Retry',
    );
  });

  test('INT-02: G02 Cancel is visually secondary in PLAYING while instructions and primary retry stay intact', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    const [challenge] = await installDeterministicSeedSequence(page, [[4281, 4282]]);
    await openFindCenter(page);

    const cancelBtn = page.getByRole('button', { name: 'Hủy lượt' });
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'PLAYING',
    );
    await expect(page.getByTestId('active-action-btn')).toHaveCount(0);
    await assertSecondaryCancelPresentation(cancelBtn, 'G02 PLAYING Cancel');
    await expect(page.getByTestId('active-prompt')).toBeVisible();
    await expect(page.getByText('Bạn có thể tìm chính xác tâm hình tròn?')).toBeVisible();
    await saveP4021Screenshot(page, testInfo, 'center-playing');

    // Cancellation works cleanly and Thử lại is primary
    await tapOrClickLocator(page, isMobile, cancelBtn);
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'CANCELLED',
    );
    await assertPrimaryActionPresentation(
      page.getByRole('button', { name: 'Thử lại' }),
      'G02 CANCELLED Retry',
    );
    await saveP4021Screenshot(page, testInfo, 'center-cancelled');

    // Retry and complete -> Chơi lại is primary
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByRole('button', { name: 'Thử lại' }),
    );
    await submitKeyboardSelection(page, challenge.centerX + 2, challenge.centerY - 1);
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'COMPLETED',
    );
    await assertPrimaryActionPresentation(
      page.getByRole('button', { name: 'Chơi lại' }),
      'G02 COMPLETED Retry',
    );
  });

  test('INT-03 & INT-04: G03 Start and Stop remain primary actions while Cancel remains secondary', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectSecondWithClock(page);

    const startBtn = page.getByTestId('active-action-btn');
    const cancelBtn = page.getByRole('button', { name: 'Hủy lượt' });

    await expect(startBtn).toHaveText('Bắt đầu');
    await assertPrimaryActionPresentation(startBtn, 'G03 READY Bắt đầu');
    await assertSecondaryCancelPresentation(cancelBtn, 'G03 READY Cancel', startBtn);
    await saveP4021Screenshot(page, testInfo, 'timer-ready');

    await tapOrClickLocator(page, isMobile, startBtn);
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'PLAYING',
    );
    const stopBtn = page.getByTestId('active-action-btn');
    await expect(stopBtn).toHaveText('Dừng');
    await assertPrimaryActionPresentation(stopBtn, 'G03 PLAYING Dừng');
    await assertSecondaryCancelPresentation(cancelBtn, 'G03 PLAYING Cancel', stopBtn);
    await saveP4021Screenshot(page, testInfo, 'timer-playing');

    await page.clock.fastForward(10_000);
    await tapOrClickLocator(page, isMobile, stopBtn);
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'COMPLETED',
    );
    await assertPrimaryActionPresentation(
      page.getByRole('button', { name: 'Chơi lại' }),
      'G03 COMPLETED Chơi lại',
    );
  });

  test('INT-16: all relevant controls across G01, G02, and G03 maintain accessible keyboard focus', async ({
    page,
  }) => {
    // G01 controls: Exit, Cancel -> Thử lại
    await openPerfectCircle(page);
    await tabToLocator(page, page.getByRole('link', { name: 'Thoát trò chơi' }), 'G01 Exit');
    await assertVisibleFocusIndicator(
      page.getByRole('link', { name: 'Thoát trò chơi' }),
      'G01 Exit',
    );
    await tabToLocator(page, page.getByRole('button', { name: 'Hủy lượt' }), 'G01 Cancel');
    await assertVisibleFocusIndicator(
      page.getByRole('button', { name: 'Hủy lượt' }),
      'G01 Cancel',
    );
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'CANCELLED',
    );
    await tabToLocator(page, page.getByRole('button', { name: 'Thử lại' }), 'G01 Retry');
    await assertVisibleFocusIndicator(
      page.getByRole('button', { name: 'Thử lại' }),
      'G01 Retry',
    );

    // G02 controls: Canvas + Cancel -> Completed Chơi lại & Thách bạn
    const [challenge] = await installDeterministicSeedSequence(page, [[512, 513]]);
    await openFindCenter(page);
    await tabToLocator(page, page.getByTestId('game-canvas'), 'G02 Canvas');
    await assertVisibleFocusIndicator(page.getByTestId('game-canvas'), 'G02 Canvas');
    await tabToLocator(page, page.getByRole('button', { name: 'Hủy lượt' }), 'G02 Cancel');
    await assertVisibleFocusIndicator(
      page.getByRole('button', { name: 'Hủy lượt' }),
      'G02 Cancel',
    );
    await submitKeyboardSelection(page, challenge.centerX, challenge.centerY);
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'COMPLETED',
    );
    await tabToLocator(page, page.getByRole('button', { name: 'Chơi lại' }), 'G02 Retry');
    await assertVisibleFocusIndicator(
      page.getByRole('button', { name: 'Chơi lại' }),
      'G02 Retry',
    );
    await tabToLocator(page, page.getByRole('button', { name: 'Thách bạn' }), 'G02 Share');
    await assertVisibleFocusIndicator(
      page.getByRole('button', { name: 'Thách bạn' }),
      'G02 Share',
    );

    // G03 controls: Start, Stop, Cancel -> Completed Chơi lại
    await openPerfectSecondWithClock(page);
    await tabToLocator(page, page.getByTestId('active-action-btn'), 'G03 Start');
    await assertVisibleFocusIndicator(page.getByTestId('active-action-btn'), 'G03 Start');
    await tabToLocator(page, page.getByRole('button', { name: 'Hủy lượt' }), 'G03 Cancel');
    await assertVisibleFocusIndicator(
      page.getByRole('button', { name: 'Hủy lượt' }),
      'G03 Cancel',
    );
    await page.getByTestId('active-action-btn').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'PLAYING',
    );
    await assertVisibleFocusIndicator(page.getByTestId('active-action-btn'), 'G03 Stop');
    await page.clock.fastForward(10_000);
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'COMPLETED',
    );
    await tabToLocator(page, page.getByRole('button', { name: 'Chơi lại' }), 'G03 Retry');
    await assertVisibleFocusIndicator(
      page.getByRole('button', { name: 'Chơi lại' }),
      'G03 Retry',
    );
  });

  test('INT-17: 320px and full responsive matrix have no horizontal overflow and keep touch targets & hierarchy', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);

    for (const vp of RESPONSIVE_VIEWPORTS_P4021) {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      // G01 READY
      await page.goto(ROUTES.PERFECT_CIRCLE);
      await waitForCanvasReady(page);
      await assertNoHorizontalOverflow(page, `INT-17 G01 ${vp.name}`);
      const g01Cancel = page.getByRole('button', { name: 'Hủy lượt' });
      await assertSecondaryCancelPresentation(g01Cancel, `G01 ${vp.name} Cancel`);
      await expect(page.getByTestId('active-prompt')).toBeVisible();
      const g01CanvasBox = await getRequiredBox(
        page.getByTestId('game-canvas'),
        `G01 ${vp.name} canvas`,
      );
      expect(Math.abs(g01CanvasBox.width - g01CanvasBox.height)).toBeLessThanOrEqual(2);
      if (!isMobile && vp.width === 320) {
        await saveP4021ViewportScreenshot(page, 'vp-320x568-circle-ready');
      }

      // G02 PLAYING
      await page.goto(ROUTES.FIND_CENTER);
      await waitForCanvasReady(page, { requirePaintedPixels: true });
      await assertNoHorizontalOverflow(page, `INT-17 G02 ${vp.name}`);
      await assertSecondaryCancelPresentation(
        page.getByRole('button', { name: 'Hủy lượt' }),
        `G02 ${vp.name} Cancel`,
      );
      await expect(page.getByTestId('active-prompt')).toBeVisible();
      if (!isMobile && vp.width === 320) {
        await saveP4021ViewportScreenshot(page, 'vp-320x568-center-playing');
      }

      // G03 READY & PLAYING
      await page.goto(ROUTES.PERFECT_SECOND);
      await expect(page.getByTestId('active-action-btn')).toBeEnabled();
      await assertNoHorizontalOverflow(page, `INT-17 G03 READY ${vp.name}`);
      const g03Start = page.getByTestId('active-action-btn');
      const g03Cancel = page.getByRole('button', { name: 'Hủy lượt' });
      await assertPrimaryActionPresentation(g03Start, `G03 ${vp.name} Start`);
      await assertSecondaryCancelPresentation(
        g03Cancel,
        `G03 ${vp.name} Cancel`,
        g03Start,
      );
      if (!isMobile && vp.width === 320) {
        await saveP4021ViewportScreenshot(page, 'vp-320x568-timer-ready');
      }
    }

    // Also verify 320x568 COMPLETED & CANCELLED states have zero overflow & >= 44px Retry
    await page.setViewportSize({ width: 320, height: 568 });
    await openPerfectSecondWithClock(page);
    await playTimedRound(page, testInfo, 10_037);
    await assertNoHorizontalOverflow(page, 'INT-17 G03 320px COMPLETED');
    assertTouchTargetSize(
      await getRequiredBox(page.getByRole('button', { name: 'Chơi lại' }), '320px Retry'),
      '320px Retry',
    );
    if (!isMobile) {
      await saveP4021ViewportScreenshot(page, 'vp-320x568-timer-valid-result');
    }

    await tapOrClickLocator(
      page,
      isMobile,
      page.getByRole('button', { name: 'Chơi lại' }),
    );
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByRole('button', { name: 'Hủy lượt' }),
    );
    await assertNoHorizontalOverflow(page, 'INT-17 G03 320px CANCELLED');
  });
});
