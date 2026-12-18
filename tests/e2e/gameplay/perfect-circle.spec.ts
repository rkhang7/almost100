import { expect, test } from '@playwright/test';
import {
  drawStroke,
  generateCirclePoints,
  isMobileProject,
  parseViScore,
  readHistory,
  saveEvidenceScreenshot,
  tapOrClickLocator,
} from '../helpers/gameplay';

test.describe('G01 — Perfect Circle', () => {
  test('G01-01: valid circle produces score and retry button', async ({ page }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=0');

    const canvas = page.locator('.art canvas');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();

    const points = generateCirclePoints(box!, {
      radiusRatio: 0.32,
      steps: 120,
      clockwise: true,
      sweepRad: Math.PI * 2,
    });
    await drawStroke(page, isMobile, points);

    const retryBtn = page.getByRole('button', { name: 'Thử lại' });
    await expect(retryBtn).toBeVisible();

    const scoreText = (await page.locator('.score').textContent()) ?? '';
    const scoreVal = parseViScore(scoreText);
    expect(scoreVal).toBeGreaterThan(80);
    await expect(page.locator('.detail')).toContainText('Độ lệch bán kính RMS');

    await saveEvidenceScreenshot(page, testInfo, 'circle-result');
  });

  test('G01-02: straight line is rejected', async ({ page }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=0');

    const canvas = page.locator('.art canvas');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();

    const points = Array.from({ length: 41 }, (_, i) => ({
      x: box!.x + box!.width * (0.18 + (0.64 * i) / 40),
      y: box!.y + box!.height * 0.5,
    }));
    await drawStroke(page, isMobile, points);

    await expect(page.locator('.detail')).toHaveText(
      'Hãy vẽ một vòng lớn, khép kín quanh chấm giữa.',
    );
    await expect(page.getByRole('button', { name: 'Thử lại' })).toHaveCount(0);
    expect(await readHistory(page)).toHaveLength(0);

    await saveEvidenceScreenshot(page, testInfo, 'circle-invalid');
  });

  test('G01-03: 180-degree arc is rejected', async ({ page }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=0');

    const canvas = page.locator('.art canvas');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();

    const points = generateCirclePoints(box!, {
      radiusRatio: 0.32,
      steps: 60,
      clockwise: true,
      sweepRad: Math.PI,
    });
    await drawStroke(page, isMobile, points);

    await expect(page.locator('.detail')).toHaveText(
      'Hãy vẽ một vòng lớn, khép kín quanh chấm giữa.',
    );
    await expect(page.getByRole('button', { name: 'Thử lại' })).toHaveCount(0);
    expect(await readHistory(page)).toHaveLength(0);
  });

  test('G01-04: circle with too small radius is rejected', async ({ page }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=0');

    const canvas = page.locator('.art canvas');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();

    const points = generateCirclePoints(box!, {
      radiusRatio: 0.08,
      steps: 120,
      clockwise: true,
      sweepRad: Math.PI * 2,
    });
    await drawStroke(page, isMobile, points);

    await expect(page.locator('.detail')).toHaveText(
      'Hãy vẽ một vòng lớn, khép kín quanh chấm giữa.',
    );
    await expect(page.getByRole('button', { name: 'Thử lại' })).toHaveCount(0);
    expect(await readHistory(page)).toHaveLength(0);
  });

  test('G01-05: two consecutive loops in one stroke are rejected', async ({ page }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=0');

    const canvas = page.locator('.art canvas');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();

    const points = generateCirclePoints(box!, {
      radiusRatio: 0.32,
      steps: 240,
      clockwise: true,
      sweepRad: Math.PI * 4,
    });
    await drawStroke(page, isMobile, points);

    await expect(page.locator('.detail')).toHaveText(
      'Hãy vẽ một vòng lớn, khép kín quanh chấm giữa.',
    );
    await expect(page.getByRole('button', { name: 'Thử lại' })).toHaveCount(0);
    expect(await readHistory(page)).toHaveLength(0);
  });

  test('G01-06: clockwise circle produces valid score', async ({ page }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=0');

    const canvas = page.locator('.art canvas');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();

    const points = generateCirclePoints(box!, {
      radiusRatio: 0.32,
      steps: 120,
      clockwise: true,
      sweepRad: Math.PI * 2,
    });
    await drawStroke(page, isMobile, points);

    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    const scoreVal = parseViScore((await page.locator('.score').textContent()) ?? '');
    expect(scoreVal).toBeGreaterThan(80);
  });

  test('G01-07: counter-clockwise circle produces valid score', async ({ page }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=0');

    const canvas = page.locator('.art canvas');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();

    const points = generateCirclePoints(box!, {
      radiusRatio: 0.32,
      steps: 120,
      clockwise: false,
      sweepRad: Math.PI * 2,
    });
    await drawStroke(page, isMobile, points);

    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    const scoreVal = parseViScore((await page.locator('.score').textContent()) ?? '');
    expect(scoreVal).toBeGreaterThan(80);
  });

  test('G01-08: clicking Thử lại resets canvas and state', async ({ page }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=0');

    const canvas = page.locator('.art canvas');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();

    const points = generateCirclePoints(box!, {
      radiusRatio: 0.32,
      steps: 120,
      clockwise: true,
    });
    await drawStroke(page, isMobile, points);

    const retryBtn = page.getByRole('button', { name: 'Thử lại' });
    await expect(retryBtn).toBeVisible();
    await tapOrClickLocator(page, isMobile, retryBtn);

    await expect(page.locator('.score')).toHaveText('1 nét');
    await expect(page.locator('.detail')).toHaveText(
      'Vẽ một nét quanh chấm giữa rồi nhả tay.',
    );
    await expect(page.getByRole('button', { name: 'Hủy lượt' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Thử lại' })).toHaveCount(0);

    await saveEvidenceScreenshot(page, testInfo, 'retry-state');
  });

  test('G01-09: completing valid round saves personal best', async ({ page }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=0');

    const canvas = page.locator('.art canvas');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();

    const points = generateCirclePoints(box!, {
      radiusRatio: 0.32,
      steps: 120,
      clockwise: true,
    });
    await drawStroke(page, isMobile, points);

    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    const scoreText = (await page.locator('.score').textContent()) ?? '';
    const bestText = (await page.locator('.best b').textContent()) ?? '';

    expect(bestText).not.toBe('—');
    expect(parseViScore(bestText)).toBeCloseTo(parseViScore(scoreText), 2);

    const history = await readHistory(page);
    expect(history).toHaveLength(1);
    expect(history[0].g).toBe(0);
    expect(history[0].n).toBeGreaterThan(80);
    expect(history[0].n).toBeLessThanOrEqual(100);

    await saveEvidenceScreenshot(page, testInfo, 'personal-best');
  });
});
