import { expect, test } from '@playwright/test';
import {
  detectCircleCenterFromCanvas,
  isMobileProject,
  tapOrClick,
  tapOrClickLocator,
} from '../helpers/gameplay';
import {
  advanceDeterministicSeed,
  installDeterministicSeedSequence,
  openFindCenter,
  submitKeyboardSelection,
} from '../find-center/helpers';
import {
  buildLogicalCirclePoints,
  drawLogicalStroke,
} from '../perfect-circle/helpers';
import {
  openPerfectSecondWithClock,
  playTimedRound,
} from '../perfect-second/helpers';

test.describe('Website Personal Records, Migration & Clearing E2E', () => {
  test('WEB-E2E-07: /vi/best/ displays friendly empty state with zero fabricated 0% score', async ({
    page,
  }) => {
    await page.goto('/vi/best/');
    await expect(page).toHaveTitle('Kỷ lục cá nhân — Almost100');
    await expect(page.getByTestId('records-empty-state')).toBeVisible();
    await expect(page.getByText('Bạn chưa có kỷ lục nào.')).toBeVisible();
    await expect(page.getByText('Chọn một thử thách để bắt đầu nhé!')).toBeVisible();
    await expect(page.getByTestId('records-empty-state')).not.toContainText('0%');
    await expect(page.getByTestId('records-empty-state')).not.toContainText('0,00%');
  });

  test('WEB-E2E-08: /vi/best/ displays game-specific details and persists newest-first history across reload', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);

    // Play Perfect Circle
    await page.goto('/vi/perfect-circle/');
    await drawLogicalStroke(page, isMobile, buildLogicalCirclePoints({ radius: 260, steps: 96 }));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');

    // Play Perfect Second twice
    await openPerfectSecondWithClock(page);
    await playTimedRound(page, testInfo, 10_080);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Chơi lại' }));
    await playTimedRound(page, testInfo, 10_037);

    // Navigate to /vi/best/ and reload
    await page.goto('/vi/best/');
    await expect(page.getByTestId('record-game-card-perfect-circle')).toBeVisible();
    await expect(page.getByTestId('record-game-card-perfect-second')).toBeVisible();

    const circleCard = page.getByTestId('record-game-card-perfect-circle');
    await expect(circleCard).toContainText('Độ lệch bán kính (RMS)');
    await expect(circleCard).toContainText('Khe hở hai đầu');
    await expect(circleCard).toContainText('Bán kính mục tiêu');
    await expect(circleCard).toContainText('Độ lệch lớn nhất');

    const timerCard = page.getByTestId('record-game-card-perfect-second');
    await expect(timerCard).toContainText('99,63%');
    await expect(timerCard).toContainText('10,037 s');
    await expect(timerCard).toContainText('Muộn 37 ms');
    const historyItems = page.getByTestId('history-item-perfect-second');
    await expect(historyItems).toHaveCount(2);
    await expect(historyItems.nth(0)).toContainText('99,63%');
    await expect(historyItems.nth(1)).toContainText('99,20%');

    await page.reload();
    await expect(page.getByTestId('history-item-perfect-second')).toHaveCount(2);
    await expect(page.getByTestId('best-score-perfect-second')).toHaveText('99,63%');
  });

  test('WEB-E2E-09: separates device input categories and lets user switch groups on /vi/best/', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    const [c1, c2] = await installDeterministicSeedSequence(page, [
      [11, 11],
      [22, 22],
    ]);
    await openFindCenter(page);

    // Pointer round
    const detected = await detectCircleCenterFromCanvas(page.getByTestId('game-canvas'));
    await tapOrClick(page, isMobile, detected.centerCss.x + 2, detected.centerCss.y);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');

    // Keyboard round (1 unit error)
    await advanceDeterministicSeed(page);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Chơi lại' }));
    await submitKeyboardSelection(page, c2.centerX + 1, c2.centerY);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    const kbScore = (await page.getByTestId('result-score').textContent()) ?? '';

    // Check homepage shows separate category summaries
    await page.goto('/');
    const homeSummary = page.getByTestId('home-best-list-find-center');
    await expect(homeSummary).toContainText(isMobile ? 'Kỷ lục cảm ứng:' : 'Kỷ lục chuột:');
    await expect(homeSummary).toContainText('Kỷ lục bàn phím:');

    // Check /vi/best/ group selector switches cleanly
    await page.goto('/vi/best/');
    await expect(page.getByTestId('group-selector-find-center')).toBeVisible();
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByTestId('group-tab-find-center-keyboard'),
    );
    await expect(page.getByTestId('best-input-find-center')).toHaveText('Bàn phím');
    await expect(page.getByTestId('best-score-find-center')).toHaveText(kbScore);
    await expect(page.getByTestId('record-game-card-find-center')).toContainText(
      'Bán kính hình tròn',
    );
    // Keep c1 referenced so TypeScript strict unused-var stays satisfied
    expect(c1.radius).toBeGreaterThan(0);
  });

  test('WEB-E2E-10: migrates legacy V1 on first visit to /vi/best/, preserves V1 byte-for-byte, and avoids duplicate migration', async ({
    page,
  }) => {
    const rawV1 = JSON.stringify([
      { g: 0, n: 94.5 },
      { g: 2, n: 100 },
    ]);

    await page.addInitScript((seedV1) => {
      if (!window.localStorage.getItem('almost100.playful.v1')) {
        window.localStorage.setItem('almost100.playful.v1', seedV1);
      }
    }, rawV1);

    await page.goto('/vi/best/');
    await expect(page.getByTestId('legacy-history-section')).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Thành tích từ phiên bản cũ' }),
    ).toBeVisible();
    await expect(page.getByTestId('legacy-game-perfect-circle')).toContainText('94,50%');
    await expect(page.getByTestId('legacy-game-perfect-second')).toContainText('100,00%');
    await expect(page.getByTestId('legacy-game-perfect-second')).toContainText(
      'Điểm lịch sử chưa xác minh',
    );
    await expect(page.getByTestId('records-empty-state')).toBeVisible();

    // Verify V1 untouched and V2 legacy completed once
    const afterFirst = await page.evaluate(() => ({
      v1: window.localStorage.getItem('almost100.playful.v1'),
      v2: JSON.parse(window.localStorage.getItem('almost100.playful.v2') ?? 'null'),
    }));
    expect(afterFirst.v1).toBe(rawV1);
    expect(afterFirst.v2.legacy.status).toBe('completed');
    expect(afterFirst.v2.legacy.importedCount).toBe(2);

    // Reload must not duplicate entries
    await page.reload();
    await expect(page.getByTestId('legacy-game-perfect-circle').locator('li')).toHaveCount(1);
    await expect(page.getByTestId('legacy-game-perfect-second').locator('li')).toHaveCount(1);
  });

  test('WEB-E2E-11: direct game entry migrates V1 while preserving existing modern V2 records', async ({
    page,
  }, testInfo) => {
    const rawV1 = JSON.stringify([{ g: 0, n: 91.25 }]);
    await page.addInitScript((seedV1) => {
      if (!window.localStorage.getItem('almost100.playful.v1')) {
        window.localStorage.setItem('almost100.playful.v1', seedV1);
      }
      if (!window.localStorage.getItem('almost100.playful.v2')) {
        const modernResult = {
          gameId: 'find-center',
          rulesVersion: 1,
          scoringVersion: 1,
          difficulty: 'standard',
          inputType: 'mouse',
          rawError: 5,
          normalizedError: 0.02,
          scale: 250,
          score: 98,
          isPerfect: false,
          unit: 'grid-unit',
          playedAt: '2026-12-23T01:00:00.000Z',
          summaryText: 'Độ lệch 5 đơn vị',
          status: 'completed',
        };
        window.localStorage.setItem(
          'almost100.playful.v2',
          JSON.stringify({
            schemaVersion: 2,
            groups: [
              {
                group: {
                  gameId: 'find-center',
                  rulesVersion: 1,
                  scoringVersion: 1,
                  difficulty: 'standard',
                  inputType: 'mouse',
                  unit: 'grid-unit',
                },
                history: [modernResult],
                best: modernResult,
              },
            ],
          }),
        );
      }
    }, rawV1);

    await openPerfectSecondWithClock(page);
    await playTimedRound(page, testInfo, 10_037);

    await page.goto('/vi/best/');
    await expect(page.getByTestId('record-game-card-find-center')).toContainText('98,00%');
    await expect(page.getByTestId('record-game-card-perfect-second')).toContainText('99,63%');
    await expect(page.getByTestId('legacy-game-perfect-circle')).toContainText('91,25%');
  });

  test('WEB-E2E-12: clearing confirmation, cancel/Escape dismissal, group clear, legacy suppression, and clear-all persist across reload', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    const rawV1 = JSON.stringify([{ g: 0, n: 88.88 }]);

    await page.addInitScript((seedV1) => {
      if (!window.localStorage.getItem('almost100.playful.v1')) {
        window.localStorage.setItem('almost100.playful.v1', seedV1);
      }
      if (!window.localStorage.getItem('almost100.playful.v2')) {
        const makeRes = (gameId: string, inputType: string, rawError: number, scale: number, unit: string) => ({
          gameId,
          rulesVersion: 1,
          scoringVersion: 1,
          difficulty: 'standard',
          inputType,
          rawError,
          normalizedError: rawError / scale,
          scale,
          score: Math.min(99.99, Math.max(0, 100 * (1 - rawError / scale))),
          isPerfect: false,
          unit,
          playedAt: '2026-12-23T01:00:00.000Z',
          summaryText: 'Test',
          status: 'completed',
        });
        const r1 = makeRes('perfect-second', 'mouse', 37, 10000, 'ms');
        const r2 = makeRes('find-center', 'mouse', 5, 250, 'grid-unit');
        window.localStorage.setItem(
          'almost100.playful.v2',
          JSON.stringify({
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
                history: [r1],
                best: r1,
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
                history: [r2],
                best: r2,
              },
            ],
          }),
        );
      }
    }, rawV1);

    await page.goto('/vi/best/');

    // 1. Open clear-group dialog and cancel via Escape -> data unchanged
    await tapOrClickLocator(page, isMobile, page.getByTestId('clear-group-btn-perfect-second'));
    await expect(page.getByTestId('clear-history-dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('clear-history-dialog')).toHaveCount(0);
    await expect(page.getByTestId('record-game-card-perfect-second')).toBeVisible();

    // 2. Open clear-legacy dialog and cancel via Hủy button -> data unchanged
    await tapOrClickLocator(page, isMobile, page.getByTestId('clear-legacy-btn'));
    await expect(page.getByTestId('legacy-clear-disclosure')).toBeVisible();
    await tapOrClickLocator(page, isMobile, page.getByTestId('clear-dialog-cancel'));
    await expect(page.getByTestId('legacy-history-section')).toBeVisible();

    // 3. Confirm clearing legacy history -> suppressed across reload while V1 stays untouched
    await tapOrClickLocator(page, isMobile, page.getByTestId('clear-legacy-btn'));
    await tapOrClickLocator(page, isMobile, page.getByTestId('clear-dialog-confirm'));
    await expect(page.getByTestId('legacy-history-section')).toHaveCount(0);

    await page.reload();
    await expect(page.getByTestId('legacy-history-section')).toHaveCount(0);
    await expect(page.getByTestId('record-game-card-perfect-second')).toBeVisible();
    const v1AfterLegacyClear = await page.evaluate(() =>
      window.localStorage.getItem('almost100.playful.v1'),
    );
    expect(v1AfterLegacyClear).toBe(rawV1);

    // 4. Confirm clearing selected modern group -> keeps Find Center intact
    await tapOrClickLocator(page, isMobile, page.getByTestId('clear-group-btn-perfect-second'));
    await tapOrClickLocator(page, isMobile, page.getByTestId('clear-dialog-confirm'));
    await expect(page.getByTestId('record-game-card-perfect-second')).toHaveCount(0);
    await expect(page.getByTestId('record-game-card-find-center')).toBeVisible();

    // 5. Confirm clear-all -> shows empty state and stays cleared after reload
    await tapOrClickLocator(page, isMobile, page.getByTestId('clear-all-btn'));
    await tapOrClickLocator(page, isMobile, page.getByTestId('clear-dialog-confirm'));
    await expect(page.getByTestId('records-empty-state')).toBeVisible();

    await page.reload();
    await expect(page.getByTestId('records-empty-state')).toBeVisible();
    await expect(page.getByTestId('legacy-history-section')).toHaveCount(0);
    expect(
      await page.evaluate(() => window.localStorage.getItem('almost100.playful.v1')),
    ).toBe(rawV1);
  });

  test('WEB-E2E-13: handles unavailable storage and external storage conflict with safe reload confirmation', async ({
    page,
    context,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);

    // 1. SecurityError / unavailable storage on /vi/best/
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get() {
          const err = new Error('Storage disabled');
          err.name = 'SecurityError';
          throw err;
        },
      });
    });

    await page.goto('/vi/best/');
    await expect(page.getByTestId('records-storage-banner')).toHaveAttribute(
      'data-storage-reason',
      'security',
    );
    await expect(page.getByTestId('records-empty-state')).toBeVisible();

    // 2. Conflict UX in a normal context: load /vi/best/, modify V2 externally, trigger conflict, reload with confirmation
    const page2 = await context.newPage();
    await page2.addInitScript(() => {
      if (!window.localStorage.getItem('almost100.playful.v2')) {
        const initialRes = {
          gameId: 'perfect-second',
          rulesVersion: 1,
          scoringVersion: 1,
          difficulty: 'standard',
          inputType: 'mouse',
          rawError: 50,
          normalizedError: 0.005,
          scale: 10000,
          score: 99.5,
          isPerfect: false,
          unit: 'ms',
          playedAt: '2026-12-23T01:00:00.000Z',
          summaryText: '50 ms',
          status: 'completed',
        };
        window.localStorage.setItem(
          'almost100.playful.v2',
          JSON.stringify({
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
                history: [initialRes],
                best: initialRes,
              },
            ],
          }),
        );
      }
    });

    await page2.goto('/vi/best/');
    await expect(page2.getByTestId('best-score-perfect-second')).toHaveText('99,50%');

    // Simulate another tab updating V2 to 99,90% (10 ms)
    await page2.evaluate(() => {
      const extRes = {
        gameId: 'perfect-second',
        rulesVersion: 1,
        scoringVersion: 1,
        difficulty: 'standard',
        inputType: 'mouse',
        rawError: 10,
        normalizedError: 0.001,
        scale: 10000,
        score: 99.9,
        isPerfect: false,
        unit: 'ms',
        playedAt: '2026-12-23T01:10:00.000Z',
        summaryText: '10 ms',
        status: 'completed',
      };
      window.localStorage.setItem(
        'almost100.playful.v2',
        JSON.stringify({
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
              history: [extRes],
              best: extRes,
            },
          ],
        }),
      );
    });

    // Attempt clear-all in stale tab -> conflict detected, does NOT claim persisted success, preserves external storage
    await tapOrClickLocator(page2, isMobile, page2.getByTestId('clear-all-btn'));
    await tapOrClickLocator(page2, isMobile, page2.getByTestId('clear-dialog-confirm'));

    await expect(page2.getByTestId('records-storage-banner')).toHaveAttribute(
      'data-storage-reason',
      'conflict',
    );
    await expect(page2.getByTestId('records-action-notice')).toContainText(
      'Không thể lưu thao tác xóa',
    );
    await expect(page2.getByTestId('conflict-reload-btn')).toBeVisible();

    // Clicking reload prompts warning first (does NOT auto-reload)
    await tapOrClickLocator(page2, isMobile, page2.getByTestId('conflict-reload-btn'));
    await expect(page2.getByTestId('conflict-reload-warning')).toBeVisible();
    await tapOrClickLocator(page2, isMobile, page2.getByTestId('conflict-reload-confirm'));

    await expect(page2.getByTestId('best-score-perfect-second')).toHaveText('99,90%');
    await expect(page2.getByTestId('records-storage-banner')).toHaveAttribute(
      'data-storage-mode',
      'persistent',
    );
    await page2.close();
  });
});
