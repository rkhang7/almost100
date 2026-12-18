import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import {
  detectCircleCenterFromCanvas,
  drawStroke,
  generateCirclePoints,
  getScreenshotPrefix,
  isMobileProject,
  parseViScore,
  tapOrClick,
  tapOrClickLocator,
} from '../helpers/gameplay';

const P2042_SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots/p2-04-2');

async function saveP2042Screenshot(
  page: Page,
  testInfo: TestInfo,
  name: string,
): Promise<string> {
  fs.mkdirSync(P2042_SCREENSHOT_DIR, { recursive: true });
  const fileName = `${getScreenshotPrefix(testInfo)}-${name}.png`;
  const filePath = path.join(P2042_SCREENSHOT_DIR, fileName);
  await page.screenshot({
    path: filePath,
    fullPage: true,
    animations: 'disabled',
  });
  return filePath;
}

test.describe('Precision & Score Display (BUG-02)', () => {
  test('PRECISION-01: Perfect Circle displays score and error metrics in Vietnamese format', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=0');

    const canvas = page.locator('.art canvas');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();

    await drawStroke(
      page,
      isMobile,
      generateCirclePoints(box!, { radiusRatio: 0.32, steps: 120, clockwise: true }),
    );

    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    const scoreText = ((await page.locator('.score').textContent()) ?? '').trim();
    const detailText = ((await page.locator('.detail').textContent()) ?? '').trim();

    expect(scoreText).toMatch(/^\d{1,3},\d{2}%$/);
    expect(detailText).toMatch(
      /^Độ lệch bán kính RMS (< 0,01%|\d{1,3},\d{2}%) · Khe hở (< 0,01%|\d{1,3},\d{2}%) bán kính\.$/,
    );
    expect(detailText).not.toMatch(/\d\.\d/);
    parseViScore(scoreText);

    await saveP2042Screenshot(page, testInfo, 'circle-precision');
  });

  test('PRECISION-02: Perfect Circle displays truthful non-zero deviation when score is below 100,00%', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=0');

    const canvas = page.locator('.art canvas');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();

    await drawStroke(
      page,
      isMobile,
      generateCirclePoints(box!, { radiusRatio: 0.32, steps: 360, clockwise: true }),
    );

    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    const scoreText = ((await page.locator('.score').textContent()) ?? '').trim();
    const detailText = ((await page.locator('.detail').textContent()) ?? '').trim();

    expect(scoreText).toMatch(/^\d{1,3},\d{2}%$/);
    const match = detailText.match(
      /^Độ lệch bán kính RMS (< 0,01%|\d{1,3},\d{2}%) · Khe hở (< 0,01%|\d{1,3},\d{2}%) bán kính\.$/,
    );
    expect(match).not.toBeNull();
    expect(detailText).not.toMatch(/\d\.\d/);

    if (scoreText !== '100,00%') {
      const [, rmsStr, gapStr] = match!;
      expect(rmsStr === '0,00%' && gapStr === '0,00%').toBe(false);
    }
  });

  test('PRECISION-03: Find Center displays signed horizontal and vertical deviation', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=1');

    const canvas = page.locator('.art canvas');
    const detected = await detectCircleCenterFromCanvas(canvas);
    await tapOrClick(page, isMobile, detected.centerCss.x + 15, detected.centerCss.y - 10);

    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    const scoreText = ((await page.locator('.score').textContent()) ?? '').trim();
    const detailText = ((await page.locator('.detail').textContent()) ?? '').trim();

    expect(scoreText).toMatch(/^\d{1,3},\d{2}%$/);
    const match = detailText.match(
      /^Lệch ngang (-?\d+) và dọc (-?\d+) đơn vị trên lưới 1\.000 × 1\.000\.$/,
    );
    expect(match).not.toBeNull();
    const dx = Number.parseInt(match![1], 10);
    const dy = Number.parseInt(match![2], 10);
    expect(dx).toBeGreaterThan(0);
    expect(dy).toBeLessThan(0);
    expect(scoreText).not.toBe('100,00%');

    await saveP2042Screenshot(page, testInfo, 'center-precision');
  });

  // Uses Playwright Clock for deterministic 9,963 ms elapsed time (-37 ms)
  test('PRECISION-04: Perfect Second stopped 37 ms early displays 99,63% (Playwright Clock)', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.clock.install({ time: 1_700_000_000_000 });
    await page.clock.pauseAt(1_700_000_000_000);
    await page.goto('/prototype.html?view=2');

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    const stopBtn = page.getByRole('button', { name: 'Dừng' });
    await expect(stopBtn).toBeVisible();

    await page.clock.fastForward(9_963);
    await tapOrClickLocator(page, isMobile, stopBtn);

    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    await expect(page.locator('.score')).toHaveText('99,63%');
    await expect(page.locator('.detail')).toHaveText('Thời gian 9,963 s · Sớm 37 ms.');

    await saveP2042Screenshot(page, testInfo, 'timer-early-37ms');
  });

  // Uses Playwright Clock for deterministic 10,037 ms elapsed time (+37 ms)
  test('PRECISION-05: Perfect Second stopped 37 ms late displays 99,63% (Playwright Clock)', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.clock.install({ time: 1_700_000_000_000 });
    await page.clock.pauseAt(1_700_000_000_000);
    await page.goto('/prototype.html?view=2');

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    const stopBtn = page.getByRole('button', { name: 'Dừng' });
    await expect(stopBtn).toBeVisible();

    await page.clock.fastForward(10_037);
    await tapOrClickLocator(page, isMobile, stopBtn);

    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    await expect(page.locator('.score')).toHaveText('99,63%');
    await expect(page.locator('.detail')).toHaveText('Thời gian 10,037 s · Muộn 37 ms.');

    await saveP2042Screenshot(page, testInfo, 'timer-late-37ms');
  });

  // Uses Playwright Clock for deterministic exact 10,000 ms elapsed time
  test('PRECISION-06: Perfect Second exact 10.000 ms displays 100,00% (Playwright Clock)', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.clock.install({ time: 1_700_000_000_000 });
    await page.clock.pauseAt(1_700_000_000_000);
    await page.goto('/prototype.html?view=2');

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    const stopBtn = page.getByRole('button', { name: 'Dừng' });
    await expect(stopBtn).toBeVisible();

    await page.clock.fastForward(10_000);
    await tapOrClickLocator(page, isMobile, stopBtn);

    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    await expect(page.locator('.score')).toHaveText('100,00%');
    await expect(page.locator('.detail')).toHaveText('Thời gian 10,000 s · Chính xác 10 giây.');

    await saveP2042Screenshot(page, testInfo, 'timer-exact');
  });

  test('PRECISION-07: No NaN, Infinity, undefined, null, or -0,00 across result screens', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.clock.install({ time: 1_700_000_000_000 });
    await page.clock.pauseAt(1_700_000_000_000);

    const assertCleanResult = async () => {
      const scoreText = (await page.locator('.score').textContent()) ?? '';
      const detailText = (await page.locator('.detail').textContent()) ?? '';
      const bestText = (await page.locator('.best b').textContent()) ?? '';
      for (const text of [scoreText, detailText, bestText]) {
        expect(text).not.toContain('NaN');
        expect(text).not.toContain('Infinity');
        expect(text).not.toContain('undefined');
        expect(text).not.toContain('null');
        expect(text).not.toContain('-0,00');
      }
    };

    // G01
    await page.goto('/prototype.html?view=0');
    const b1 = await page.locator('.art canvas').boundingBox();
    expect(b1).not.toBeNull();
    await drawStroke(
      page,
      isMobile,
      generateCirclePoints(b1!, { radiusRatio: 0.32, steps: 120 }),
    );
    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    await assertCleanResult();

    // G02
    await page.goto('/prototype.html?view=1');
    const detected = await detectCircleCenterFromCanvas(page.locator('.art canvas'));
    await tapOrClick(page, isMobile, detected.centerCss.x + 8, detected.centerCss.y + 8);
    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    await assertCleanResult();

    // G03
    await page.goto('/prototype.html?view=2');
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await page.clock.fastForward(10_037);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Dừng' }));
    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    await assertCleanResult();
  });

  // Uses Playwright Clock for deterministic 99,63% personal best persistence
  test('PRECISION-08: Personal best displays normalized format after reload (Playwright Clock)', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.clock.install({ time: 1_700_000_000_000 });
    await page.clock.pauseAt(1_700_000_000_000);
    await page.goto('/prototype.html?view=2');

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await page.clock.fastForward(10_037);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Dừng' }));

    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    await expect(page.locator('.score')).toHaveText('99,63%');
    await expect(page.locator('.best b')).toHaveText('99,63%');

    await page.reload();
    await expect(page.locator('.best b')).toHaveText('99,63%');

    await page.goto('/prototype.html?view=best');
    const rows = page.locator('.sheet .row');
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(2).locator('b')).toHaveText('99,63%');

    await saveP2042Screenshot(page, testInfo, 'personal-best-precision');
  });
});
