import { expect, test } from '@playwright/test';
import { isMobileProject, parseViScore, tapOrClickLocator } from '../helpers/gameplay';
import {
  buildLogicalCirclePoints,
  drawLogicalStroke,
  openPerfectCircle,
  saveP305Screenshot,
  startPartialLogicalStroke,
} from './helpers';

test.describe('Perfect Circle Gameplay E2E', () => {
  test('PC-E2E-01: real route loads in READY state with clean board and zero console errors', async ({
    page,
  }, testInfo) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await openPerfectCircle(page);

    await expect(page).toHaveTitle(/Vẽ vòng tròn/);
    await expect(page.getByRole('heading', { level: 1, name: 'Vẽ vòng tròn' })).toBeVisible();
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');
    await expect(page.getByTestId('active-status-label')).toHaveText('1 nét');
    await expect(page.getByText('Bạn có thể vẽ một vòng tròn hoàn hảo?')).toBeVisible();
    await expect(page.getByTestId('personal-best-value')).toHaveText('—');

    await saveP305Screenshot(page, testInfo, 'circle-ready');
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('PC-E2E-02: live stroke drawing enters PLAYING without reference hints or live score', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectCircle(page);

    const partial = buildLogicalCirclePoints({ radius: 260, steps: 45, sweepDeg: 200 });
    const handle = await startPartialLogicalStroke(page, isMobile, partial);

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');
    await expect(page.getByTestId('active-status-label')).toHaveText('•••');
    await expect(page.getByTestId('result-score')).toHaveCount(0);

    await saveP305Screenshot(page, testInfo, 'circle-drawing');

    await handle.cancel();
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'CANCELLED');
  });

  test('PC-E2E-03: valid clockwise circle completes with reference circle, score, legend, and details', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectCircle(page);

    const pts = buildLogicalCirclePoints({ radius: 260, steps: 96, clockwise: true });
    await drawLogicalStroke(page, isMobile, pts);

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    const score = parseViScore((await page.getByTestId('result-score').textContent()) ?? '');
    expect(score).toBeGreaterThan(95);
    await expect(page.getByTestId('circle-result-card')).toBeVisible();
    await expect(page.getByTestId('circle-result-card')).toContainText('Nét vẽ');
    await expect(page.getByTestId('circle-result-card')).toContainText('Vòng chuẩn');

    // Expand details and verify technical metrics
    const details = page.getByTestId('circle-deviation-details');
    await expect(details).toBeVisible();
    await details.locator('summary').click();
    await expect(page.getByTestId('circle-radius-value')).toBeVisible();
    await expect(page.getByTestId('circle-rms-value')).toBeVisible();
    await expect(page.getByTestId('circle-gap-value')).toBeVisible();
    await expect(page.getByTestId('circle-sample-count')).toBeVisible();
    await expect(page.getByTestId('circle-occupied-bins')).toBeVisible();

    await saveP305Screenshot(page, testInfo, 'circle-completed');
  });

  test('PC-E2E-04: counterclockwise circle completes symmetrically', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectCircle(page);

    const pts = buildLogicalCirclePoints({ radius: 250, steps: 96, clockwise: false });
    await drawLogicalStroke(page, isMobile, pts);

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    const score = parseViScore((await page.getByTestId('result-score').textContent()) ?? '');
    expect(score).toBeGreaterThan(95);
  });

  test('PC-E2E-05: near-perfect circle shows high score (<= 99,99%) without false perfection', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectCircle(page);

    const pts = buildLogicalCirclePoints({
      radius: 260,
      steps: 120,
      radiusFn: (deg) => 260 + 1.5 * Math.sin((deg * Math.PI) / 180),
    });
    await drawLogicalStroke(page, isMobile, pts);

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    const score = parseViScore((await page.getByTestId('result-score').textContent()) ?? '');
    expect(score).toBeGreaterThan(99);
    expect(score).toBeLessThanOrEqual(99.99);

    await saveP305Screenshot(page, testInfo, 'circle-near-perfect');
  });

  test('PC-E2E-06: distorted ellipse yields lower valid score and highlights worst deviation', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectCircle(page);

    const pts = Array.from({ length: 121 }, (_, i) => {
      const rad = (Math.PI * 2 * i) / 120;
      return {
        x: 500 + Math.cos(rad) * 230,
        y: 500 + Math.sin(rad) * 320,
      };
    });
    await drawLogicalStroke(page, isMobile, pts);

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    const score = parseViScore((await page.getByTestId('result-score').textContent()) ?? '');
    expect(score).toBeGreaterThan(40);
    expect(score).toBeLessThan(90);
    await expect(page.getByTestId('circle-result-card')).toContainText('Lệch nhiều nhất');

    await saveP305Screenshot(page, testInfo, 'circle-distorted');
  });

  test('PC-E2E-07: visible closure gap indicator when endpoints are separated', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectCircle(page);

    const pts = buildLogicalCirclePoints({
      radius: 260,
      steps: 100,
      sweepDeg: 348,
      closeExactly: false,
    });
    await drawLogicalStroke(page, isMobile, pts);

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('circle-result-card')).toContainText('Khe hở');
    await expect(page.getByTestId('circle-result-card')).toContainText('Bắt đầu');
    await expect(page.getByTestId('circle-result-card')).toContainText('Kết thúc');

    await saveP305Screenshot(page, testInfo, 'circle-closure-gap');
  });

  test('PC-E2E-08: worst deviation bump at top reports outward top feedback', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectCircle(page);

    const pts = buildLogicalCirclePoints({
      radius: 250,
      steps: 120,
      radiusFn: (deg) => {
        const diff = Math.abs((((deg - 270 + 540) % 360) - 180));
        return diff < 25 ? 250 + 55 * Math.cos((diff / 25) * (Math.PI / 2)) : 250;
      },
    });
    await drawLogicalStroke(page, isMobile, pts);

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('circle-result-card')).toContainText('phía trên');
    await expect(page.getByTestId('circle-result-card')).toContainText('lệch ra ngoài');

    await saveP305Screenshot(page, testInfo, 'circle-worst-deviation');
  });

  test('PC-E2E-09: retry clears reference circle, markers, and preserves personal best', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectCircle(page);

    await drawLogicalStroke(page, isMobile, buildLogicalCirclePoints({ radius: 260, steps: 90 }));
    const firstBest = (await page.getByTestId('personal-best-value').textContent()) ?? '';
    expect(firstBest).not.toBe('—');

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Chơi lại' }));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');
    await expect(page.getByTestId('circle-result-card')).toHaveCount(0);
    await expect(page.getByTestId('personal-best-value')).toHaveText(firstBest);
  });
});
