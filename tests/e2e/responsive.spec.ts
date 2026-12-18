import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

interface RouteCheck {
  name: string;
  url: string;
  waitForReady: (page: Page) => Promise<void>;
}

const routes: RouteCheck[] = [
  {
    name: 'home',
    url: '/',
    waitForReady: async (page) => {
      await expect(
        page.getByRole('heading', { level: 1, name: /Chạm tới 100% nhé\?/ })
      ).toBeVisible();
    },
  },
  {
    name: 'circle',
    url: '/prototype.html?view=0',
    waitForReady: async (page) => {
      await expect(page.locator('canvas')).toBeVisible();
      await expect(page.getByText('Vẽ một nét quanh chấm giữa rồi nhả tay.')).toBeVisible();
    },
  },
  {
    name: 'center',
    url: '/prototype.html?view=1',
    waitForReady: async (page) => {
      await expect(page.locator('canvas')).toBeVisible();
      await expect(page.getByText('Chạm vào vị trí bạn cho là tâm hình tròn.')).toBeVisible();
    },
  },
  {
    name: 'timer',
    url: '/prototype.html?view=2',
    waitForReady: async (page) => {
      await expect(page.getByRole('button', { name: 'Bắt đầu' })).toBeVisible();
    },
  },
  {
    name: 'best',
    url: '/prototype.html?view=best',
    waitForReady: async (page) => {
      await expect(page.getByRole('heading', { level: 1, name: 'Kỷ lục của bạn' })).toBeVisible();
    },
  },
  {
    name: 'leaderboard',
    url: '/prototype.html?view=rank',
    waitForReady: async (page) => {
      await expect(page.getByRole('heading', { level: 1, name: 'Bảng xếp hạng' })).toBeVisible();
    },
  },
];

const screenshotDir = path.resolve(process.cwd(), 'docs/screenshots/p2-02');

test.describe('Responsive layout and screenshots', () => {
  test('UI-09: no horizontal overflow and capture screenshots on all key routes', async ({
    page,
  }, testInfo) => {
    fs.mkdirSync(screenshotDir, { recursive: true });
    const prefix = testInfo.project.name.startsWith('mobile') ? 'mobile' : 'desktop';

    for (const route of routes) {
      await page.goto(route.url);
      await route.waitForReady(page);

      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));

      expect(
        scrollWidth,
        `${prefix} ${route.name} (${route.url}) horizontal overflow: scrollWidth=${scrollWidth}, clientWidth=${clientWidth}`
      ).toBeLessThanOrEqual(clientWidth);

      await page.screenshot({
        path: path.join(screenshotDir, `${prefix}-${route.name}.png`),
        fullPage: true,
        animations: 'disabled',
      });
    }
  });
});
