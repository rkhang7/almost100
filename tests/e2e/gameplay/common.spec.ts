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
  tapOrClick,
  tapOrClickLocator,
} from '../helpers/gameplay';

test.describe('Common Gameplay Checks', () => {
  test('COMMON-01: cancelling a round stays in game, shows cancel UI, and does not record history', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=2');

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Hủy lượt' }));

    await expect(page).toHaveURL(/\/prototype\.html\?view=2$/);
    await expect(page.locator('.score')).toHaveText('Lượt chơi đã hủy');
    await expect(page.locator('.detail')).toContainText('Bạn đã hủy lượt chơi này.');
    await expect(page.locator('.detail')).toContainText('Kết quả lượt này không được ghi nhận.');
    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Trang chủ' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sao chép điểm' })).toHaveCount(0);
    expect(await readHistory(page)).toHaveLength(0);
  });

  test('COMMON-02: lower score does not overwrite personal best', async ({ page }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=1');

    const canvas = page.locator('.art canvas');
    const detected = await detectCircleCenterFromCanvas(canvas);
    await tapOrClick(page, isMobile, detected.centerCss.x + 1, detected.centerCss.y + 1);

    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    const highBestText = (await page.locator('.best b').textContent()) ?? '';
    const highBest = parseViScore(highBestText);
    expect(highBest).toBeGreaterThan(90);

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thử lại' }));
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    await tapOrClick(page, isMobile, box!.x + 8, box!.y + 8);

    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    const round2Score = parseViScore((await page.locator('.score').textContent()) ?? '');
    expect(round2Score).toBe(0);

    const bestAfterText = (await page.locator('.best b').textContent()) ?? '';
    expect(parseViScore(bestAfterText)).toBeCloseTo(highBest, 2);
  });

  test('COMMON-03: personal best persists after page reload', async ({ page }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=1');

    const canvas = page.locator('.art canvas');
    const detected = await detectCircleCenterFromCanvas(canvas);
    await tapOrClick(page, isMobile, detected.centerCss.x, detected.centerCss.y);

    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    const bestBefore = (await page.locator('.best b').textContent()) ?? '';
    expect(bestBefore).not.toBe('—');

    await page.reload();
    const bestAfter = (await page.locator('.best b').textContent()) ?? '';
    expect(bestAfter).toBe(bestBefore);
  });

  test('COMMON-04: personal bests are independent per game', async ({ page }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=1');

    const canvas = page.locator('.art canvas');
    const detected = await detectCircleCenterFromCanvas(canvas);
    await tapOrClick(page, isMobile, detected.centerCss.x, detected.centerCss.y);

    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    const centerBest = (await page.locator('.best b').textContent()) ?? '';

    await page.goto('/prototype.html?view=best');
    const rows = page.locator('.sheet .row');
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0).locator('b')).toHaveText('—');
    await expect(rows.nth(1).locator('b')).toHaveText(centerBest);
    await expect(rows.nth(2).locator('b')).toHaveText('—');
  });

  test('COMMON-05: visibilitychange hidden during play cancels round in-game without redirect', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=2');

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await expect(page.getByRole('button', { name: 'Dừng' })).toBeVisible();

    // Deterministic event-handler integration check: override document.hidden/visibilityState,
    // dispatch real visibilitychange event so the app's own listener runs, then restore descriptors.
    await simulateVisibilityHidden(page);

    await expect(page).toHaveURL(/\/prototype\.html\?view=2$/);
    await expect(page.locator('.score')).toHaveText('Lượt chơi đã hủy');
    await expect(page.locator('.detail')).toContainText(
      'Lượt chơi đã bị hủy vì bạn chuyển sang tab khác.',
    );
    await expect(page.locator('.detail')).toContainText('Kết quả lượt này không được ghi nhận.');
    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Trang chủ' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sao chép điểm' })).toHaveCount(0);
    expect(await readHistory(page)).toHaveLength(0);

    await saveP2041Screenshot(page, testInfo, 'visibility-cancelled');
  });

  test('COMMON-06: displayed scores across all 3 games are finite and in [0, 100]', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.clock.install();

    // G01
    await page.goto('/prototype.html?view=0');
    const c1 = page.locator('.art canvas');
    const b1 = await c1.boundingBox();
    expect(b1).not.toBeNull();
    await drawStroke(
      page,
      isMobile,
      generateCirclePoints(b1!, { radiusRatio: 0.32, steps: 120 }),
    );
    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    const s1 = (await page.locator('.score').textContent()) ?? '';
    expect(s1).not.toContain('NaN');
    expect(s1).not.toContain('Infinity');
    parseViScore(s1);

    // G02
    await page.goto('/prototype.html?view=1');
    const c2 = page.locator('.art canvas');
    const detected = await detectCircleCenterFromCanvas(c2);
    await tapOrClick(page, isMobile, detected.centerCss.x + 5, detected.centerCss.y - 5);
    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    const s2 = (await page.locator('.score').textContent()) ?? '';
    expect(s2).not.toContain('NaN');
    expect(s2).not.toContain('Infinity');
    parseViScore(s2);

    // G03
    await page.goto('/prototype.html?view=2');
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await page.clock.fastForward(10_050);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Dừng' }));
    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    const s3 = (await page.locator('.score').textContent()) ?? '';
    expect(s3).not.toContain('NaN');
    expect(s3).not.toContain('Infinity');
    parseViScore(s3);
  });

  test('COMMON-07: zero pageerror and console.error during real gameplay', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];

    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.clock.install();

    // Play G01
    await page.goto('/prototype.html?view=0');
    const b1 = await page.locator('.art canvas').boundingBox();
    expect(b1).not.toBeNull();
    await drawStroke(
      page,
      isMobile,
      generateCirclePoints(b1!, { radiusRatio: 0.32, steps: 120 }),
    );
    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();

    // Play G02
    await page.goto('/prototype.html?view=1');
    const detected = await detectCircleCenterFromCanvas(page.locator('.art canvas'));
    await tapOrClick(page, isMobile, detected.centerCss.x, detected.centerCss.y);
    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();

    // Play G03
    await page.goto('/prototype.html?view=2');
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await page.clock.fastForward(10_000);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Dừng' }));
    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
