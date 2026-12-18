import { expect, test } from '@playwright/test';
import {
  detectCircleCenterFromCanvas,
  drawStroke,
  generateCirclePoints,
  isMobileProject,
  parseViScore,
  readHistory,
  saveP2041Screenshot,
  simulateVisibilityHidden,
  startPartialStroke,
  tapOrClick,
  tapOrClickLocator,
} from '../helpers/gameplay';

test.describe('Game State & Cancellation Regression Suite', () => {
  test('CANCEL-01: manual cancellation in G01 stays in game and shows cancel UI', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=0');

    await expect(page.locator('.score')).toHaveText('1 nét');
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Hủy lượt' }));

    await expect(page).toHaveURL(/\/prototype\.html\?view=0$/);
    await expect(page.locator('.score')).toHaveText('Lượt chơi đã hủy');
    await expect(page.locator('.score')).not.toContainText('0%');
    await expect(page.locator('.detail')).toHaveAttribute('aria-live', 'polite');
    await expect(page.locator('.detail')).toContainText('Bạn đã hủy lượt chơi này.');
    await expect(page.locator('.detail')).toContainText('Kết quả lượt này không được ghi nhận.');
    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Trang chủ' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sao chép điểm' })).toHaveCount(0);
    expect(await readHistory(page)).toHaveLength(0);

    await saveP2041Screenshot(page, testInfo, 'circle-cancelled');
  });

  test('CANCEL-02: manual cancellation in G02 stays in game and shows cancel UI', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=1');

    await expect(page.locator('.score')).toHaveText('1 chạm');
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Hủy lượt' }));

    await expect(page).toHaveURL(/\/prototype\.html\?view=1$/);
    await expect(page.locator('.score')).toHaveText('Lượt chơi đã hủy');
    await expect(page.locator('.detail')).toContainText('Bạn đã hủy lượt chơi này.');
    await expect(page.locator('.detail')).toContainText('Kết quả lượt này không được ghi nhận.');
    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Trang chủ' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sao chép điểm' })).toHaveCount(0);
    expect(await readHistory(page)).toHaveLength(0);

    await saveP2041Screenshot(page, testInfo, 'center-cancelled');
  });

  test('CANCEL-03: manual cancellation in G03 shows cancel UI and Trang chủ returns home', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=2');

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await expect(page.getByRole('button', { name: 'Dừng' })).toBeVisible();

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Hủy lượt' }));

    await expect(page).toHaveURL(/\/prototype\.html\?view=2$/);
    await expect(page.locator('.score')).toHaveText('Lượt chơi đã hủy');
    await expect(page.locator('.detail')).toContainText('Bạn đã hủy lượt chơi này.');
    await expect(page.locator('.detail')).toContainText('Kết quả lượt này không được ghi nhận.');
    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    const homeBtn = page.getByRole('button', { name: 'Trang chủ' });
    await expect(homeBtn).toBeVisible();
    expect(await readHistory(page)).toHaveLength(0);

    await saveP2041Screenshot(page, testInfo, 'timer-cancelled');

    await tapOrClickLocator(page, isMobile, homeBtn);
    await expect(page).toHaveURL(/\/$/);
    expect(await readHistory(page)).toHaveLength(0);
  });

  test('CANCEL-04: visibilitychange while drawing G01 cancels round and ignores late pointerup', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=0');

    const canvas = page.locator('.art canvas');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();

    const partialPoints = generateCirclePoints(box!, {
      radiusRatio: 0.32,
      steps: 60,
      sweepRad: Math.PI,
    });
    const activeStroke = await startPartialStroke(page, isMobile, partialPoints);

    await simulateVisibilityHidden(page);

    await expect(page).toHaveURL(/\/prototype\.html\?view=0$/);
    await expect(page.locator('.score')).toHaveText('Lượt chơi đã hủy');
    await expect(page.locator('.detail')).toContainText(
      'Lượt chơi đã bị hủy vì bạn chuyển sang tab khác.',
    );
    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();

    // Release pointer after cancellation; must not finish or record score
    await activeStroke.release();
    await expect(page.locator('.score')).toHaveText('Lượt chơi đã hủy');
    await expect(page.getByRole('button', { name: 'Sao chép điểm' })).toHaveCount(0);
    expect(await readHistory(page)).toHaveLength(0);
  });

  test('CANCEL-05: visibilitychange while G03 is running cancels round', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=2');

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await expect(page.getByRole('button', { name: 'Dừng' })).toBeVisible();

    await simulateVisibilityHidden(page);

    await expect(page).toHaveURL(/\/prototype\.html\?view=2$/);
    await expect(page.locator('.score')).toHaveText('Lượt chơi đã hủy');
    await expect(page.locator('.detail')).toContainText(
      'Lượt chơi đã bị hủy vì bạn chuyển sang tab khác.',
    );
    await expect(page.locator('.detail')).toContainText('Kết quả lượt này không được ghi nhận.');
    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Trang chủ' })).toBeVisible();
    expect(await readHistory(page)).toHaveLength(0);

    await saveP2041Screenshot(page, testInfo, 'visibility-cancelled');
  });

  test('CANCEL-06: visibilitychange while G03 is READY does not cancel', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=2');

    await expect(page.locator('.score')).toHaveText('10 s');
    await expect(page.getByRole('button', { name: 'Bắt đầu' })).toBeVisible();

    await simulateVisibilityHidden(page);

    await expect(page).toHaveURL(/\/prototype\.html\?view=2$/);
    await expect(page.locator('.score')).toHaveText('10 s');
    await expect(page.getByRole('button', { name: 'Bắt đầu' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Hủy lượt' })).toBeVisible();
    await expect(page.locator('.score')).not.toHaveText('Lượt chơi đã hủy');

    // Also verify G01 in READY state is not auto-cancelled by visibilitychange
    await page.goto('/prototype.html?view=0');
    await expect(page.locator('.score')).toHaveText('1 nét');
    await simulateVisibilityHidden(page);
    await expect(page.locator('.score')).toHaveText('1 nét');
    await expect(page.getByRole('button', { name: 'Hủy lượt' })).toBeVisible();
    expect(isMobile).toBe(testInfo.project.name === 'mobile-chromium');
  });

  test('CANCEL-07: visibilitychange after completing a round preserves result', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.clock.install({ time: 1_700_000_000_000 });
    await page.clock.pauseAt(1_700_000_000_000);
    await page.goto('/prototype.html?view=2');

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await page.clock.fastForward(10_040);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Dừng' }));

    await expect(page.getByRole('button', { name: 'Sao chép điểm' })).toBeVisible();
    const scoreBefore = (await page.locator('.score').textContent()) ?? '';
    const detailBefore = (await page.locator('.detail').textContent()) ?? '';
    expect(parseViScore(scoreBefore)).toBeGreaterThan(99);

    await simulateVisibilityHidden(page);

    await expect(page.locator('.score')).toHaveText(scoreBefore);
    await expect(page.locator('.detail')).toHaveText(detailBefore);
    await expect(page.getByRole('button', { name: 'Sao chép điểm' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    expect(await readHistory(page)).toHaveLength(1);

    await saveP2041Screenshot(page, testInfo, 'completed-after-visibility');
  });

  test('CANCEL-08: retry after cancellation works normally', async ({ page }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.clock.install();
    await page.goto('/prototype.html?view=2');

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Hủy lượt' }));
    await expect(page.locator('.score')).toHaveText('Lượt chơi đã hủy');

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thử lại' }));
    await expect(page.locator('.score')).toHaveText('10 s');
    await expect(page.getByRole('button', { name: 'Bắt đầu' })).toBeVisible();
    await expect(page.locator('.detail')).toHaveText(
      'Bấm Bắt đầu. Tự đếm 10 giây rồi bấm Dừng.',
    );
    expect(await readHistory(page)).toHaveLength(0);

    await saveP2041Screenshot(page, testInfo, 'retry-after-cancel');

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await page.clock.fastForward(10_050);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Dừng' }));
    await expect(page.getByRole('button', { name: 'Sao chép điểm' })).toBeVisible();
    expect(parseViScore((await page.locator('.score').textContent()) ?? '')).toBeGreaterThan(95);
    expect(await readHistory(page)).toHaveLength(1);

    // Also verify G01 retry after cancel clears old stroke and allows valid drawing
    await page.goto('/prototype.html?view=0');
    const canvas = page.locator('.art canvas');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    const partial = await startPartialStroke(
      page,
      isMobile,
      generateCirclePoints(box!, { radiusRatio: 0.32, steps: 40, sweepRad: Math.PI / 2 }),
    );
    await simulateVisibilityHidden(page);
    await partial.release();
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thử lại' }));
    await expect(page.locator('.score')).toHaveText('1 nét');
    await drawStroke(
      page,
      isMobile,
      generateCirclePoints(box!, { radiusRatio: 0.32, steps: 120 }),
    );
    await expect(page.getByRole('button', { name: 'Sao chép điểm' })).toBeVisible();
    expect(await readHistory(page)).toHaveLength(2);
  });

  test('CANCEL-09: personal best is not overwritten after cancellation', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=1');

    const canvas = page.locator('.art canvas');
    const detected = await detectCircleCenterFromCanvas(canvas);
    await tapOrClick(page, isMobile, detected.centerCss.x + 1, detected.centerCss.y + 1);
    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();

    const bestText = (await page.locator('.best b').textContent()) ?? '';
    expect(parseViScore(bestText)).toBeGreaterThan(90);

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thử lại' }));
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Hủy lượt' }));
    await expect(page.locator('.score')).toHaveText('Lượt chơi đã hủy');
    await expect(page.locator('.best b')).toHaveText(bestText);
    expect(await readHistory(page)).toHaveLength(1);

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thử lại' }));
    await simulateVisibilityHidden(page);
    await expect(page.locator('.score')).toHaveText('Lượt chơi đã hủy');
    await expect(page.locator('.best b')).toHaveText(bestText);
    expect(await readHistory(page)).toHaveLength(1);

    await page.goto('/prototype.html?view=best');
    await expect(page.locator('.sheet .row').nth(1).locator('b')).toHaveText(bestText);
  });

  test('CANCEL-10: repeated cancellations do not duplicate history or listeners', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.clock.install();
    await page.goto('/prototype.html?view=2');

    // Cycle 1: manual cancel
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Hủy lượt' }));
    // Trigger visibilitychange while already CANCELLED (must be no-op)
    await simulateVisibilityHidden(page);
    await expect(page.locator('.detail')).toContainText('Bạn đã hủy lượt chơi này.');

    // Cycle 2: retry then visibility cancel
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thử lại' }));
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await simulateVisibilityHidden(page);
    await expect(page.locator('.detail')).toContainText(
      'Lượt chơi đã bị hủy vì bạn chuyển sang tab khác.',
    );

    // Cycle 3: retry then manual cancel
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thử lại' }));
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Hủy lượt' }));

    await expect(page.locator('.actions button')).toHaveCount(2);
    expect(await readHistory(page)).toHaveLength(0);

    // Complete one valid round afterward and verify only 1 entry is written
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thử lại' }));
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await page.clock.fastForward(10_100);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Dừng' }));
    await expect(page.getByRole('button', { name: 'Sao chép điểm' })).toBeVisible();
    expect(await readHistory(page)).toHaveLength(1);
  });

  test('CANCEL-11: visibilitychange while G02 is accepting input cancels round', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=1');

    const canvas = page.locator('.art canvas');
    const detected = await detectCircleCenterFromCanvas(canvas);

    await simulateVisibilityHidden(page);

    await expect(page).toHaveURL(/\/prototype\.html\?view=1$/);
    await expect(page.locator('.score')).toHaveText('Lượt chơi đã hủy');
    await expect(page.locator('.detail')).toContainText(
      'Lượt chơi đã bị hủy vì bạn chuyển sang tab khác.',
    );
    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();

    // Tapping/clicking canvas after cancellation must not record a score
    await tapOrClick(page, isMobile, detected.centerCss.x, detected.centerCss.y);
    await expect(page.locator('.score')).toHaveText('Lượt chơi đã hủy');
    expect(await readHistory(page)).toHaveLength(0);
  });

  test('CANCEL-12: pointercancel while drawing G01 triggers POINTER_CANCELLED', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=0');

    const canvas = page.locator('.art canvas');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();

    const partialPoints = generateCirclePoints(box!, {
      radiusRatio: 0.32,
      steps: 50,
      sweepRad: Math.PI * 0.75,
    });
    const activeStroke = await startPartialStroke(page, isMobile, partialPoints);
    await activeStroke.cancel();

    await expect(page).toHaveURL(/\/prototype\.html\?view=0$/);
    await expect(page.locator('.score')).toHaveText('Lượt chơi đã hủy');
    await expect(page.locator('.detail')).toContainText('Thao tác của bạn đã bị gián đoạn.');
    await expect(page.locator('.detail')).toContainText('Kết quả lượt này không được ghi nhận.');
    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Trang chủ' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sao chép điểm' })).toHaveCount(0);
    expect(await readHistory(page)).toHaveLength(0);
  });
});
