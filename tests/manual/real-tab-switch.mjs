import { chromium } from '@playwright/test';

const BASE_URL = process.env.ALMOST100_BASE_URL || 'http://127.0.0.1:3100';

async function main() {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const page = await context.newPage();

  try {
    await page.goto(`${BASE_URL}/prototype.html?view=2`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Bắt đầu' }).click();
    await page.getByRole('button', { name: 'Dừng' }).waitFor({ state: 'visible' });

    const secondTab = await context.newPage();
    await secondTab.goto('about:blank');
    await secondTab.bringToFront();
    await page.waitForTimeout(400);

    const visibilitySnapshot = await page.evaluate(() => ({
      hidden: document.hidden,
      visibilityState: document.visibilityState,
    }));

    await page.bringToFront();
    await page.waitForTimeout(200);

    const uiState = await page.evaluate(() => ({
      url: location.href,
      scoreText: document.querySelector('.score')?.textContent ?? '',
      detailText: document.querySelector('.detail')?.textContent ?? '',
      historyRaw: localStorage.getItem('almost100.playful.v1'),
    }));

    await secondTab.close();

    console.log('Real tab switch snapshot:', JSON.stringify({ visibilitySnapshot, uiState }, null, 2));

    if (!visibilitySnapshot.hidden) {
      console.log(
        'ENVIRONMENT LIMITATION: Headed Chromium automation in this environment did not set document.hidden=true when switching tabs via bringToFront(). Manual verification in desktop Chrome/Edge is required.',
      );
      process.exitCode = 2;
      return;
    }

    const passed =
      uiState.url.includes('/prototype.html?view=2') &&
      uiState.scoreText === 'Lượt chơi đã hủy' &&
      uiState.detailText.includes('Lượt chơi đã bị hủy vì bạn chuyển sang tab khác.') &&
      (uiState.historyRaw === null || uiState.historyRaw === '[]');

    if (passed) {
      console.log('REAL TAB SWITCH PASS: document.hidden=true triggered TAB_HIDDEN cancellation in-game.');
    } else {
      console.error('REAL TAB SWITCH FAIL: document.hidden became true, but UI/state did not match expectations.');
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
