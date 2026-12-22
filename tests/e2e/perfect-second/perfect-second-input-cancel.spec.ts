import { expect, test } from '@playwright/test';
import {
  isMobileProject,
  simulateVisibilityHidden,
  tapOrClickLocator,
} from '../helpers/gameplay';
import {
  GAME_ROUTE,
  openPerfectSecondWithClock,
  saveP303Screenshot,
} from './helpers';

test.describe('Perfect Second Input & Cancellation E2E', () => {
  test('PS-E2E-08: user cancellation shows CancelledPanel without saving result', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectSecondWithClock(page);

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Hủy lượt' }));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'CANCELLED');
    await expect(page.getByTestId('cancelled-heading')).toHaveText('Lượt chơi đã hủy');
    await expect(page.getByTestId('cancelled-detail')).toContainText('Bạn đã hủy lượt chơi này.');
    await expect(page.getByTestId('cancelled-detail')).toContainText(
      'Kết quả lượt này không được ghi nhận.',
    );
    await expect(page.getByRole('button', { name: 'Sao chép kết quả' })).toHaveCount(0);

    await saveP303Screenshot(page, testInfo, 'timer-cancelled');

    const v2 = await page.evaluate(() =>
      window.localStorage.getItem('almost100.playful.v2'),
    );
    expect(v2).toBeNull();
  });

  test('PS-E2E-09: visibilitychange cancels PLAYING, leaves READY alone, and preserves COMPLETED', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectSecondWithClock(page);

    // READY stays READY on visibility hidden
    await simulateVisibilityHidden(page);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');

    // PLAYING cancels with TAB_HIDDEN
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await page.clock.fastForward(4_000);
    await simulateVisibilityHidden(page);

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'CANCELLED');
    await expect(page.getByTestId('cancelled-detail')).toContainText(
      'Lượt chơi đã bị hủy vì bạn chuyển sang tab khác.',
    );

    // Retry and complete, then simulate visibility hidden — COMPLETED stays intact
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thử lại' }));
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await page.clock.fastForward(10_000);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Dừng' }));
    await expect(page.getByTestId('result-score')).toHaveText('100,00%');

    await simulateVisibilityHidden(page);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('result-score')).toHaveText('100,00%');
  });

  test('PS-E2E-10: window blur cancels PLAYING, preserves READY and COMPLETED, and never double-cancels', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectSecondWithClock(page);

    // READY ignores window blur
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');

    // PLAYING cancels on window blur + simultaneous visibilitychange without double-cancel
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await page.clock.fastForward(3_000);
    await page.evaluate(() => {
      window.dispatchEvent(new Event('blur'));
      const prevHidden = Object.getOwnPropertyDescriptor(document, 'hidden');
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      try {
        document.dispatchEvent(new Event('visibilitychange'));
      } finally {
        if (prevHidden) {
          Object.defineProperty(document, 'hidden', prevHidden);
        } else {
          delete (document as unknown as Record<string, unknown>).hidden;
        }
      }
    });

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'CANCELLED');
    await expect(page.getByTestId('cancelled-detail')).toContainText(
      'Lượt chơi đã bị hủy vì cửa sổ mất tiêu điểm.',
    );

    // COMPLETED ignores window blur
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thử lại' }));
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await page.clock.fastForward(10_037);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Dừng' }));
    await expect(page.getByTestId('result-score')).toHaveText('99,63%');

    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
  });

  test('PS-E2E-11: switching input type during PLAYING cancels with INPUT_CHANGED', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectSecondWithClock(page);

    // Start via mouse or touch, then stop via keyboard Space
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');
    await page.clock.fastForward(2_500);
    await page.keyboard.press('Space');

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'CANCELLED');
    await expect(page.getByTestId('cancelled-detail')).toContainText(
      'Lượt chơi đã bị hủy vì bạn đổi phương thức nhập giữa lượt.',
    );

    // Retry: start via keyboard Space, then stop via pointer (mouse/touch)
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thử lại' }));
    await page.keyboard.press('Space');
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');
    await page.clock.fastForward(2_500);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Dừng' }));

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'CANCELLED');
    await expect(page.getByTestId('cancelled-detail')).toContainText(
      'Lượt chơi đã bị hủy vì bạn đổi phương thức nhập giữa lượt.',
    );
  });

  test('PS-E2E-12: keyboard Space completes round, prevents scroll, and blocks key repeat', async ({
    page,
  }) => {
    await openPerfectSecondWithClock(page);

    const scrollBefore = await page.evaluate(() => window.scrollY);
    await page.keyboard.down('Space');
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');

    // Simulate held Space key repeat event — must NOT stop or scroll
    await page.evaluate(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: ' ',
          code: 'Space',
          repeat: true,
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');
    await page.keyboard.up('Space');
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');

    await page.clock.fastForward(10_037);
    await page.keyboard.press('Space');

    const scrollAfter = await page.evaluate(() => window.scrollY);
    expect(scrollAfter).toBe(scrollBefore);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('result-score')).toHaveText('99,63%');
  });

  test('PS-E2E-13: keyboard Enter plays round and focused Retry/Home buttons never auto-start gameplay', async ({
    page,
  }) => {
    await openPerfectSecondWithClock(page);

    // Focus Start button and press Enter
    const startBtn = page.getByRole('button', { name: 'Bắt đầu' });
    await startBtn.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');

    await page.clock.fastForward(10_000);
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('result-score')).toHaveText('100,00%');

    // Focus Retry button and press Enter -> must stay READY, NOT auto-start PLAYING!
    const retryBtn = page.getByRole('button', { name: 'Chơi lại' });
    await retryBtn.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');

    // Focus Cancel button and press Space -> cancels READY, does NOT start PLAYING!
    const cancelBtn = page.getByRole('button', { name: 'Hủy lượt' });
    await cancelBtn.focus();
    await page.keyboard.press('Space');
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'CANCELLED');
  });

  test('PS-E2E-14: secondary multitouch is ignored and pointercancel interrupts PLAYING', async ({
    page,
  }) => {
    await page.goto(GAME_ROUTE);
    await page.getByRole('button', { name: 'Bắt đầu' }).click();
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');

    const stopBtn = page.getByTestId('active-action-btn');

    // Secondary pointerdown (isPrimary: false) must be ignored
    await stopBtn.dispatchEvent('pointerdown', {
      bubbles: true,
      isPrimary: false,
      pointerId: 2,
      pointerType: 'touch',
    });
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');

    // Primary pointercancel on surface interrupts round safely
    await page.getByTestId('timer-surface').dispatchEvent('pointercancel', {
      bubbles: true,
      isPrimary: true,
      pointerId: 1,
      pointerType: 'touch',
    });
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'CANCELLED');
    await expect(page.getByTestId('cancelled-detail')).toContainText(
      'Thao tác của bạn đã bị gián đoạn.',
    );
  });
});
