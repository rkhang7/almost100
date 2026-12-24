import { expect, test } from '@playwright/test';
import { isMobileProject, parseViScore, tapOrClickLocator } from '../helpers/gameplay';
import { waitForAnimationFrames } from '../helpers/interaction';
import {
  GAME_ROUTE,
  openPerfectSecondWithClock,
  openPerfectSecondWithSubMsClock,
  playSubMsTimedRound,
  playTimedRound,
  saveP303Screenshot,
} from './helpers';

test.describe('Perfect Second Gameplay E2E', () => {
  test('PS-E2E-01: real route loads in READY state with target 10,000 s and zero errors', async ({
    page,
  }, testInfo) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto(GAME_ROUTE);

    await expect(page).toHaveTitle(/Đếm 10 giây/);
    await expect(page.getByRole('heading', { level: 1, name: 'Đếm 10 giây' })).toBeVisible();
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');
    await expect(page.getByTestId('active-status-label')).toHaveText('10,000 s');
    await expect(page.getByTestId('timer-surface')).toContainText('10,000 s');
    await expect(page.getByRole('button', { name: 'Bắt đầu' })).toBeVisible();
    await expect(page.getByTestId('personal-best-value')).toHaveText('—');

    // Does not auto-start across rendered frames
    await waitForAnimationFrames(page, 3);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');

    await saveP303Screenshot(page, testInfo, 'timer-ready');

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  // Independent real-time smoke test (no page.clock)
  test('PS-E2E-02: real-time smoke test hides running timer during PLAYING and produces valid early result', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto(GAME_ROUTE);

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');
    await expect(page.getByTestId('active-status-label')).toHaveText('•••');
    await expect(page.getByRole('button', { name: 'Dừng' })).toBeVisible();

    const surface = page.getByTestId('timer-surface');
    await expect(surface).toContainText('?');
    await expect(surface).toContainText('Đang ẩn đồng hồ');
    const ariaLabel = (await surface.getAttribute('aria-label')) ?? '';
    expect(ariaLabel).not.toMatch(/\d+[.,]\d+\s*s/);
    await expect(page.locator('progress, [role="progressbar"]')).toHaveCount(0);

    await saveP303Screenshot(page, testInfo, 'timer-playing');

    await page.waitForTimeout(350);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Dừng' }));

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('deviation-badge')).toContainText('Sớm');
    const score = parseViScore((await page.getByTestId('result-score').textContent()) ?? '');
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThan(35);
  });

  test('PS-E2E-03: stopping early at 9963 ms yields 99,63% and early feedback (Playwright Clock)', async ({
    page,
  }, testInfo) => {
    await openPerfectSecondWithClock(page);
    await playTimedRound(page, testInfo, 9_963);

    await expect(page.getByTestId('result-score')).toHaveText('99,63%');
    await expect(page.getByTestId('measured-elapsed')).toHaveText('9,963 s');
    await expect(page.getByTestId('deviation-badge')).toContainText('Sớm 37 ms');
    await expect(page.getByTestId('deviation-badge')).toHaveAttribute('data-direction', 'early');
    await expect(page.getByTestId('result-summary')).toHaveText('Suýt nữa thì hoàn hảo!');

    await saveP303Screenshot(page, testInfo, 'timer-early');
  });

  test('PS-E2E-04: stopping late at 10037 ms yields 99,63% and late feedback (Playwright Clock)', async ({
    page,
  }, testInfo) => {
    await openPerfectSecondWithClock(page);
    await playTimedRound(page, testInfo, 10_037);

    await expect(page.getByTestId('result-score')).toHaveText('99,63%');
    await expect(page.getByTestId('measured-elapsed')).toHaveText('10,037 s');
    await expect(page.getByTestId('deviation-badge')).toContainText('Muộn 37 ms');
    await expect(page.getByTestId('deviation-badge')).toHaveAttribute('data-direction', 'late');
    await expect(page.getByTestId('result-summary')).toHaveText('Suýt nữa thì hoàn hảo!');

    await saveP303Screenshot(page, testInfo, 'timer-late');
  });

  test('PS-E2E-05: tiny non-zero error 9999.9 ms shows 99,99% and approximate seconds (Sub-ms Clock)', async ({
    page,
  }, testInfo) => {
    await openPerfectSecondWithSubMsClock(page);
    await playSubMsTimedRound(page, testInfo, 9_999.9);

    await expect(page.getByTestId('result-score')).toHaveText('99,99%');
    await expect(page.getByTestId('measured-elapsed')).toHaveText('≈ 10,000 s');
    await expect(page.getByTestId('deviation-badge')).toContainText('Sớm 0,1 ms');
    await expect(page.getByTestId('result-summary')).toHaveText(
      'Chỉ thiếu chưa đầy 1 mili giây!',
    );

    await saveP303Screenshot(page, testInfo, 'timer-near-perfect');
  });

  test('PS-E2E-06: exact 10000 ms awards 100,00% celebration without blocking retry (Playwright Clock)', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectSecondWithClock(page);
    await playTimedRound(page, testInfo, 10_000);

    await expect(page.getByTestId('result-score')).toHaveText('100,00%');
    await expect(page.getByTestId('measured-elapsed')).toHaveText('10,000 s');
    await expect(page.getByTestId('deviation-badge')).toContainText('Chính xác 10 giây.');
    await expect(page.getByTestId('result-summary')).toHaveText('Hoàn hảo tuyệt đối!');
    await expect(page.getByTestId('perfect-celebration')).toBeVisible();

    await saveP303Screenshot(page, testInfo, 'timer-perfect');

    // Retry must be immediately usable while celebration is displayed
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Chơi lại' }));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');
    await expect(page.getByTestId('personal-best-value')).toHaveText('100,00%');
  });

  test('PS-E2E-07: pointerdown hold and release does not double-activate or mismeasure duration', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectSecondWithClock(page);

    const startBtn = page.getByTestId('active-action-btn');
    const box = await startBtn.boundingBox();
    expect(box).not.toBeNull();
    const cx = box!.x + box!.width / 2;
    const cy = box!.y + box!.height / 2;

    if (isMobile) {
      // Genuine touch start/stop
      await tapOrClickLocator(page, true, startBtn);
      await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');
      await page.clock.fastForward(10_000);
      await tapOrClickLocator(page, true, page.getByTestId('active-action-btn'));
    } else {
      // Hold mouse down for 500ms after pointerdown start, release, then stop at 10000ms total
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');
      await page.clock.fastForward(500);
      await page.mouse.up();
      // Releasing pointerup/click must NOT stop the round!
      await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');

      await page.clock.fastForward(9_500);
      await page.mouse.down();
    }

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('result-score')).toHaveText('100,00%');
  });
});
