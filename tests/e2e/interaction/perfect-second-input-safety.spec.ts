import { expect, test } from '@playwright/test';
import {
  simulateVisibilityHidden,
  tapOrClickLocator,
  waitForCanvasReady,
} from '../helpers/interaction';
import { ROUTES } from '../helpers/routes';
import { isMobileProject } from '../helpers/screenshots';
import { V2_STORAGE_KEY } from '../helpers/storage';
import { openPerfectSecondWithClock } from '../perfect-second/helpers';
import {
  assertPrimaryActionPresentation,
  saveP4021Screenshot,
} from './helpers';

test.describe('P4-02.1 Perfect Second Rapid Double-Input Protection', () => {
  test('INT-05: mouse double-click does not immediately finish and preserves original start time', async ({
    page,
  }, testInfo) => {
    await openPerfectSecondWithClock(page);

    const actionBtn = page.getByTestId('active-action-btn');
    const box = await actionBtn.boundingBox();
    expect(box).not.toBeNull();
    const cx = box!.x + box!.width / 2;
    const cy = box!.y + box!.height / 2;

    // Genuine mouse dblclick within 0-30ms (< 150ms)
    await page.mouse.dblclick(cx, cy, { delay: 20 });

    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'PLAYING',
    );
    await expect(page.getByTestId('active-action-btn')).toHaveText('Dừng');
    await assertPrimaryActionPresentation(
      page.getByTestId('active-action-btn'),
      'Stop button remains primary and available',
    );
    await saveP4021Screenshot(page, testInfo, 'timer-after-double-input');

    // Boundary check at 149ms must still stay PLAYING
    await page.clock.fastForward(149);
    await page.mouse.click(cx, cy);
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'PLAYING',
    );

    // Stopping at 10,000ms total must still award 100,00% from original start time
    await page.clock.fastForward(9_851);
    await page.mouse.click(cx, cy);
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'COMPLETED',
    );
    await expect(page.getByTestId('result-score')).toHaveText('100,00%');
    await expect(page.getByTestId('measured-elapsed')).toHaveText('10,000 s');
  });

  test('INT-06: rapid touch double-tap does not immediately finish', async ({
    page,
    browser,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    const targetContext = isMobile
      ? page.context()
      : await browser.newContext({
          viewport: { width: 390, height: 844 },
          isMobile: true,
          hasTouch: true,
        });
    const touchPage = isMobile ? page : await targetContext.newPage();

    try {
      await openPerfectSecondWithClock(touchPage);
      const actionBtn = touchPage.getByTestId('active-action-btn');
      const box = await actionBtn.boundingBox();
      expect(box).not.toBeNull();
      const cx = box!.x + box!.width / 2;
      const cy = box!.y + box!.height / 2;

      // First touch tap starts round
      await touchPage.touchscreen.tap(cx, cy);
      await expect(touchPage.getByTestId('game-shell')).toHaveAttribute(
        'data-game-state',
        'PLAYING',
      );

      // Rapid second touch tap at 40ms and 149ms must be ignored
      await touchPage.clock.fastForward(40);
      await touchPage.touchscreen.tap(cx, cy);
      await expect(touchPage.getByTestId('game-shell')).toHaveAttribute(
        'data-game-state',
        'PLAYING',
      );

      await touchPage.clock.fastForward(109);
      await touchPage.touchscreen.tap(cx, cy);
      await expect(touchPage.getByTestId('game-shell')).toHaveAttribute(
        'data-game-state',
        'PLAYING',
      );

      // Legitimate stop at 10,037ms total completes cleanly with touch input
      await touchPage.clock.fastForward(9_888);
      await touchPage.touchscreen.tap(cx, cy);
      await expect(touchPage.getByTestId('game-shell')).toHaveAttribute(
        'data-game-state',
        'COMPLETED',
      );
      await expect(touchPage.getByTestId('result-score')).toHaveText('99,63%');
    } finally {
      if (!isMobile) {
        await targetContext.close();
      }
    }
  });

  test('INT-07: rapid keyboard Space and Enter activation does not immediately finish', async ({
    page,
  }) => {
    await openPerfectSecondWithClock(page);

    // Space double-press within < 150ms
    await page.keyboard.press('Space');
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'PLAYING',
    );
    await page.clock.fastForward(35);
    await page.keyboard.press('Space');
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'PLAYING',
    );
    await page.clock.fastForward(114);
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'PLAYING',
    );

    // Stop at 150ms boundary succeeds (149ms ignored above, +1ms = 150ms)
    await page.clock.fastForward(1);
    await page.keyboard.press('Space');
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'COMPLETED',
    );
    await expect(page.getByTestId('measured-elapsed')).toHaveText('0,150 s');

    // Retry using Enter on focused button, then rapid Enter double-press at 0ms & 60ms
    const retryBtn = page.getByRole('button', { name: 'Chơi lại' });
    await retryBtn.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'READY',
    );

    const startBtn = page.getByTestId('active-action-btn');
    await startBtn.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'PLAYING',
    );
    await page.clock.fastForward(60);
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'PLAYING',
    );

    await page.clock.fastForward(9_940);
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('result-score')).toHaveText('100,00%');
  });

  test('INT-08: mixed rapid input does not create duplicate or accidental results', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectSecondWithClock(page);

    // Case 1: Start via pointer, double-tap/click during protected interval, then switch to Space -> INPUT_CHANGED cancel, 0 saved results
    const actionBtn = page.getByTestId('active-action-btn');
    await tapOrClickLocator(page, isMobile, actionBtn);
    await page.clock.fastForward(45);
    await tapOrClickLocator(page, isMobile, actionBtn);
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'PLAYING',
    );

    await page.clock.fastForward(25);
    await page.keyboard.press('Space');
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'CANCELLED',
    );
    await expect(page.getByTestId('cancelled-detail')).toContainText(
      'đổi phương thức nhập',
    );

    const storedAfterCancel = await page.evaluate((key) =>
      window.localStorage.getItem(key),
      V2_STORAGE_KEY,
    );
    expect(storedAfterCancel).toBeNull();

    // Case 2: Retry, complete cleanly at 10,037ms, then fire mixed rapid stop inputs -> strictly 1 stored result
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByRole('button', { name: 'Thử lại' }),
    );
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await page.clock.fastForward(10_037);

    // Stop via pointer, immediately followed by keyboard Space and Enter
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await page.keyboard.press('Space');
    await page.keyboard.press('Enter');

    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'COMPLETED',
    );
    const stored = await page.evaluate((key) =>
      JSON.parse(window.localStorage.getItem(key) ?? 'null'),
      V2_STORAGE_KEY,
    );
    expect(stored?.groups).toHaveLength(1);
    expect(stored?.groups[0].history).toHaveLength(1);
    expect(stored?.groups[0].history[0].rawError).toBe(37);

    // Case 3: Start via keyboard Space, ignore rapid Space+Enter < 150ms, then rapid Space+Enter at 10,000ms
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByRole('button', { name: 'Chơi lại' }),
    );
    await page.keyboard.press('Space');
    await page.clock.fastForward(50);
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'PLAYING',
    );
    await page.clock.fastForward(9_950);
    await page.keyboard.press('Space');
    await page.keyboard.press('Enter');

    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'COMPLETED',
    );
    const storedAfterTwo = await page.evaluate((key) =>
      JSON.parse(window.localStorage.getItem(key) ?? 'null'),
      V2_STORAGE_KEY,
    );
    expect(storedAfterTwo?.groups).toHaveLength(2);
    for (const groupEntry of storedAfterTwo.groups) {
      expect(groupEntry.history).toHaveLength(1);
    }
  });

  test('INT-09: normal gameplay still reaches exact 100% using Playwright Clock', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectSecondWithClock(page);

    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await page.clock.fastForward(10_000);
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));

    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'COMPLETED',
    );
    await expect(page.getByTestId('result-score')).toHaveText('100,00%');
    await expect(page.getByTestId('perfect-celebration')).toBeVisible();
    await saveP4021Screenshot(page, testInfo, 'timer-valid-result');
  });

  test('INT-10 & INT-11: ignored input does not update recent history or personal best', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectSecondWithClock(page);

    // Seed one valid baseline round (99,00%)
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await page.clock.fastForward(10_100);
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await expect(page.getByTestId('personal-best-value')).toHaveText('99,00%');

    // Advance paused monotonic clock past the 300ms double-tap burst window
    // before performing a deliberate Retry tap at the same coordinates.
    await page.clock.fastForward(350);
    // Retry and fire rapid accidental stop attempts inside < 150ms
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByRole('button', { name: 'Chơi lại' }),
    );
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    for (const stepMs of [10, 40, 80]) {
      await page.clock.fastForward(stepMs);
      await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
      await expect(page.getByTestId('game-shell')).toHaveAttribute(
        'data-game-state',
        'PLAYING',
      );
    }

    // Verify storage still has strictly the single baseline round
    const storedBeforeFinish = await page.evaluate((key) =>
      JSON.parse(window.localStorage.getItem(key) ?? 'null'),
      V2_STORAGE_KEY,
    );
    expect(storedBeforeFinish?.groups[0].history).toHaveLength(1);
    expect(storedBeforeFinish?.groups[0].best.rawError).toBe(100);
    await expect(page.getByTestId('personal-best-value')).toHaveText('99,00%');

    // Finish at 9,963ms total (99,63%) -> becomes new best & history length 2
    await page.clock.fastForward(9_833);
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await expect(page.getByTestId('result-score')).toHaveText('99,63%');
    await expect(page.getByTestId('personal-best-value')).toHaveText('99,63%');
    await expect(page.getByTestId('recent-attempt-item')).toHaveCount(2);
  });

  test('INT-12 & INT-13: cancel during protection and retry after ignored input remain functional', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectSecondWithClock(page);

    // Start, fire ignored double-input at 40ms, then cancel at 70ms
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await page.clock.fastForward(40);
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'PLAYING',
    );

    await page.clock.fastForward(30);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Hủy lượt' }));
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'CANCELLED',
    );
    await saveP4021Screenshot(page, testInfo, 'timer-cancelled');

    const v2AfterCancel = await page.evaluate((key) =>
      window.localStorage.getItem(key),
      V2_STORAGE_KEY,
    );
    expect(v2AfterCancel).toBeNull();

    // Retry creates independent READY state and fresh protection window
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByRole('button', { name: 'Thử lại' }),
    );
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'READY',
    );
    await saveP4021Screenshot(page, testInfo, 'timer-retry');

    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await page.clock.fastForward(50);
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'PLAYING',
    );

    await page.clock.fastForward(9_950);
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await expect(page.getByTestId('result-score')).toHaveText('100,00%');
  });

  test('INT-14: visibility hidden cancels round cleanly even during protected 150ms interval', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectSecondWithClock(page);

    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await page.clock.fastForward(25);
    await simulateVisibilityHidden(page);

    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'CANCELLED',
    );
    await expect(page.getByTestId('cancelled-detail')).toContainText(
      'chuyển sang tab khác',
    );
    const v2 = await page.evaluate((key) => window.localStorage.getItem(key), V2_STORAGE_KEY);
    expect(v2).toBeNull();
  });

  test('INT-15: rapid stop inputs at completion persist strictly one completed result', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectSecondWithClock(page);

    // 1) Pointer stop followed immediately by trailing Space/Enter & click checks
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await page.clock.fastForward(10_037);

    await page.evaluate((pointerType: string) => {
      const btn = document.querySelector(
        '[data-testid="active-action-btn"]',
      ) as HTMLButtonElement | null;
      if (!btn) {
        throw new Error('Missing active-action-btn');
      }
      btn.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          isPrimary: true,
          pointerId: 1,
          pointerType,
          button: 0,
        }),
      );
      btn.dispatchEvent(
        new MouseEvent('click', {
          bubbles: true,
          cancelable: true,
          button: 0,
        }),
      );
    }, isMobile ? 'touch' : 'mouse');
    await page.keyboard.press('Space');
    await page.keyboard.press('Enter');

    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'COMPLETED',
    );

    const stored = await page.evaluate((key) =>
      JSON.parse(window.localStorage.getItem(key) ?? 'null'),
      V2_STORAGE_KEY,
    );
    expect(stored?.groups).toHaveLength(1);
    expect(stored?.groups[0].history).toHaveLength(1);
    expect(stored?.groups[0].history[0].rawError).toBe(37);
  });

  test('INT-18: zero console errors or page errors across interaction flows in all 3 games', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    // G01
    await page.goto(ROUTES.PERFECT_CIRCLE);
    await waitForCanvasReady(page);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Hủy lượt' }));
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thử lại' }));

    // G02
    await page.goto(ROUTES.FIND_CENTER);
    await waitForCanvasReady(page, { requirePaintedPixels: true });
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Hủy lượt' }));
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thử lại' }));

    // G03
    await openPerfectSecondWithClock(page);
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await page.clock.fastForward(40);
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await page.clock.fastForward(9_960);
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await expect(page.getByTestId('result-score')).toHaveText('100,00%');

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
