import { expect, test } from '@playwright/test';
import { isMobileProject, tapOrClickLocator } from '../helpers/gameplay';
import {
  GAME_ROUTE,
  openPerfectSecondWithClock,
  openPerfectSecondWithSubMsClock,
  playSubMsTimedRound,
  playTimedRound,
  saveP303Screenshot,
} from './helpers';

async function advancePastBurstWindow(page: import('@playwright/test').Page): Promise<void> {
  const hasSubMsClock = await page.evaluate(() => {
    const testClock = (window as unknown as { __psTestClock?: { advance(ms: number): void } }).__psTestClock;
    if (testClock) {
      testClock.advance(350);
      return true;
    }
    return false;
  });
  if (!hasSubMsClock) {
    await page.clock.fastForward(350);
  }
}

test.describe('Perfect Second History, Records, Storage & Copy E2E', () => {
  test('PS-E2E-15: tie-break improvement at 99,99% shows Kỷ lục mới! and millisecond gain', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectSecondWithSubMsClock(page);

    await playSubMsTimedRound(page, testInfo, 10_000.8);
    await expect(page.getByTestId('result-score')).toHaveText('99,99%');
    await expect(page.getByTestId('record-status')).toHaveText('Kỷ lục đầu tiên');

    await advancePastBurstWindow(page);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Chơi lại' }));
    await playSubMsTimedRound(page, testInfo, 10_000.2);

    await expect(page.getByTestId('result-score')).toHaveText('99,99%');
    await expect(page.getByTestId('record-status')).toHaveText('Kỷ lục mới!');
    await expect(page.getByTestId('record-improvement')).toHaveText(
      'Bạn vừa chính xác hơn 0,6 ms.',
    );

    await saveP303Screenshot(page, testInfo, 'timer-new-record');
  });

  test('PS-E2E-16: persists 3 recent attempts and personal best across reload without touching V1', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);

    await page.addInitScript(() => {
      if (!window.localStorage.getItem('almost100.playful.v1')) {
        window.localStorage.setItem(
          'almost100.playful.v1',
          JSON.stringify([{ g: 2, n: 88.88 }]),
        );
      }
    });

    await openPerfectSecondWithClock(page);

    // Play 4 rounds so only newest 3 appear (10050 -> 9980 -> 10020 -> 9990)
    await playTimedRound(page, testInfo, 10_050);
    await advancePastBurstWindow(page);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Chơi lại' }));
    await playTimedRound(page, testInfo, 9_980);
    await advancePastBurstWindow(page);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Chơi lại' }));
    await playTimedRound(page, testInfo, 10_020);
    await advancePastBurstWindow(page);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Chơi lại' }));
    await playTimedRound(page, testInfo, 9_990);

    const items = page.getByTestId('recent-attempt-item');
    await expect(items).toHaveCount(3);
    await expect(items.nth(0)).toContainText('9,990 s');
    await expect(items.nth(1)).toContainText('10,020 s');
    await expect(items.nth(2)).toContainText('9,980 s');
    await expect(page.getByTestId('personal-best-value')).toHaveText('99,90%');
    // Mixed early/late should not show trend
    await expect(page.getByTestId('attempt-trend')).toHaveCount(0);

    await saveP303Screenshot(page, testInfo, 'timer-three-attempts');

    // Reload page and confirm personal best & 3 recent attempts persist in V2
    await page.reload();
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');
    await expect(page.getByTestId('personal-best-value')).toHaveText('99,90%');
    await expect(page.getByTestId('recent-attempt-item')).toHaveCount(3);

    // Verify V1 remained untouched and V2 holds results
    const storageCheck = await page.evaluate(() => ({
      v1: window.localStorage.getItem('almost100.playful.v1'),
      v2: window.localStorage.getItem('almost100.playful.v2'),
    }));
    expect(storageCheck.v1).toBe(JSON.stringify([{ g: 2, n: 88.88 }]));
    expect(storageCheck.v2).not.toBeNull();
    expect(JSON.parse(storageCheck.v2!).schemaVersion).toBe(2);
  });

  test('PS-E2E-17: detects all-early trend and all-late trend across 3 recent attempts', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectSecondWithClock(page);

    // 3 early rounds
    for (const elapsed of [9_850, 9_920, 9_963]) {
      await playTimedRound(page, testInfo, elapsed);
      if (elapsed !== 9_963) {
        await advancePastBurstWindow(page);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Chơi lại' }));
      }
    }

    await expect(page.getByTestId('attempt-trend')).toHaveAttribute(
      'data-trend-kind',
      'all-early',
    );
    await expect(page.getByTestId('attempt-trend')).toHaveText(
      'Bạn đã dừng sớm cả 3 lượt gần nhất. Thử chờ thêm một chút nhé!',
    );
    await saveP303Screenshot(page, testInfo, 'timer-early-trend');

    // 3 late rounds
    for (const elapsed of [10_120, 10_080, 10_037]) {
      await advancePastBurstWindow(page);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Chơi lại' }));
      await playTimedRound(page, testInfo, elapsed);
    }

    await expect(page.getByTestId('attempt-trend')).toHaveAttribute(
      'data-trend-kind',
      'all-late',
    );
    await expect(page.getByTestId('attempt-trend')).toHaveText(
      'Bạn đã dừng muộn cả 3 lượt gần nhất. Thử dừng sớm hơn một chút nhé!',
    );
    await saveP303Screenshot(page, testInfo, 'timer-late-trend');
  });

  test('PS-E2E-18: falls back to memory cleanly when localStorage writes fail and shows StorageNotice', async ({
    page,
  }, testInfo) => {
    await page.addInitScript(() => {
      Storage.prototype.setItem = function () {
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      };
    });

    await openPerfectSecondWithClock(page);
    await playTimedRound(page, testInfo, 10_037);

    await expect(page.getByTestId('result-score')).toHaveText('99,63%');
    await expect(page.getByTestId('storage-notice')).toBeVisible();
    await expect(page.getByTestId('storage-notice')).toHaveText(
      'Kết quả đang được lưu tạm trong phiên này.',
    );

    await saveP303Screenshot(page, testInfo, 'timer-storage-fallback');
  });

  test('PS-E2E-19: copy challenge writes Vietnamese share text without localhost and handles clipboard fallback', async ({
    page,
    browser,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);

    // 1) Clipboard success verification
    await page.addInitScript(() => {
      let savedText = '';
      Object.defineProperty(window, '__copiedShareText', {
        get: () => savedText,
        configurable: true,
      });
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: (text: string) => {
            savedText = text;
            return Promise.resolve();
          },
        },
      });
    });

    await openPerfectSecondWithClock(page);
    await playTimedRound(page, testInfo, 10_037);

    const copyBtn = page.getByRole('button', { name: 'Thách bạn' });
    await tapOrClickLocator(page, isMobile, copyBtn);
    await expect(page.getByRole('button', { name: 'Đã sao chép' })).toBeVisible();

    const copiedText = await page.evaluate(
      () => (window as unknown as { __copiedShareText: string }).__copiedShareText,
    );
    expect(copiedText).toBe(
      [
        'Tôi vừa đạt 99,63% trong thử thách Đếm 10 giây!',
        'Tôi chỉ muộn 37 ms.',
        'Bạn có thể làm tốt hơn không?',
        'Almost100',
      ].join('\n'),
    );
    expect(copiedText).not.toContain('127.0.0.1');
    expect(copiedText).not.toContain('localhost');

    await saveP303Screenshot(page, testInfo, 'timer-copy-success');

    // 2) Clipboard rejection fallback verification in isolated context
    const ctx2 = await browser.newContext(
      isMobile
        ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
        : { viewport: { width: 1366, height: 768 } },
    );
    const page2 = await ctx2.newPage();
    await page2.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: () => Promise.reject(new Error('Clipboard unavailable')),
        },
      });
    });

    await openPerfectSecondWithClock(page2);
    await playTimedRound(page2, testInfo, 9_963);

    const copyBtn2 = page2.getByRole('button', { name: 'Thách bạn' });
    await tapOrClickLocator(page2, isMobile, copyBtn2);
    await expect(page2.getByTestId('clipboard-fallback')).toBeVisible();
    await expect(copyBtn2).toHaveText('Thách bạn');
    await ctx2.close();
  });

  test('PS-E2E-20: production build does not expose dev test harness route', async ({
    page,
  }) => {
    await page.goto(GAME_ROUTE);
    await expect(page.getByTestId('harness-controls')).toHaveCount(0);
  });
});
