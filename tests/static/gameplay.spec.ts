import { expect, test } from '@playwright/test';
import {
  detectCircleCenterFromCanvas,
  isMobileProject,
  parseViScore,
  simulateVisibilityHidden,
  tapOrClick,
  tapOrClickLocator,
} from '../e2e/helpers/gameplay';
import { waitForCanvasReady } from '../e2e/helpers/interaction';
import { ROUTES } from '../e2e/helpers/routes';
import { V2_STORAGE_KEY } from '../e2e/helpers/storage';
import {
  buildLogicalCirclePoints,
  drawLogicalStroke,
  openPerfectCircle,
  startPartialLogicalStroke,
} from '../e2e/perfect-circle/helpers';
import { openFindCenter } from '../e2e/find-center/helpers';
import {
  openPerfectSecondWithClock,
  playTimedRound,
} from '../e2e/perfect-second/helpers';

test.describe('Static Production Gameplay Verification', () => {
  test('STATIC-GAME-01: Perfect Circle completes, saves once, retries, and updates /vi/best/ across reload', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectCircle(page);

    await drawLogicalStroke(
      page,
      isMobile,
      buildLogicalCirclePoints({ radius: 260, steps: 96 }),
    );

    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'COMPLETED',
    );
    const score = parseViScore(
      (await page.getByTestId('result-score').textContent()) ?? '',
    );
    expect(score).toBeGreaterThan(80);
    await expect(page.getByTestId('record-status')).toHaveAttribute(
      'data-record-reason',
      'first-record',
    );

    // Exactly-once save check
    const storedAfterOne = await page.evaluate((key) => {
      return JSON.parse(window.localStorage.getItem(key) ?? 'null');
    }, V2_STORAGE_KEY);
    expect(storedAfterOne?.groups).toHaveLength(1);
    expect(storedAfterOne?.groups[0].history).toHaveLength(1);

    // Retry resets to READY without creating a second save
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByRole('button', { name: 'Chơi lại' }),
    );
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'READY',
    );

    await page.goto(ROUTES.BEST);
    await expect(
      page.getByTestId('record-game-card-perfect-circle'),
    ).toBeVisible();
    await expect(page.getByTestId('history-item-perfect-circle')).toHaveCount(
      1,
    );

    await page.reload();
    await expect(page.getByTestId('history-item-perfect-circle')).toHaveCount(
      1,
    );
  });

  test('STATIC-GAME-02: Find Center completes, saves once, retries, and updates /vi/best/ and homepage', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openFindCenter(page);

    const detected = await detectCircleCenterFromCanvas(
      page.getByTestId('game-canvas'),
    );
    await tapOrClick(
      page,
      isMobile,
      detected.centerCss.x + 2,
      detected.centerCss.y + 1,
    );

    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'COMPLETED',
    );
    await expect(page.getByTestId('record-status')).toHaveAttribute(
      'data-record-reason',
      'first-record',
    );

    const storedAfterOne = await page.evaluate((key) => {
      return JSON.parse(window.localStorage.getItem(key) ?? 'null');
    }, V2_STORAGE_KEY);
    expect(storedAfterOne?.groups).toHaveLength(1);
    expect(storedAfterOne?.groups[0].history).toHaveLength(1);

    await tapOrClickLocator(
      page,
      isMobile,
      page.getByRole('button', { name: 'Chơi lại' }),
    );
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'PLAYING',
    );

    await page.goto(ROUTES.HOME);
    await expect(page.getByTestId('home-best-list-find-center')).toBeVisible();
  });

  test('STATIC-GAME-03: Perfect Second real elapsed-time interaction completes, saves once, and retries (no page.clock)', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto(ROUTES.PERFECT_SECOND);

    await tapOrClickLocator(
      page,
      isMobile,
      page.getByRole('button', { name: 'Bắt đầu' }),
    );
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'PLAYING',
    );

    // Real wall-clock elapsed time wait so duration > 0 ms before 10s
    await page.waitForTimeout(350);
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByRole('button', { name: 'Dừng' }),
    );

    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'COMPLETED',
    );
    await expect(page.getByTestId('deviation-badge')).toContainText('Sớm');

    const storedAfterOne = await page.evaluate((key) => {
      return JSON.parse(window.localStorage.getItem(key) ?? 'null');
    }, V2_STORAGE_KEY);
    expect(storedAfterOne?.groups).toHaveLength(1);
    expect(storedAfterOne?.groups[0].history).toHaveLength(1);

    await tapOrClickLocator(
      page,
      isMobile,
      page.getByRole('button', { name: 'Chơi lại' }),
    );
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'READY',
    );
  });

  test('STATIC-GAME-04: deterministic Perfect Second clock, cross-game nav, clipboard fallback, and cancelled rounds', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);

    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async () => {
            throw new Error('Clipboard permission denied');
          },
        },
      });
    });

    // 1. Deterministic clock round -> 99,63% + clipboard fallback
    await openPerfectSecondWithClock(page);
    await playTimedRound(page, testInfo, 10_037);
    await page.clock.resume();
    await expect(page.getByTestId('result-score')).toHaveText('99,63%');
    await expect(page.getByTestId('measured-elapsed')).toHaveText('10,037 s');

    await tapOrClickLocator(
      page,
      isMobile,
      page.getByRole('button', { name: 'Thách bạn' }),
    );
    await expect(page.getByTestId('clipboard-fallback')).toBeVisible();
    await expect(
      page.getByTestId('clipboard-fallback').locator('input'),
    ).toHaveValue(/99,63%/);

    // 2. Cross-game navigation -> G04 Split in Half, then Perfect Circle -> Cancel via pointercancel (must NOT save)
    await tapOrClickLocator(page, isMobile, page.getByTestId('next-game-link'));
    await expect(page).toHaveURL(/\/vi\/split-in-half\/$/);
    await waitForCanvasReady(page, { requirePaintedPixels: true });

    await page.goto(ROUTES.PERFECT_CIRCLE);
    await waitForCanvasReady(page);

    const partial = await startPartialLogicalStroke(
      page,
      isMobile,
      buildLogicalCirclePoints({ radius: 260, steps: 20, sweepDeg: 90 }),
    );
    await partial.cancel();
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'CANCELLED',
    );

    // 3. Find Center -> Cancel via TAB_HIDDEN & USER_CANCELLED (must NOT save)
    await page.goto(ROUTES.FIND_CENTER);
    await waitForCanvasReady(page, { requirePaintedPixels: true });
    await simulateVisibilityHidden(page);
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'CANCELLED',
    );

    // Only the 1 completed Perfect Second group should exist in V2 storage
    const stored = await page.evaluate((key) => {
      return JSON.parse(window.localStorage.getItem(key) ?? 'null');
    }, V2_STORAGE_KEY);
    expect(stored?.groups).toHaveLength(1);
    expect(stored?.groups[0].group.gameId).toBe('perfect-second');
    expect(stored?.groups[0].history).toHaveLength(1);
  });
});
