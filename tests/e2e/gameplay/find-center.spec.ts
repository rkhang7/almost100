import { expect, test } from '@playwright/test';
import {
  detectCircleCenterFromCanvas,
  isMobileProject,
  parseViScore,
  readHistory,
  saveEvidenceScreenshot,
  tapOrClick,
  tapOrClickLocator,
} from '../helpers/gameplay';

test.describe('G02 — Find The Center', () => {
  test('G02-01: selecting a point inside the circle shows result', async ({ page }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=1');

    const canvas = page.locator('.art canvas');
    const detected = await detectCircleCenterFromCanvas(canvas);
    await tapOrClick(page, isMobile, detected.centerCss.x, detected.centerCss.y);

    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    await expect(page.locator('.detail')).toContainText('đơn vị trên lưới 1.000 × 1.000.');
    parseViScore((await page.locator('.score').textContent()) ?? '');

    await saveEvidenceScreenshot(page, testInfo, 'center-result');
  });

  test('G02-02: selecting near actual circle center yields high score', async ({ page }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=1');

    const canvas = page.locator('.art canvas');
    const detected = await detectCircleCenterFromCanvas(canvas);

    await tapOrClick(page, isMobile, detected.centerCss.x + 2, detected.centerCss.y + 2);

    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    const scoreVal = parseViScore((await page.locator('.score').textContent()) ?? '');
    expect(scoreVal).toBeGreaterThan(90);
    expect(scoreVal).toBeLessThanOrEqual(100);
  });

  test('G02-03: selecting far from actual center yields lower score', async ({ page }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=1');

    const canvas = page.locator('.art canvas');
    const detected = await detectCircleCenterFromCanvas(canvas);

    // Offset by 70% of radius along +X so it remains inside the circle but far from center
    await tapOrClick(
      page,
      isMobile,
      detected.centerCss.x + detected.radiusCss * 0.7,
      detected.centerCss.y,
    );

    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    const scoreVal = parseViScore((await page.locator('.score').textContent()) ?? '');
    expect(scoreVal).toBeGreaterThan(0);
    expect(scoreVal).toBeLessThan(50);
  });

  test('G02-04: selecting outside circle but inside canvas scores 0,00%', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=1');

    const canvas = page.locator('.art canvas');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();

    // Circle center is within [37%..63%] and radius is ~34.4% (310/900), so top-left corner is always outside
    await tapOrClick(page, isMobile, box!.x + 8, box!.y + 8);

    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    const scoreVal = parseViScore((await page.locator('.score').textContent()) ?? '');
    expect(scoreVal).toBe(0);
  });

  test('G02-05: clicking Thử lại resets game state', async ({ page }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=1');

    const canvas = page.locator('.art canvas');
    const detected = await detectCircleCenterFromCanvas(canvas);
    await tapOrClick(page, isMobile, detected.centerCss.x, detected.centerCss.y);

    const retryBtn = page.getByRole('button', { name: 'Thử lại' });
    await expect(retryBtn).toBeVisible();
    await tapOrClickLocator(page, isMobile, retryBtn);

    await expect(page.locator('.score')).toHaveText('1 chạm');
    await expect(page.locator('.detail')).toHaveText(
      'Chạm vào vị trí bạn cho là tâm hình tròn.',
    );
    await expect(page.getByRole('button', { name: 'Hủy lượt' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Thử lại' })).toHaveCount(0);
  });

  test('G02-06: completing round saves personal best', async ({ page }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=1');

    const canvas = page.locator('.art canvas');
    const detected = await detectCircleCenterFromCanvas(canvas);
    await tapOrClick(page, isMobile, detected.centerCss.x, detected.centerCss.y);

    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    const scoreText = (await page.locator('.score').textContent()) ?? '';
    const bestText = (await page.locator('.best b').textContent()) ?? '';

    expect(bestText).not.toBe('—');
    expect(parseViScore(bestText)).toBeCloseTo(parseViScore(scoreText), 2);

    const history = await readHistory(page);
    expect(history).toHaveLength(1);
    expect(history[0].g).toBe(1);
    expect(Number.isFinite(history[0].n)).toBe(true);
  });

  test('G02-07: displayed and stored score are finite in [0, 100]', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=1');

    const canvas = page.locator('.art canvas');
    const detected = await detectCircleCenterFromCanvas(canvas);
    await tapOrClick(page, isMobile, detected.centerCss.x + 15, detected.centerCss.y - 10);

    const scoreText = (await page.locator('.score').textContent()) ?? '';
    expect(scoreText).not.toContain('NaN');
    expect(scoreText).not.toContain('Infinity');
    const scoreVal = parseViScore(scoreText);
    expect(scoreVal).toBeGreaterThanOrEqual(0);
    expect(scoreVal).toBeLessThanOrEqual(100);

    const history = await readHistory(page);
    expect(history).toHaveLength(1);
    expect(Number.isFinite(history[0].n)).toBe(true);
    expect(history[0].n).toBeGreaterThanOrEqual(0);
    expect(history[0].n).toBeLessThanOrEqual(100);
  });
});
