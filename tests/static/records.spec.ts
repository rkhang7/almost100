import path from 'node:path';
import { expect, test } from '@playwright/test';
import {
  isMobileProject,
  tapOrClickLocator,
} from '../e2e/helpers/gameplay';
import { ROUTES } from '../e2e/helpers/routes';
import { savePrefixedScreenshotFile } from '../e2e/helpers/screenshots';
import {
  buildModernResultFixture,
  installLocalStorageErrorMock,
  seedInitialStorage,
  V1_STORAGE_KEY,
  V2_STORAGE_KEY,
} from '../e2e/helpers/storage';
import {
  openPerfectSecondWithClock,
  playTimedRound,
} from '../e2e/perfect-second/helpers';

const P307_SCREENSHOT_DIR = path.resolve(
  process.cwd(),
  'docs/screenshots/p3-07',
);

test.describe('Static Production Records, Storage & Protection', () => {
  test('STATIC-REC-01: empty storage renders friendly state without 0% fabrication', async ({
    page,
  }) => {
    await page.goto(ROUTES.BEST);
    await expect(page.getByTestId('records-empty-state')).toBeVisible();
    await expect(page.getByText('Bạn chưa có kỷ lục nào.')).toBeVisible();
    await expect(page.getByTestId('records-empty-state')).not.toContainText(
      '0%',
    );
    await expect(page.getByTestId('records-empty-state')).not.toContainText(
      '0,00%',
    );
  });

  test('STATIC-REC-02: personal best stays independent while history retains 20 newest-first items', async ({
    page,
  }, testInfo) => {
    // Seed 20 entries where the oldest entry has the best score (10ms -> 99,90%)
    // and then play 1 more round (50ms -> 99,50%) so the oldest entry falls out of the 20-item history window.
    const oldestBest = buildModernResultFixture({
      gameId: 'perfect-second',
      inputType: isMobileProject(testInfo) ? 'touch' : 'mouse',
      rawError: 10,
      scale: 10_000,
      unit: 'ms',
      playedAt: '2026-12-23T00:00:00.000Z',
      meta: { elapsedMs: 10_010, deltaMs: 10, targetMs: 10_000 },
    });

    const newerItems = Array.from({ length: 19 }, (_, idx) => {
      const sec = String(59 - idx).padStart(2, '0');
      const rawErr = 200 + idx * 10;
      return buildModernResultFixture({
        gameId: 'perfect-second',
        inputType: isMobileProject(testInfo) ? 'touch' : 'mouse',
        rawError: rawErr,
        scale: 10_000,
        unit: 'ms',
        playedAt: `2026-12-23T01:00:${sec}.000Z`,
        meta: { elapsedMs: 10_000 + rawErr, deltaMs: rawErr, targetMs: 10_000 },
      });
    });

    await seedInitialStorage(page, {
      v2Raw: JSON.stringify({
        schemaVersion: 2,
        groups: [
          {
            group: {
              gameId: 'perfect-second',
              rulesVersion: 1,
              scoringVersion: 1,
              difficulty: 'standard',
              inputType: isMobileProject(testInfo) ? 'touch' : 'mouse',
              unit: 'ms',
            },
            history: [...newerItems, oldestBest],
            best: oldestBest,
          },
        ],
      }),
    });

    await openPerfectSecondWithClock(
      page,
      Date.parse('2026-12-23T02:00:00.000Z'),
    );
    await playTimedRound(page, testInfo, 10_050);
    await page.clock.resume();

    await page.goto(ROUTES.BEST);
    await expect(page.getByTestId('best-score-perfect-second')).toHaveText(
      '99,90%',
    );
    await expect(
      page.getByTestId('best-independent-note-perfect-second'),
    ).toBeVisible();
    await expect(page.getByTestId('history-item-perfect-second')).toHaveCount(
      20,
    );
    await expect(
      page.getByTestId('history-item-perfect-second').first(),
    ).toContainText('99,50%');

    await savePrefixedScreenshotFile(page, testInfo, P307_SCREENSHOT_DIR, 'records', {
      fullPage: true,
    });
  });

  test('STATIC-REC-03: group clear, legacy clear, clear all, and no resurrection across reload', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    const rawV1 = JSON.stringify([{ g: 0, n: 90.5 }]);
    const timerRes = buildModernResultFixture({
      gameId: 'perfect-second',
      rawError: 37,
      scale: 10_000,
      unit: 'ms',
      meta: { elapsedMs: 10_037, deltaMs: 37, targetMs: 10_000 },
    });
    const centerRes = buildModernResultFixture({
      gameId: 'find-center',
      rawError: 5,
      scale: 250,
      unit: 'grid-unit',
    });

    await seedInitialStorage(page, {
      v1Raw: rawV1,
      v2Raw: JSON.stringify({
        schemaVersion: 2,
        groups: [
          {
            group: {
              gameId: 'perfect-second',
              rulesVersion: 1,
              scoringVersion: 1,
              difficulty: 'standard',
              inputType: 'mouse',
              unit: 'ms',
            },
            history: [timerRes],
            best: timerRes,
          },
          {
            group: {
              gameId: 'find-center',
              rulesVersion: 1,
              scoringVersion: 1,
              difficulty: 'standard',
              inputType: 'mouse',
              unit: 'grid-unit',
            },
            history: [centerRes],
            best: centerRes,
          },
        ],
      }),
    });

    await page.goto(ROUTES.BEST);
    await expect(page.getByTestId('legacy-history-section')).toBeVisible();

    // Clear selected group (perfect-second)
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByTestId('clear-group-btn-perfect-second'),
    );
    await expect(page.getByTestId('clear-history-dialog')).toBeVisible();
    await savePrefixedScreenshotFile(
      page,
      testInfo,
      P307_SCREENSHOT_DIR,
      'clear-dialog',
      { fullPage: false },
    );
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByTestId('clear-dialog-confirm'),
    );
    await expect(page.getByTestId('record-game-card-perfect-second')).toHaveCount(
      0,
    );
    await expect(page.getByTestId('record-game-card-find-center')).toBeVisible();

    // Clear legacy history -> suppressed
    await tapOrClickLocator(page, isMobile, page.getByTestId('clear-legacy-btn'));
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByTestId('clear-dialog-confirm'),
    );
    await expect(page.getByTestId('legacy-history-section')).toHaveCount(0);

    // Clear all -> no resurrection after reload & playing another game
    await tapOrClickLocator(page, isMobile, page.getByTestId('clear-all-btn'));
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByTestId('clear-dialog-confirm'),
    );
    await expect(page.getByTestId('records-empty-state')).toBeVisible();

    await page.reload();
    await expect(page.getByTestId('records-empty-state')).toBeVisible();
    await expect(page.getByTestId('legacy-history-section')).toHaveCount(0);

    // Playing a new round must NOT resurrect cleared legacy or cleared modern group
    await openPerfectSecondWithClock(page);
    await playTimedRound(page, testInfo, 10_037);
    await page.goto(ROUTES.BEST);
    await expect(page.getByTestId('record-game-card-find-center')).toHaveCount(0);
    await expect(page.getByTestId('legacy-history-section')).toHaveCount(0);
    expect(
      await page.evaluate((k) => window.localStorage.getItem(k), V1_STORAGE_KEY),
    ).toBe(rawV1);
  });

  test('STATIC-REC-04: protects corrupted V2 and unsupported future schema without overwriting disk', async ({
    page,
    browser,
  }, testInfo) => {
    const corruptedRaw = '{"schemaVersion":2,"groups":BROKEN';
    await seedInitialStorage(page, { v2Raw: corruptedRaw });
    await page.goto(ROUTES.BEST);
    await expect(page.getByTestId('records-storage-banner')).toHaveAttribute(
      'data-storage-mode',
      'memory',
    );
    await expect(page.getByTestId('records-storage-banner')).toHaveAttribute(
      'data-storage-reason',
      'corrupted-data',
    );
    expect(
      await page.evaluate((k) => window.localStorage.getItem(k), V2_STORAGE_KEY),
    ).toBe(corruptedRaw);

    // Unsupported future schema in separate isolated context
    const ctx2 = await browser.newContext();
    const page2 = await ctx2.newPage();
    const futureRaw = JSON.stringify({ schemaVersion: 99, groups: [{ future: true }] });
    await seedInitialStorage(page2, { v2Raw: futureRaw });
    await page2.goto(ROUTES.BEST);
    await expect(page2.getByTestId('records-storage-banner')).toHaveAttribute(
      'data-storage-mode',
      'memory',
    );
    await expect(page2.getByTestId('records-storage-banner')).toHaveAttribute(
      'data-storage-reason',
      'unsupported-version',
    );
    await savePrefixedScreenshotFile(
      page2,
      testInfo,
      P307_SCREENSHOT_DIR,
      'storage-fallback',
      { fullPage: true },
    );
    expect(
      await page2.evaluate((k) => window.localStorage.getItem(k), V2_STORAGE_KEY),
    ).toBe(futureRaw);
    await ctx2.close();
  });

  test('STATIC-REC-05: handles storage unavailable (SecurityError) and quota failure (QuotaExceededError)', async ({
    page,
    browser,
  }, testInfo) => {
    await installLocalStorageErrorMock(page, 'security-get');
    await page.goto(ROUTES.BEST);
    await expect(page.getByTestId('records-storage-banner')).toHaveAttribute(
      'data-storage-reason',
      'security',
    );
    await expect(page.getByTestId('records-empty-state')).toBeVisible();

    // QuotaExceededError during gameplay save must surface temporary notice and stay playable
    const ctx2 = await browser.newContext(
      isMobileProject(testInfo)
        ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
        : { viewport: { width: 1366, height: 768 } },
    );
    const page2 = await ctx2.newPage();
    await installLocalStorageErrorMock(page2, 'quota-set');
    await openPerfectSecondWithClock(page2);
    await playTimedRound(page2, testInfo, 10_037);
    await expect(page2.getByTestId('result-score')).toHaveText('99,63%');
    await expect(page2.getByTestId('storage-notice')).toBeVisible();
    await ctx2.close();
  });

  test('STATIC-REC-06: multiple tabs in same context and stale snapshot conflict resolution', async ({
    page,
    context,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    const activeInputType = isMobile ? 'touch' : 'mouse';
    const initialRes = buildModernResultFixture({
      gameId: 'perfect-second',
      inputType: activeInputType,
      rawError: 50,
      scale: 10_000,
      unit: 'ms',
      meta: { elapsedMs: 10_050, deltaMs: 50, targetMs: 10_000 },
    });

    await seedInitialStorage(page, {
      v2Raw: JSON.stringify({
        schemaVersion: 2,
        groups: [
          {
            group: {
              gameId: 'perfect-second',
              rulesVersion: 1,
              scoringVersion: 1,
              difficulty: 'standard',
              inputType: activeInputType,
              unit: 'ms',
            },
            history: [initialRes],
            best: initialRes,
          },
        ],
      }),
    });

    // Tab 1 opens /vi/best/
    await page.goto(ROUTES.BEST);
    await expect(page.getByTestId('best-score-perfect-second')).toHaveText(
      '99,50%',
    );

    // Tab 2 shares same context & localStorage, completes a better round -> 99,90%
    const tab2 = await context.newPage();
    await openPerfectSecondWithClock(tab2);
    await playTimedRound(tab2, testInfo, 10_010);
    await expect(tab2.getByTestId('result-score')).toHaveText('99,90%');

    // Tab 1 (stale snapshot) attempts clear-all -> conflict detected, external 99,90% preserved
    await tapOrClickLocator(page, isMobile, page.getByTestId('clear-all-btn'));
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByTestId('clear-dialog-confirm'),
    );

    await expect(page.getByTestId('records-storage-banner')).toHaveAttribute(
      'data-storage-reason',
      'conflict',
    );
    await savePrefixedScreenshotFile(
      page,
      testInfo,
      P307_SCREENSHOT_DIR,
      'storage-conflict',
      { fullPage: true },
    );

    // Explicit reload confirmation restores 99,90% from Tab 2
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByTestId('conflict-reload-btn'),
    );
    await expect(page.getByTestId('conflict-reload-warning')).toBeVisible();
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByTestId('conflict-reload-confirm'),
    );
    await expect(page.getByTestId('best-score-perfect-second')).toHaveText(
      '99,90%',
    );
    await expect(page.getByTestId('records-storage-banner')).toHaveAttribute(
      'data-storage-mode',
      'persistent',
    );

    await tab2.close();
  });
});
