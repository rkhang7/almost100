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
  saveAfterScreenshot,
} from './helpers';

test.describe('Result Panel Game Accuracy, OBS-P4-07 & Safety (P4-02.2)', () => {
  test('RESULT-09, RESULT-10: G01 directional explanation and tiny non-zero error formatting without −<', async ({
    page,
  }, testInfo) => {
    const { pageErrors, consoleErrors } = attachErrorCollectors(page);
    const isMobile = isMobileProject(testInfo);

    await openPerfectCircle(page);
    const pts = buildLogicalCirclePoints({
      radius: 260,
      steps: 120,
      radiusFn: (deg) => 260 + 0.005 * Math.sin((deg * Math.PI) / 180),
    });
    await drawLogicalStroke(page, isMobile, pts);
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'COMPLETED',
    );

    const summary = page.getByTestId('circle-result-card');
    await expect(summary).toContainText('RMS');
    await expect(page.getByTestId('result-score')).not.toHaveText('100,00%');

    await page.getByTestId('circle-deviation-details').locator('summary').click();
    const maxDevText =
      (await page.getByTestId('circle-max-dev-value').textContent()) ?? '';
    expect(maxDevText).not.toContain('−<');
    expect(maxDevText).toMatch(/Lõm vào trong|Lệch ra ngoài/);

    await saveAfterScreenshot(page, testInfo, 'g01-near-perfect', {
      fullPage: true,
    });
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('RESULT-11, RESULT-12: G02 correction direction points toward target and exact center omits direction', async ({
    page,
  }, testInfo) => {
    const { pageErrors, consoleErrors } = attachErrorCollectors(page);
    const isMobile = isMobileProject(testInfo);

    const [c1, c2] = await installDeterministicSeedSequence(page, [
      [42, 42],
      [99, 77],
    ]);
    await openFindCenter(page);

    // Select 3 units right and 4 units below true center -> true center is ABOVE LEFT
    await submitKeyboardSelection(page, c1.centerX + 3, c1.centerY + 4);
    await expect(page.getByTestId('center-correction-hint')).toHaveText(
      'Tâm thật nằm phía trên bên trái điểm bạn chọn.',
    );

    // Advance seed, retry, and select EXACT center
    await advanceDeterministicSeed(page);
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await submitKeyboardSelection(page, c2.centerX, c2.centerY);
    await expect(page.getByTestId('result-score')).toHaveText('100,00%');
    await expect(page.getByTestId('perfect-celebration')).toBeVisible();
    await expect(page.getByTestId('center-correction-hint')).toContainText(
      'trùng khớp tuyệt đối',
    );
    await expect(page.getByTestId('center-correction-hint')).not.toContainText(
      'bên trái',
    );
    await expect(page.getByTestId('center-correction-hint')).not.toContainText(
      'bên phải',
    );

    await saveAfterScreenshot(page, testInfo, 'g02-exact-100', {
      fullPage: true,
    });
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('RESULT-13: G02 does not display misleading improvement percentage above 100%', async ({
    page,
  }) => {
    const [c1, c2] = await installDeterministicSeedSequence(page, [
      [1, 1],
      [2, 999],
    ]);
    await openFindCenter(page);

    // Click far outside the circle so rawError > radius (normalizedError > 1)
    const cornerX = c1.centerX > 500 ? 10 : 990;
    const cornerY = c1.centerY > 500 ? 10 : 990;
    await submitKeyboardSelection(page, cornerX, cornerY);
    await expect(page.getByTestId('result-score')).toHaveText('0,00%');

    // Advance to a different-radius circle and hit 1 unit off -> gain would exceed 100%
    await page.evaluate(() => {
      (window as unknown as { __fcAdvanceSeed?: () => void }).__fcAdvanceSeed?.();
    });
    await page.getByTestId('retry-btn').click();
    await submitKeyboardSelection(page, c2.centerX + 1, c2.centerY);
    await expect(page.getByTestId('record-status')).toHaveText('Kỷ lục mới!');
    await expect(page.getByTestId('record-improvement')).toHaveCount(0);
  });

  test('RESULT-14, RESULT-15, RESULT-16, RESULT-17: G03 early, late, exact 100%, and tiny non-zero deviation', async ({
    page,
  }, testInfo) => {
    const { pageErrors, consoleErrors } = attachErrorCollectors(page);
    const isMobile = isMobileProject(testInfo);

    await openPerfectSecondWithClock(page);

    // Early 12 ms
    await playTimedRound(page, testInfo, 9_988);
    await expect(page.getByTestId('result-score')).toHaveText('99,88%');
    await expect(page.getByTestId('deviation-badge')).toContainText('Sớm 12 ms');
    await expect(page.getByTestId('deviation-badge')).toHaveAttribute(
      'data-direction',
      'early',
    );
    await expect(page.getByTestId('measured-elapsed')).toHaveText('9,988 s');

    // Late 37 ms
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await playTimedRound(page, testInfo, 10_037);
    await expect(page.getByTestId('result-score')).toHaveText('99,63%');
    await expect(page.getByTestId('deviation-badge')).toContainText('Muộn 37 ms');
    await expect(page.getByTestId('deviation-badge')).toHaveAttribute(
      'data-direction',
      'late',
    );

    // Exact 100%
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await playTimedRound(page, testInfo, 10_000);
    await expect(page.getByTestId('result-score')).toHaveText('100,00%');
    await expect(page.getByTestId('measured-elapsed')).toHaveText('10,000 s');
    await expect(page.getByTestId('deviation-badge')).toContainText(
      'Chính xác 10 giây.',
    );
    await expect(page.getByTestId('perfect-celebration')).toBeVisible();
    await saveAfterScreenshot(page, testInfo, 'g03-exact-100', {
      fullPage: true,
    });

    // Tiny non-zero 0.1 ms
    await openPerfectSecondWithSubMsClock(page);
    await playSubMsTimedRound(page, testInfo, 9_999.9);
    await expect(page.getByTestId('result-score')).toHaveText('99,99%');
    await expect(page.getByTestId('measured-elapsed')).toHaveText('≈ 10,000 s');
    await expect(page.getByTestId('deviation-badge')).toContainText('Sớm 0,1 ms');
    await saveAfterScreenshot(page, testInfo, 'g03-near-perfect', {
      fullPage: true,
    });

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('RESULT-24, RESULT-25, RESULT-26, RESULT-29: OBS-P4-07 rapid Stop double-click, no duplicate persistence, immediate single-click retry, no hidden answers while playing', async ({
    page,
  }) => {
    await openPerfectSecondWithClock(page);

    // Start round
    await page.getByTestId('active-action-btn').click();
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'PLAYING',
    );

    // RESULT-29: no hidden elapsed/timing answers while playing
    await expect(page.getByTestId('timer-surface')).toContainText('?');
    await expect(page.getByTestId('timing-deviation')).toHaveCount(0);
    await expect(page.getByTestId('result-score')).toHaveCount(0);

    await page.clock.fastForward(10_037);
    const stopBtn = page.getByTestId('active-action-btn');
    const stopBox = await stopBtn.boundingBox();
    expect(stopBox).not.toBeNull();
    const cx = stopBox!.x + stopBox!.width / 2;
    const cy = stopBox!.y + stopBox!.height / 2;

    // RESULT-25: double activation at the exact Stop screen coordinates
    await page.mouse.dblclick(cx, cy, { delay: 30 });
    await page.clock.runFor(40);

    // Must remain on COMPLETED (no accidental Retry) and persist exactly 1 result
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'COMPLETED',
    );
    expect(await readPersistedCount(page)).toBe(1);

    // Also verify rapid Stop coordinates via mouse click do not create duplicate entries
    // RESULT-26: deliberate single-click Retry works immediately (no cooldown)
    await page.getByTestId('retry-btn').click();
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'READY',
    );
    expect(await readPersistedCount(page)).toBe(1);
  });

  test('RESULT-27, RESULT-28: cancelled and invalid rounds do not persist or show ResultPanel', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);

    // Invalid short arc in G01 (run before pausing clock for G03)
    await openPerfectCircle(page);
    const shortArc = buildLogicalCirclePoints({
      radius: 260,
      steps: 30,
      sweepDeg: 100,
      closeExactly: false,
    });
    await drawLogicalStroke(page, isMobile, shortArc);
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'READY',
    );
    await expect(page.getByTestId('active-feedback')).toBeVisible();
    await expect(page.getByTestId('result-panel')).toHaveCount(0);
    expect(await readPersistedCount(page)).toBe(0);

    // Cancelled round in G03
    await openPerfectSecondWithClock(page);
    await page.getByTestId('active-action-btn').click();
    await page.clock.fastForward(1_200);
    await page.getByTestId('cancel-round-btn').click();
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'CANCELLED',
    );
    await expect(page.getByTestId('result-panel')).toHaveCount(0);
    expect(await readPersistedCount(page)).toBe(0);
  });
});
