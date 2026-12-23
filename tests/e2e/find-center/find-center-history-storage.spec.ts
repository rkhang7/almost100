import { expect, test } from '@playwright/test';
import { isMobileProject, tapOrClickLocator } from '../helpers/gameplay';
import {
  GAME_ROUTE,
  advanceDeterministicSeed,
  installDeterministicSeedSequence,
  logicalToCssPoint,
  openFindCenter,
  saveP304Screenshot,
  startPointerDrag,
  submitKeyboardSelection,
} from './helpers';

test.describe('Find the Center History, Records, Storage & Copy E2E', () => {
  test('FC-E2E-16: personal record comparison across radii uses normalized error and shows Kỷ lục mới!', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    const [c1, c2] = await installDeterministicSeedSequence(page, [
      [1, 1],
      [2, 999],
    ]);
    await openFindCenter(page);

    // Round 1: offset by 20 units
    await submitKeyboardSelection(page, c1.centerX + 20, c1.centerY);
    await expect(page.getByTestId('record-status')).toHaveText('Kỷ lục đầu tiên');

    // Round 2: offset by 5 units -> guaranteed improved across any radius pair
    await advanceDeterministicSeed(page);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Chơi lại' }));
    await submitKeyboardSelection(page, c2.centerX + 3, c2.centerY + 4);
    await expect(page.getByTestId('record-status')).toHaveText('Kỷ lục mới!');
    await expect(page.getByTestId('record-improvement')).toBeVisible();

    await saveP304Screenshot(page, testInfo, 'center-new-record');
  });

  test('FC-E2E-17: persists 3 recent attempts and personal best across reload, keeping V1 untouched and separating keyboard vs pointer', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    const challenges = await installDeterministicSeedSequence(page, [
      [10, 10],
      [20, 20],
      [30, 30],
      [40, 40],
      [50, 50],
    ]);

    await page.addInitScript(() => {
      if (!window.localStorage.getItem('almost100.playful.v1')) {
        window.localStorage.setItem(
          'almost100.playful.v1',
          JSON.stringify([{ g: 1, n: 87.65 }]),
        );
      }
    });

    await openFindCenter(page);

    // Play 4 pointer rounds (20 -> 12 -> 5 -> 2 units)
    const offsets = [20, 12, 5, 2];
    for (let i = 0; i < offsets.length; i += 1) {
      const ch = challenges[i];
      const pt = await logicalToCssPoint(
        page.getByTestId('game-canvas'),
        ch.centerX + offsets[i],
        ch.centerY,
      );
      const drag = await startPointerDrag(page, isMobile, pt);
      await drag.releaseAt();
      await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
      if (i < offsets.length - 1) {
        await advanceDeterministicSeed(page);
        await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Chơi lại' }));
      }
    }

    const items = page.getByTestId('recent-attempt-item');
    await expect(items).toHaveCount(3);
    await expect(items.nth(0)).toContainText('2 đơn vị');
    await expect(items.nth(1)).toContainText('5 đơn vị');
    await expect(items.nth(2)).toContainText('12 đơn vị');

    await saveP304Screenshot(page, testInfo, 'center-three-attempts');

    // Keyboard round must keep its own separate personal best and history group
    await advanceDeterministicSeed(page);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Chơi lại' }));
    await submitKeyboardSelection(page, challenges[4].centerX + 30, challenges[4].centerY);
    await expect(page.getByTestId('record-status')).toHaveText('Kỷ lục đầu tiên');
    await expect(page.getByTestId('recent-attempt-item')).toHaveCount(1);

    // Reload and confirm persistence in V2 while V1 stays intact
    await page.reload();
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');
    await expect(page.getByTestId('personal-best-value')).not.toHaveText('—');
    await expect(page.getByTestId('recent-attempt-item')).toHaveCount(3);

    const storageCheck = await page.evaluate(() => ({
      v1: window.localStorage.getItem('almost100.playful.v1'),
      v2: window.localStorage.getItem('almost100.playful.v2'),
    }));
    expect(storageCheck.v1).toBe(JSON.stringify([{ g: 1, n: 87.65 }]));
    expect(storageCheck.v2).not.toBeNull();
    const doc = JSON.parse(storageCheck.v2!);
    expect(doc.schemaVersion).toBe(2);
    expect(doc.groups.length).toBe(2);
  });

  test('FC-E2E-18: QuotaExceededError falls back to memory cleanly and displays StorageNotice', async ({
    page,
  }, testInfo) => {
    const [challenge] = await installDeterministicSeedSequence(page, [[81, 82]]);
    await page.addInitScript(() => {
      Storage.prototype.setItem = function () {
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      };
    });

    await openFindCenter(page);
    await submitKeyboardSelection(page, challenge.centerX + 5, challenge.centerY);

    await expect(page.getByTestId('storage-notice')).toBeVisible();
    await expect(page.getByTestId('storage-notice')).toHaveText(
      'Kết quả đang được lưu tạm trong phiên này.',
    );

    await saveP304Screenshot(page, testInfo, 'center-storage-fallback');
  });

  test('FC-E2E-19: copy challenge writes truthful Vietnamese share text without localhost and handles clipboard fallback', async ({
    page,
    browser,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    const [challenge] = await installDeterministicSeedSequence(page, [[95, 96]]);

    await page.addInitScript(() => {
      let savedText = '';
      Object.defineProperty(window, '__fcCopiedText', {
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

    await openFindCenter(page);
    await submitKeyboardSelection(page, challenge.centerX + 1, challenge.centerY);

    const copyBtn = page.getByRole('button', { name: 'Thách bạn' });
    await tapOrClickLocator(page, isMobile, copyBtn);
    await expect(page.getByRole('button', { name: 'Đã sao chép' })).toBeVisible();

    const copiedText = await page.evaluate(
      () => (window as unknown as { __fcCopiedText: string }).__fcCopiedText,
    );
    expect(copiedText).toContain('trong thử thách Tìm tâm!');
    expect(copiedText).toContain('Chỉ lệch 1 đơn vị.');
    expect(copiedText).toContain('Almost100');
    expect(copiedText).not.toContain('localhost');
    expect(copiedText).not.toContain('127.0.0.1');

    await saveP304Screenshot(page, testInfo, 'center-copy-success');

    // Clipboard failure fallback in isolated context
    const ctx2 = await browser.newContext(
      isMobile
        ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
        : { viewport: { width: 1366, height: 768 } },
    );
    const page2 = await ctx2.newPage();
    await installDeterministicSeedSequence(page2, [[95, 96]]);
    await page2.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: () => Promise.reject(new Error('Denied')),
        },
      });
    });

    await openFindCenter(page2);
    await submitKeyboardSelection(page2, challenge.centerX + 3, challenge.centerY + 4);
    await tapOrClickLocator(page2, isMobile, page2.getByRole('button', { name: 'Thách bạn' }));
    await expect(page2.getByTestId('clipboard-fallback')).toBeVisible();
    await ctx2.close();
  });

  test('FC-E2E-20: production UI exposes no test harness controls or hidden answer coordinates', async ({
    page,
  }) => {
    await openFindCenter(page);
    await expect(page.getByTestId('harness-controls')).toHaveCount(0);
    const canvasAria = (await page.getByTestId('game-canvas').getAttribute('aria-label')) ?? '';
    expect(canvasAria).not.toMatch(/\(\d+,\s*\d+\)/);
  });
});
