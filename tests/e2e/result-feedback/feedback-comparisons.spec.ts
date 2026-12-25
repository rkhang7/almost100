import { expect, test } from '@playwright/test';
import { isMobileProject, tapOrClickLocator } from '../helpers/gameplay';
import {
  advanceDeterministicSeed,
  installDeterministicSeedSequence,
  openFindCenter,
  submitKeyboardSelection,
} from '../find-center/helpers';
import {
  buildLogicalCirclePoints,
  drawLogicalStroke,
  openPerfectCircle,
} from '../perfect-circle/helpers';
import {
  openPerfectSecondWithClock,
  openPerfectSecondWithSubMsClock,
  playSubMsTimedRound,
  playTimedRound,
} from '../perfect-second/helpers';
import {
  attachErrorCollectors,
  readPersistedCount,
  saveProjectScreenshot,
} from './helpers';

test.describe('Previous Attempt Comparison & Contextual Feedback (P4-02.3)', () => {
  test('FEEDBACK-01, FEEDBACK-02, FEEDBACK-03, FEEDBACK-04, FEEDBACK-05, FEEDBACK-06, FEEDBACK-12, FEEDBACK-19, FEEDBACK-20: G03 comparisons, PB vs tie, clipboard preservation, no duplicates', async ({
    page,
    context,
  }, testInfo) => {
    const { pageErrors, consoleErrors } = attachErrorCollectors(page);
    const isMobile = isMobileProject(testInfo);

    await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {
      // Clipboard API may rely on browser policy; fallback UI still preserves comparison.
    });

    await openPerfectSecondWithClock(page);

    // FEEDBACK-01: First completed round -> NO previous-attempt comparison
    await playTimedRound(page, testInfo, 10_037);
    await expect(page.getByTestId('record-status')).toHaveText('Kỷ lục đầu tiên');
    await expect(page.getByTestId('previous-attempt-comparison')).toHaveCount(0);
    await expect(page.getByTestId('record-improvement')).toHaveCount(0);
    await saveProjectScreenshot(page, testInfo, 'first-attempt-g03', {
      fullPage: true,
    });

    // FEEDBACK-03: Second regressed round (worse than 37 ms -> 80 ms)
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await playTimedRound(page, testInfo, 10_080);
    await expect(page.getByTestId('previous-attempt-comparison')).toHaveText(
      /Chệch hơn lượt trước 43 ms\./,
    );
    await expect(page.getByTestId('previous-attempt-comparison')).toHaveAttribute(
      'data-comparison-state',
      'REGRESSED',
    );
    await saveProjectScreenshot(page, testInfo, 'regressed-g03', {
      fullPage: true,
    });

    // FEEDBACK-02 & FEEDBACK-12: Third round improves vs previous (80 ms -> 50 ms early)
    // while NOT beating personal best (37 ms)!
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await playTimedRound(page, testInfo, 9_950);
    const cmpImproved = page.getByTestId('previous-attempt-comparison');
    await expect(cmpImproved).toHaveAttribute('data-comparison-state', 'IMPROVED');
    await expect(cmpImproved).toHaveText(/Bạn chính xác hơn lượt trước 30 ms\./);
    await expect(page.getByTestId('record-improvement')).toHaveCount(0);
    await saveProjectScreenshot(page, testInfo, 'improved-g03', {
      fullPage: true,
    });

    // FEEDBACK-20: Clipboard action preserves exact original comparison
    const beforeCopyText = (await cmpImproved.textContent()) ?? '';
    await tapOrClickLocator(page, isMobile, page.getByTestId('copy-result-btn'));
    await expect(cmpImproved).toHaveText(beforeCopyText);

    // FEEDBACK-04: Equal absolute accuracy (9_950 -> 10_050 => both 50 ms error)
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await playTimedRound(page, testInfo, 10_050);
    await expect(page.getByTestId('previous-attempt-comparison')).toHaveAttribute(
      'data-comparison-state',
      'UNCHANGED',
    );
    await expect(page.getByTestId('previous-attempt-comparison')).toHaveText(
      /Độ chính xác bằng lượt trước\./,
    );
    await saveProjectScreenshot(page, testInfo, 'equal-accuracy-g03', {
      fullPage: true,
    });

    // FEEDBACK-05 & FEEDBACK-19: New personal best (50 ms -> 10 ms) shows ONE comparison line (no duplicate!)
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await playTimedRound(page, testInfo, 10_010);
    await expect(page.getByTestId('record-status')).toHaveText('Kỷ lục mới!');
    await expect(page.getByTestId('record-improvement')).toBeVisible();
    await expect(page.getByTestId('previous-attempt-comparison')).toHaveAttribute(
      'data-comparison-state',
      'IMPROVED',
    );
    // Previous attempt (50 ms) != previousBest (37 ms), so both distinct facts can show:
    // record-improvement vs PB (27 ms) and previous-attempt-comparison vs previous (40 ms).
    await expect(page.getByTestId('record-improvement')).toContainText('27 ms');
    await expect(page.getByTestId('previous-attempt-comparison')).toContainText(
      '40 ms',
    );
    await saveProjectScreenshot(page, testInfo, 'new-pb-g03', {
      fullPage: true,
    });

    // FEEDBACK-06: Personal best tie (10_010 -> 9_990 => both 10 ms error)
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await playTimedRound(page, testInfo, 9_990);
    await expect(page.getByTestId('record-status')).toHaveText(
      'Bằng kỷ lục cá nhân',
    );
    await expect(page.getByTestId('record-status')).toHaveAttribute(
      'data-record-reason',
      'equal',
    );
    await expect(page.getByTestId('previous-attempt-comparison')).toHaveText(
      /Độ chính xác bằng lượt trước\./,
    );

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('FEEDBACK-07, FEEDBACK-08, FEEDBACK-19: exact 100%, near-perfect, and single comparison on 2-attempt PB', async ({
    page,
  }, testInfo) => {
    const { pageErrors, consoleErrors } = attachErrorCollectors(page);
    const isMobile = isMobileProject(testInfo);

    await openPerfectSecondWithSubMsClock(page);

    // Attempt 1: 10_000.8 ms (99,99%)
    await playSubMsTimedRound(page, testInfo, 10_000.8);
    await expect(page.getByTestId('result-score')).toHaveText('99,99%');
    await expect(page.getByTestId('previous-attempt-comparison')).toHaveCount(0);

    // Attempt 2: 10_000.2 ms (beats Attempt 1 == PB -> ONLY ONE comparison line!)
    await page.evaluate(() => {
      (window as unknown as { __psTestClock: { advance(ms: number): void } }).__psTestClock.advance(350);
    });
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await playSubMsTimedRound(page, testInfo, 10_000.2);
    await expect(page.getByTestId('result-score')).toHaveText('99,99%');
    await expect(page.getByTestId('record-status')).toHaveText('Kỷ lục mới!');
    await expect(page.getByTestId('record-improvement')).toHaveText(
      'Bạn vừa chính xác hơn 0,6 ms.',
    );
    await expect(page.getByTestId('previous-attempt-comparison')).toHaveCount(0);
    await saveProjectScreenshot(page, testInfo, 'near-perfect-g03', {
      fullPage: true,
    });

    // Attempt 3: exact 10_000.0 ms -> 100,00% celebration
    await page.evaluate(() => {
      (window as unknown as { __psTestClock: { advance(ms: number): void } }).__psTestClock.advance(350);
    });
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await playSubMsTimedRound(page, testInfo, 10_000.0);
    await expect(page.getByTestId('result-score')).toHaveText('100,00%');
    await expect(page.getByTestId('perfect-celebration')).toBeVisible();
    await expect(page.getByTestId('deviation-badge')).toContainText(
      'Chính xác 10 giây.',
    );
    await saveProjectScreenshot(page, testInfo, 'exact-100-g03', {
      fullPage: true,
    });

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('FEEDBACK-09: G01 comparison across attempts in percentage points', async ({
    page,
  }, testInfo) => {
    const { pageErrors, consoleErrors } = attachErrorCollectors(page);
    const isMobile = isMobileProject(testInfo);

    await openPerfectCircle(page);

    // Attempt 1: noticeably distorted
    await drawLogicalStroke(
      page,
      isMobile,
      buildLogicalCirclePoints({
        radius: 250,
        steps: 90,
        radiusFn: (deg) => 250 + 28 * Math.sin((deg * 2 * Math.PI) / 180),
      }),
    );
    await expect(page.getByTestId('previous-attempt-comparison')).toHaveCount(0);

    // Attempt 2: smoother circle -> beats Attempt 1 (single comparison line via record-improvement)
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await drawLogicalStroke(
      page,
      isMobile,
      buildLogicalCirclePoints({
        radius: 250,
        steps: 90,
        radiusFn: (deg) => 250 + 10 * Math.sin((deg * 2 * Math.PI) / 180),
      }),
    );
    await expect(page.getByTestId('record-improvement')).toBeVisible();

    // Attempt 3: more distorted -> regressed comparison in percentage points
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await drawLogicalStroke(
      page,
      isMobile,
      buildLogicalCirclePoints({
        radius: 250,
        steps: 90,
        radiusFn: (deg) => 250 + 35 * Math.cos((deg * 3 * Math.PI) / 180),
      }),
    );
    const cmp = page.getByTestId('previous-attempt-comparison');
    await expect(cmp).toHaveAttribute('data-comparison-state', 'REGRESSED');
    await expect(cmp).toContainText('điểm phần trăm');

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('FEEDBACK-10, FEEDBACK-11: G02 comparison across radii (including previous outside radius) and consistent directions', async ({
    page,
  }, testInfo) => {
    const { pageErrors, consoleErrors } = attachErrorCollectors(page);
    const isMobile = isMobileProject(testInfo);

    const [c1, c2] = await installDeterministicSeedSequence(page, [
      [1, 1],
      [2, 999],
    ]);
    await openFindCenter(page);

    // Round 1: click far outside circle (rawError > radius -> normalizedError > 1, 0,00%)
    const farX = c1.centerX > 500 ? 10 : 990;
    const farY = c1.centerY > 500 ? 10 : 990;
    await submitKeyboardSelection(page, farX, farY);
    await expect(page.getByTestId('result-score')).toHaveText('0,00%');

    // Round 2: different radius, offset +1 right and +3 down -> move instruction LEFT 1 and UP 3
    await advanceDeterministicSeed(page);
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await submitKeyboardSelection(page, c2.centerX + 1, c2.centerY + 3);
    await expect(page.getByTestId('record-status')).toHaveText('Kỷ lục mới!');
    await expect(page.getByTestId('record-improvement')).toHaveCount(0);

    // Must display truthful percentage-point comparison (NOT > 100% reduction!)
    const cmp = page.getByTestId('previous-attempt-comparison');
    await expect(cmp).toHaveAttribute('data-comparison-state', 'IMPROVED');
    const cmpText = (await cmp.textContent()) ?? '';
    expect(cmpText).toContain('điểm phần trăm');
    expect(cmpText).not.toContain('186');
    expect(cmpText).not.toContain('100,');

    // OBS-P4-08 explicit frame of reference
    await expect(page.getByTestId('center-correction-hint')).toHaveText(
      'Tâm thật nằm phía trên bên trái điểm bạn chọn.',
    );
    await expect(page.getByTestId('center-move-instruction')).toHaveText(
      'Dịch sang trái 1 đơn vị và lên trên 3 đơn vị.',
    );
    await expect(page.getByTestId('center-result-card')).toContainText(
      'Điểm chọn lệch ngang',
    );
    await expect(page.getByTestId('center-result-card')).toContainText(
      'Điểm chọn lệch dọc',
    );

    await saveProjectScreenshot(page, testInfo, 'g02-outside-and-direction', {
      fullPage: true,
    });

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('FEEDBACK-13, FEEDBACK-14: G03 three consecutive early and late trends', async ({
    page,
  }, testInfo) => {
    const { pageErrors, consoleErrors } = attachErrorCollectors(page);
    const isMobile = isMobileProject(testInfo);

    await openPerfectSecondWithClock(page);

    // 3 early attempts
    await playTimedRound(page, testInfo, 9_800);
    await expect(page.getByTestId('attempt-trend')).toHaveCount(0);
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await playTimedRound(page, testInfo, 9_850);
    await expect(page.getByTestId('attempt-trend')).toHaveCount(0);
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await playTimedRound(page, testInfo, 9_920);
    await expect(page.getByTestId('attempt-trend')).toHaveAttribute(
      'data-trend-kind',
      'all-early',
    );
    await saveProjectScreenshot(page, testInfo, 'trend-early-g03', {
      fullPage: true,
    });

    // 3 late attempts
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await playTimedRound(page, testInfo, 10_200);
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await playTimedRound(page, testInfo, 10_150);
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await playTimedRound(page, testInfo, 10_080);
    await expect(page.getByTestId('attempt-trend')).toHaveAttribute(
      'data-trend-kind',
      'all-late',
    );
    await saveProjectScreenshot(page, testInfo, 'trend-late-g03', {
      fullPage: true,
    });

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('FEEDBACK-15, FEEDBACK-16, FEEDBACK-17: cancellation, invalid attempt, and refresh keep valid previous comparison', async ({
    page,
  }, testInfo) => {
    const { pageErrors, consoleErrors } = attachErrorCollectors(page);
    const isMobile = isMobileProject(testInfo);

    // G01: valid round -> invalid short arc -> valid round
    await openPerfectCircle(page);
    await drawLogicalStroke(
      page,
      isMobile,
      buildLogicalCirclePoints({
        radius: 250,
        steps: 90,
        radiusFn: (deg) => 250 + 18 * Math.sin((deg * 2 * Math.PI) / 180),
      }),
    );
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'COMPLETED',
    );
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await drawLogicalStroke(
      page,
      isMobile,
      buildLogicalCirclePoints({
        radius: 250,
        steps: 30,
        sweepDeg: 100,
        closeExactly: false,
      }),
    );
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'READY',
    );
    await expect(page.getByTestId('active-feedback')).toBeVisible();
    await drawLogicalStroke(
      page,
      isMobile,
      buildLogicalCirclePoints({
        radius: 250,
        steps: 90,
        radiusFn: (deg) => 250 + 30 * Math.cos((deg * 2 * Math.PI) / 180),
      }),
    );
    await expect(page.getByTestId('previous-attempt-comparison')).toHaveAttribute(
      'data-comparison-state',
      'REGRESSED',
    );
    expect(await readPersistedCount(page)).toBe(2);

    // G03: valid round -> cancelled round -> refresh -> valid round still compares accurately
    await openPerfectSecondWithClock(page);
    await playTimedRound(page, testInfo, 10_040);
    // Advance paused monotonic clock past the 300ms double-tap burst window
    // before performing a deliberate Retry tap at the same coordinates.
    await page.clock.fastForward(350);
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await page.getByTestId('active-action-btn').click();
    await page.clock.fastForward(1_200);
    await page.getByTestId('cancel-round-btn').click();
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'CANCELLED',
    );
    await saveProjectScreenshot(page, testInfo, 'cancelled-before-valid-g03', {
      fullPage: true,
    });

    await page.reload();
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'READY',
    );
    await playTimedRound(page, testInfo, 10_070);
    await expect(page.getByTestId('previous-attempt-comparison')).toHaveAttribute(
      'data-comparison-state',
      'REGRESSED',
    );
    await expect(page.getByTestId('previous-attempt-comparison')).toContainText(
      '30 ms',
    );

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('FEEDBACK-18: storage unavailable falls back to memory and still compares attempts cleanly', async ({
    page,
  }, testInfo) => {
    const { pageErrors, consoleErrors } = attachErrorCollectors(page);
    const isMobile = isMobileProject(testInfo);

    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get() {
          throw new DOMException('Blocked by privacy mode', 'SecurityError');
        },
      });
    });

    await openPerfectSecondWithClock(page);
    await playTimedRound(page, testInfo, 10_060);
    await expect(page.getByTestId('previous-attempt-comparison')).toHaveCount(0);

    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await playTimedRound(page, testInfo, 10_090);
    await expect(page.getByTestId('previous-attempt-comparison')).toHaveText(
      /Chệch hơn lượt trước 30 ms\./,
    );

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
