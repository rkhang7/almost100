import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import {
  getScreenshotPrefix,
  isMobileProject,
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

test.describe('GameEngine Storage Fallback & Conflict E2E', () => {
  test('ENG-STOR-E2E-01: MemoryStorageAdapter fallback and Quota failure display non-blocking temporary storage notice', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto(HARNESS_URL);

    // Switch to MemoryStorageAdapter
    await tapOrClickLocator(page, isMobile, page.getByTestId('harness-storage-memory'));
    await expect(page.getByTestId('storage-notice')).toHaveText(
      'Kết quả đang được lưu tạm trong phiên này.',
    );

    // Complete round in fallback mode — gameplay still works
    await tapOrClickLocator(page, isMobile, page.getByTestId('harness-complete-imperfect'));
    await expect(page.getByTestId('result-score')).toHaveText('99,63%');
    await expect(page.getByTestId('storage-notice')).toHaveText(
      'Kết quả đang được lưu tạm trong phiên này.',
    );

    await saveP302Screenshot(page, testInfo, 'engine-storage-fallback');

    // Switch to Quota failure storage
    await tapOrClickLocator(page, isMobile, page.getByTestId('harness-storage-quota'));
    await tapOrClickLocator(page, isMobile, page.getByTestId('harness-complete-improved'));
    await expect(page.getByTestId('result-score')).toHaveText('99,88%');
    await expect(page.getByTestId('storage-notice')).toHaveText(
      'Kết quả đang được lưu tạm trong phiên này.',
    );
  });

  test('ENG-STOR-E2E-02: external V2 storage conflict blocks overwrite and shows conflict notice', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto(HARNESS_URL);

    // Save first valid persistent record
    await tapOrClickLocator(page, isMobile, page.getByTestId('harness-complete-imperfect'));
    await expect(page.getByTestId('result-score')).toHaveText('99,63%');
    await expect(page.getByTestId('storage-notice')).toHaveCount(0);

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Chơi lại' }));

    // Simulate external tab modifying almost100.playful.v2
    await tapOrClickLocator(page, isMobile, page.getByTestId('harness-simulate-conflict'));
    await tapOrClickLocator(page, isMobile, page.getByTestId('harness-complete-improved'));

    await expect(page.getByTestId('result-score')).toHaveText('99,88%');
    await expect(page.getByTestId('storage-notice')).toHaveAttribute(
      'data-storage-reason',
      'conflict',
    );
    await expect(page.getByTestId('storage-notice')).toHaveText(
      'Dữ liệu đã thay đổi ở tab khác. Kết quả mới chỉ được giữ tạm trong tab này.',
    );

    await saveP302Screenshot(page, testInfo, 'engine-storage-conflict');

    // Verify external storage was NOT overwritten
    const storedGroupsCount = await page.evaluate(() => {
      const raw = window.localStorage.getItem('almost100.playful.v2');
      if (!raw) return -1;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed.groups) ? parsed.groups.length : -1;
    });
    expect(storedGroupsCount).toBe(0);
  });
});
