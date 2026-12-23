import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import {
  getScreenshotPrefix,
  isMobileProject,
  simulateVisibilityHidden,
  tapOrClickLocator,
} from '../helpers/gameplay';

const P302_SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots/p3-02');
const HARNESS_URL = '/dev/engine-harness/';

async function saveP302Screenshot(
  page: Page,
  testInfo: TestInfo,
  name: string,
): Promise<string> {
  fs.mkdirSync(P302_SCREENSHOT_DIR, { recursive: true });
  const fileName = `${getScreenshotPrefix(testInfo)}-${name}.png`;
  const filePath = path.join(P302_SCREENSHOT_DIR, fileName);
  await page.screenshot({
    path: filePath,
    fullPage: true,
    animations: 'disabled',
  });
  return filePath;
}

test.describe('GameEngine & GameShell Lifecycle E2E', () => {
  test('ENG-E2E-01: renders GameShell in READY state and supports PLAYING initialState mode', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto(HARNESS_URL);

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');
    await expect(page.getByTestId('active-status-label')).toHaveText('Sẵn sàng');
    await expect(page.getByTestId('game-canvas')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Bắt đầu' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Hủy lượt' })).toBeVisible();

    await saveP302Screenshot(page, testInfo, 'engine-ready');

    await tapOrClickLocator(page, isMobile, page.getByTestId('harness-mode-playing'));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');
    await expect(page.getByTestId('active-status-label')).toHaveText('Đang chơi');
    await saveP302Screenshot(page, testInfo, 'engine-playing');
  });

  test('ENG-E2E-02: READY to PLAYING to COMPLETED renders imperfect and perfect scores accurately', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto(HARNESS_URL);

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');

    await tapOrClickLocator(page, isMobile, page.getByTestId('harness-complete-imperfect'));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('result-score')).toHaveText('99,63%');
    await expect(page.getByTestId('raw-error-description')).toContainText('37 ms');
    await expect(page.getByTestId('record-status')).toHaveText('Kỷ lục đầu tiên');
    await expect(page.getByTestId('personal-best-value')).toHaveText('99,63%');

    await saveP302Screenshot(page, testInfo, 'engine-completed');

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Chơi lại' }));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');

    await tapOrClickLocator(page, isMobile, page.getByTestId('harness-complete-perfect'));
    await expect(page.getByTestId('result-score')).toHaveText('100,00%');
    await expect(page.getByTestId('record-status')).toHaveText('Kỷ lục mới!');
    await expect(page.getByTestId('personal-best-value')).toHaveText('100,00%');

    await saveP302Screenshot(page, testInfo, 'engine-perfect');
  });

  test('ENG-E2E-03: record improvement shows Kỷ lục mới! even when displayed 99,99% scores match', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto(HARNESS_URL);
    await expect(page.getByTestId('active-status-label')).toHaveText('Sẵn sàng');

    await tapOrClickLocator(page, isMobile, page.getByTestId('harness-complete-tie-looser'));
    await expect(page.getByTestId('result-score')).toHaveText('99,99%');
    await expect(page.getByTestId('record-status')).toHaveText('Kỷ lục đầu tiên');

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Chơi lại' }));
    await tapOrClickLocator(page, isMobile, page.getByTestId('harness-complete-tie-tighter'));
    await expect(page.getByTestId('result-score')).toHaveText('99,99%');
    await expect(page.getByTestId('personal-best-value')).toHaveText('99,99%');
    await expect(page.getByTestId('record-status')).toHaveText('Kỷ lục mới!');

    await saveP302Screenshot(page, testInfo, 'engine-new-record');
  });

  test('ENG-E2E-04: USER_CANCELLED and retry preserve clean state and avoid saving fake results', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto(HARNESS_URL);

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Hủy lượt' }));

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'CANCELLED');
    await expect(page.getByTestId('cancelled-heading')).toHaveText('Lượt chơi đã hủy');
    await expect(page.getByTestId('cancelled-detail')).toContainText('Bạn đã hủy lượt chơi này.');
    await expect(page.getByTestId('cancelled-detail')).toContainText(
      'Kết quả lượt này không được ghi nhận.',
    );
    await expect(page.getByRole('button', { name: 'Thách bạn' })).toHaveCount(0);

    await saveP302Screenshot(page, testInfo, 'engine-cancelled');

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thử lại' }));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');
    await expect(page.getByTestId('active-status-label')).toHaveText('Sẵn sàng');
    await expect(page.getByTestId('personal-best-value')).toHaveText('—');

    await saveP302Screenshot(page, testInfo, 'engine-retry');
  });

  test('ENG-E2E-05: simulated visibilitychange cancels PLAYING, keeps READY, and preserves COMPLETED', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto(HARNESS_URL);

    // READY stays READY on visibility hidden
    await simulateVisibilityHidden(page);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');

    // PLAYING cancels with TAB_HIDDEN
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');
    await simulateVisibilityHidden(page);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'CANCELLED');
    await expect(page.getByTestId('cancelled-detail')).toContainText(
      'Lượt chơi đã bị hủy vì bạn chuyển sang tab khác.',
    );

    // COMPLETED preserves result on visibility hidden
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thử lại' }));
    await tapOrClickLocator(page, isMobile, page.getByTestId('harness-complete-imperfect'));
    await expect(page.getByTestId('result-score')).toHaveText('99,63%');
    await simulateVisibilityHidden(page);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('result-score')).toHaveText('99,63%');
  });

  test('ENG-E2E-06: late callback prevention and invalidateToReady reset without saving', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto(HARNESS_URL);

    // Invalid attempt returns to READY with feedback and no saved best
    await tapOrClickLocator(page, isMobile, page.getByTestId('harness-invalidate-ready'));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');
    await expect(page.getByTestId('active-feedback')).toHaveText(
      'Nét vẽ chưa hợp lệ. Hãy thử lại.',
    );
    await expect(page.getByTestId('personal-best-value')).toHaveText('—');

    // Capture round, retry, then fire stale callback from old round
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await tapOrClickLocator(page, isMobile, page.getByTestId('harness-capture-stale'));
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Hủy lượt' }));
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thử lại' }));
    await tapOrClickLocator(page, isMobile, page.getByTestId('harness-fire-stale'));

    await expect(page.getByTestId('harness-stale-status')).toHaveText('rejected:stale-round');
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');
    await expect(page.getByTestId('personal-best-value')).toHaveText('—');
  });

  test('ENG-E2E-07: zero pageerror and zero console.error during full lifecycle', async ({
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

    await page.goto(HARNESS_URL);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Bắt đầu' }));
    await tapOrClickLocator(page, isMobile, page.getByTestId('harness-complete-imperfect'));
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Chơi lại' }));
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Hủy lượt' }));

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
