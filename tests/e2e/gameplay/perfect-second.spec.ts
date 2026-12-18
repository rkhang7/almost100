import { expect, test } from '@playwright/test';
import {
  isMobileProject,
  parseViScore,
  readHistory,
  saveEvidenceScreenshot,
  tapOrClickLocator,
} from '../helpers/gameplay';

test.describe('G03 — Perfect Second', () => {
  // Uses real wall-clock time (no page.clock)
  test('G03-01: clicking Bắt đầu transitions to Dừng state (real time)', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=2');

    const startBtn = page.getByRole('button', { name: 'Bắt đầu' });
    await expect(startBtn).toBeVisible();
    await tapOrClickLocator(page, isMobile, startBtn);

    await expect(page.getByRole('button', { name: 'Dừng' })).toBeVisible();
    await expect(page.locator('.score')).toHaveText('•••');
    await expect(page.locator('.detail')).toHaveText('Bấm Dừng khi bạn nghĩ đã đủ 10 giây.');
  });

  // Uses real wall-clock time (no page.clock)
  test('G03-02: stopping early shows early message and valid score (real time)', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto('/prototype.html?view=2');

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    const stopBtn = page.getByRole('button', { name: 'Dừng' });
    await expect(stopBtn).toBeVisible();

    // Real-time wait (~600ms) to ensure measurable elapsed time before 10s
    await page.waitForTimeout(600);
    await tapOrClickLocator(page, isMobile, stopBtn);

    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    await expect(page.locator('.detail')).toContainText('Sớm');
    const scoreVal = parseViScore((await page.locator('.score').textContent()) ?? '');
    expect(scoreVal).toBeGreaterThanOrEqual(0);
    expect(scoreVal).toBeLessThan(20);

    await saveEvidenceScreenshot(page, testInfo, 'timer-early');
  });

  // Uses Playwright Clock for deterministic 11.5s elapsed time
  test('G03-03: stopping late shows late message and valid score (Playwright Clock)', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.clock.install({ time: 1_700_000_000_000 });
    await page.clock.pauseAt(1_700_000_000_000);
    await page.goto('/prototype.html?view=2');

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    const stopBtn = page.getByRole('button', { name: 'Dừng' });
    await expect(stopBtn).toBeVisible();

    await page.clock.fastForward(11_500);
    await tapOrClickLocator(page, isMobile, stopBtn);

    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    await expect(page.locator('.detail')).toContainText('Muộn');
    const scoreVal = parseViScore((await page.locator('.score').textContent()) ?? '');
    expect(scoreVal).toBeGreaterThanOrEqual(84);
    expect(scoreVal).toBeLessThanOrEqual(86);

    await saveEvidenceScreenshot(page, testInfo, 'timer-late');
  });

  // Uses Playwright Clock for deterministic 10,037ms elapsed time
  test('G03-04: stopping near 10s yields score matching actual error (Playwright Clock)', async ({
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
    await expect(page.locator('.detail')).toContainText('Muộn');
    const scoreVal = parseViScore((await page.locator('.score').textContent()) ?? '');
    expect(scoreVal).toBeCloseTo(99.63, 2);

    await saveEvidenceScreenshot(page, testInfo, 'timer-result');
  });

  // Uses Playwright Clock
  test('G03-05: clicking Thử lại resets timer game state (Playwright Clock)', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.clock.install();
    await page.goto('/prototype.html?view=2');

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await page.clock.fastForward(10_200);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Dừng' }));

    const retryBtn = page.getByRole('button', { name: 'Thử lại' });
    await expect(retryBtn).toBeVisible();
    await tapOrClickLocator(page, isMobile, retryBtn);

    await expect(page.locator('.score')).toHaveText('10 s');
    await expect(page.getByRole('button', { name: 'Bắt đầu' })).toBeVisible();
    await expect(page.locator('.detail')).toHaveText(
      'Bấm Bắt đầu. Tự đếm 10 giây rồi bấm Dừng.',
    );
  });

  // Uses real wall-clock time
  test('G03-06: cancelling active round stays in game and produces no valid result (real time)', async ({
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
    await expect(page.getByRole('button', { name: 'Trang chủ' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sao chép điểm' })).toHaveCount(0);
    expect(await readHistory(page)).toHaveLength(0);
  });

  // Uses Playwright Clock
  test('G03-07: completing round saves personal best (Playwright Clock)', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.clock.install();
    await page.goto('/prototype.html?view=2');

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await page.clock.fastForward(10_100);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Dừng' }));

    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    const scoreText = (await page.locator('.score').textContent()) ?? '';
    const bestText = (await page.locator('.best b').textContent()) ?? '';

    expect(bestText).not.toBe('—');
    expect(parseViScore(bestText)).toBeCloseTo(parseViScore(scoreText), 2);

    const history = await readHistory(page);
    expect(history).toHaveLength(1);
    expect(history[0].g).toBe(2);
    expect(history[0].n).toBeGreaterThan(95);
  });
});
