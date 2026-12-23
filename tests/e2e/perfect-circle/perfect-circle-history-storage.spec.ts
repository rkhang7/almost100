import { expect, test } from '@playwright/test';
import { isMobileProject, tapOrClickLocator } from '../helpers/gameplay';
import {
  buildLogicalCirclePoints,
  drawLogicalStroke,
  openPerfectCircle,
  saveP305Screenshot,
} from './helpers';

test.describe('Perfect Circle History, Storage & Clipboard E2E', () => {
  test('PC-E2E-19: record persists across reload with summary metadata only (no trajectory)', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectCircle(page);

    await drawLogicalStroke(page, isMobile, buildLogicalCirclePoints({ radius: 260, steps: 96 }));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    const bestScore = (await page.getByTestId('personal-best-value').textContent()) ?? '';

    const storedMeta = await page.evaluate(() => {
      const raw = window.localStorage.getItem('almost100.playful.v2');
      if (!raw) return null;
      const doc = JSON.parse(raw);
      return doc.groups?.[0]?.history?.[0]?.meta ?? null;
    });
    expect(storedMeta).not.toBeNull();
    expect(storedMeta).not.toHaveProperty('points');
    expect(storedMeta).not.toHaveProperty('trajectory');
    expect(typeof storedMeta.rmsError).toBe('number');
    expect(typeof storedMeta.closureGap).toBe('number');

    await page.reload();
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');
    await expect(page.getByTestId('personal-best-value')).toHaveText(bestScore);
  });

  test('PC-E2E-20: new record improvement badge and latest three attempts display', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectCircle(page);

    // Attempt 1: noticeably distorted
    await drawLogicalStroke(
      page,
      isMobile,
      buildLogicalCirclePoints({
        radius: 250,
        steps: 90,
        radiusFn: (deg) => 250 + 35 * Math.sin((deg * 2 * Math.PI) / 180),
      }),
    );
    await expect(page.getByTestId('record-status')).toHaveAttribute('data-record-reason', 'first-record');

    // Attempt 2: much rounder -> improved new record!
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Chơi lại' }));
    await drawLogicalStroke(page, isMobile, buildLogicalCirclePoints({ radius: 250, steps: 96 }));
    await expect(page.getByTestId('record-status')).toHaveAttribute('data-record-reason', 'improved');
    await expect(page.getByTestId('record-improvement')).toBeVisible();
    await saveP305Screenshot(page, testInfo, 'circle-new-record');

    // Attempt 3 & 4: verify cap at 3 recent attempts shown
    for (let k = 0; k < 2; k += 1) {
      await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Chơi lại' }));
      await drawLogicalStroke(
        page,
        isMobile,
        buildLogicalCirclePoints({
          radius: 230 + k * 40,
          steps: 90,
          radiusFn: (deg) => (230 + k * 40) + 12 * Math.cos((deg * 3 * Math.PI) / 180),
        }),
      );
    }

    await expect(page.getByTestId('recent-attempts')).toBeVisible();
    await expect(page.getByTestId('recent-attempt-item')).toHaveCount(3);
    await saveP305Screenshot(page, testInfo, 'circle-three-attempts');
  });

  test('PC-E2E-21: storage quota fallback keeps game playable and surfaces StorageNotice', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.addInitScript(() => {
      const origSet = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key: string, value: string) {
        if (key === 'almost100.playful.v2') {
          throw new DOMException('Quota exceeded', 'QuotaExceededError');
        }
        return origSet.call(this, key, value);
      };
    });

    await openPerfectCircle(page);
    await drawLogicalStroke(page, isMobile, buildLogicalCirclePoints({ radius: 260, steps: 90 }));

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('storage-notice')).toBeVisible();
    await saveP305Screenshot(page, testInfo, 'circle-storage-fallback');
  });

  test('PC-E2E-22: clipboard copy success and failure fallback on Thách bạn button', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);

    // 1. Success path
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (text: string) => {
            (window as unknown as { __copiedCircleText?: string }).__copiedCircleText = text;
          },
        },
      });
    });
    await openPerfectCircle(page);
    await drawLogicalStroke(page, isMobile, buildLogicalCirclePoints({ radius: 260, steps: 90 }));

    const copyBtn = page.getByRole('button', { name: 'Thách bạn' });
    await tapOrClickLocator(page, isMobile, copyBtn);
    await expect(page.getByRole('button', { name: 'Đã sao chép' })).toBeVisible();

    const copied = await page.evaluate(
      () => (window as unknown as { __copiedCircleText?: string }).__copiedCircleText ?? '',
    );
    expect(copied).toContain('Tôi vừa vẽ một vòng tròn đạt');
    expect(copied).toContain('Almost100');
    expect(copied).not.toContain('localhost');
    expect(copied).not.toContain('127.0.0.1');

    await saveP305Screenshot(page, testInfo, 'circle-copy-success');

    // 2. Failure fallback path
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async () => {
            throw new Error('denied');
          },
        },
      });
    });
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Chơi lại' }));
    await drawLogicalStroke(page, isMobile, buildLogicalCirclePoints({ radius: 260, steps: 90 }));
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thách bạn' }));
    await expect(page.getByTestId('clipboard-fallback')).toBeVisible();
  });
});
