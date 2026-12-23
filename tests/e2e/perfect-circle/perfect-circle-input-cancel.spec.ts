import { expect, test } from '@playwright/test';
import {
  isMobileProject,
  simulateVisibilityHidden,
  tapOrClickLocator,
} from '../helpers/gameplay';
import {
  buildLogicalCirclePoints,
  drawLogicalStroke,
  openPerfectCircle,
  saveP305Screenshot,
  startPartialLogicalStroke,
} from './helpers';

test.describe('Perfect Circle Invalid Strokes & Cancellation E2E', () => {
  test('PC-E2E-10: invalid small radius stays in READY with Vietnamese feedback and saves nothing', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectCircle(page);

    await drawLogicalStroke(page, isMobile, buildLogicalCirclePoints({ radius: 90, steps: 60 }));

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');
    await expect(page.getByTestId('active-feedback')).toHaveText(
      'Bạn bắt đầu hơi gần tâm. Hãy vẽ vòng lớn hơn.',
    );
    await expect(page.getByTestId('result-score')).toHaveCount(0);
    const v2 = await page.evaluate(() => window.localStorage.getItem('almost100.playful.v2'));
    expect(v2).toBeNull();

    await saveP305Screenshot(page, testInfo, 'circle-invalid-small');
  });

  test('PC-E2E-11: invalid large radius rejected with Vietnamese feedback', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectCircle(page);

    await drawLogicalStroke(page, isMobile, buildLogicalCirclePoints({ radius: 460, steps: 60 }));

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');
    await expect(page.getByTestId('active-feedback')).toHaveText('Bạn bắt đầu quá xa tâm.');
    const v2 = await page.evaluate(() => window.localStorage.getItem('almost100.playful.v2'));
    expect(v2).toBeNull();
  });

  test('PC-E2E-12: straight line crossing center rejected safely', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectCircle(page);

    const line = Array.from({ length: 40 }, (_, i) => ({
      x: 200 + (600 * i) / 39,
      y: 500,
    }));
    await drawLogicalStroke(page, isMobile, line);

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');
    await expect(page.getByTestId('active-feedback')).toHaveText(
      'Đừng để nét vẽ đi xuyên qua tâm.',
    );
    const v2 = await page.evaluate(() => window.localStorage.getItem('almost100.playful.v2'));
    expect(v2).toBeNull();
  });

  test('PC-E2E-13: incomplete arc rejected with specific message and allows immediate valid retry', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectCircle(page);

    const arc = buildLogicalCirclePoints({ radius: 260, steps: 50, sweepDeg: 180 });
    await drawLogicalStroke(page, isMobile, arc);

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');
    await expect(page.getByTestId('active-feedback')).toHaveText(
      'Hãy vẽ đủ một vòng quanh chấm giữa.',
    );
    await saveP305Screenshot(page, testInfo, 'circle-invalid-incomplete');

    // Immediate valid retry without refreshing
    await drawLogicalStroke(page, isMobile, buildLogicalCirclePoints({ radius: 260, steps: 90 }));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
  });

  test('PC-E2E-14: double loop rejected with specific message', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectCircle(page);

    const twoLoops = buildLogicalCirclePoints({ radius: 260, steps: 160, sweepDeg: 720 });
    await drawLogicalStroke(page, isMobile, twoLoops);

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');
    await expect(page.getByTestId('active-feedback')).toHaveText('Chỉ vẽ một vòng thôi nhé!');
    await saveP305Screenshot(page, testInfo, 'circle-invalid-double-loop');
  });

  test('PC-E2E-15: user cancellation shows CancelledPanel without saving', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectCircle(page);

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Hủy lượt' }));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'CANCELLED');
    await expect(page.getByTestId('cancelled-heading')).toHaveText('Lượt chơi đã hủy');
    await saveP305Screenshot(page, testInfo, 'circle-cancelled');

    const v2 = await page.evaluate(() => window.localStorage.getItem('almost100.playful.v2'));
    expect(v2).toBeNull();
  });

  test('PC-E2E-16: pointercancel cancels active stroke without saving', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectCircle(page);

    const partial = buildLogicalCirclePoints({ radius: 260, steps: 40, sweepDeg: 180 });
    const handle = await startPartialLogicalStroke(page, isMobile, partial);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');

    await handle.cancel();
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'CANCELLED');
    await expect(page.getByTestId('cancelled-detail')).toContainText(
      'Thao tác của bạn đã bị gián đoạn.',
    );
    const v2 = await page.evaluate(() => window.localStorage.getItem('almost100.playful.v2'));
    expect(v2).toBeNull();
  });

  test('PC-E2E-17: visibilitychange cancels PLAYING stroke and preserves COMPLETED result', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectCircle(page);

    const partial = buildLogicalCirclePoints({ radius: 260, steps: 40, sweepDeg: 150 });
    const handle = await startPartialLogicalStroke(page, isMobile, partial);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');

    await simulateVisibilityHidden(page);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'CANCELLED');
    await handle.finish();

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thử lại' }));
    await drawLogicalStroke(page, isMobile, buildLogicalCirclePoints({ radius: 260, steps: 90 }));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    const score = await page.getByTestId('result-score').textContent();

    await simulateVisibilityHidden(page);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('result-score')).toHaveText(score ?? '');
  });

  test('PC-E2E-18: secondary pointer interference does not interrupt primary stroke', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openPerfectCircle(page);

    const canvas = page.getByTestId('game-canvas');
    const firstHalf = buildLogicalCirclePoints({ radius: 260, steps: 50, sweepDeg: 180 });
    const handle = await startPartialLogicalStroke(page, isMobile, firstHalf);

    // Dispatch secondary pointerdown/pointerup interference
    await canvas.dispatchEvent('pointerdown', {
      bubbles: true,
      isPrimary: false,
      pointerId: 99,
      pointerType: 'touch',
      clientX: 40,
      clientY: 40,
    });
    await canvas.dispatchEvent('pointerup', {
      bubbles: true,
      isPrimary: false,
      pointerId: 99,
      pointerType: 'touch',
      clientX: 40,
      clientY: 40,
    });
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');

    await handle.cancel();
  });
});
