import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import {
  detectCircleCenterFromCanvas,
  getScreenshotPrefix,
  isMobileProject,
  tapOrClick,
  tapOrClickLocator,
} from '../helpers/gameplay';
import { assertNoHorizontalOverflow } from '../helpers/responsive';
import {
  buildLogicalCirclePoints,
  drawLogicalStroke,
} from '../perfect-circle/helpers';
import {
  openPerfectSecondWithClock,
  playTimedRound,
} from '../perfect-second/helpers';

const P306_SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots/p3-06');

async function waitForCanvasDrawn(page: Page): Promise<void> {
  await expect(page.getByTestId('game-canvas')).toBeVisible();
  await page.waitForFunction(() => {
    const cv = document.querySelector('[data-testid="game-canvas"]') as HTMLCanvasElement | null;
    return Boolean(cv && cv.width > 0 && cv.height > 0);
  });
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

async function saveP306Screenshot(
  page: Page,
  fileName: string,
  fullPage = true,
): Promise<string> {
  fs.mkdirSync(P306_SCREENSHOT_DIR, { recursive: true });
  const filePath = path.join(P306_SCREENSHOT_DIR, fileName);
  await page.screenshot({
    path: filePath,
    fullPage,
    animations: 'disabled',
  });
  return filePath;
}

async function savePrefixedScreenshot(
  page: Page,
  testInfo: TestInfo,
  name: string,
  fullPage = true,
): Promise<string> {
  return saveP306Screenshot(page, `${getScreenshotPrefix(testInfo)}-${name}.png`, fullPage);
}

test.describe('Website Responsive Matrix & P3-06 Evidence Screenshots', () => {
  test('WEB-E2E-14: captures core desktop/mobile states and verifies zero horizontal overflow', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);

    // 1. Empty home & home-game-cards
    await page.goto('/');
    await assertNoHorizontalOverflow(page, 'home-empty');
    await savePrefixedScreenshot(page, testInfo, 'home', false);
    await page.getByTestId('home-games-grid').scrollIntoViewIfNeeded();
    await savePrefixedScreenshot(page, testInfo, 'home-game-cards', true);

    // 2. Records empty
    await page.goto('/vi/best/');
    await assertNoHorizontalOverflow(page, 'records-empty');
    await savePrefixedScreenshot(page, testInfo, 'records-empty', true);

    // 3. About page
    await page.goto('/vi/about/');
    await assertNoHorizontalOverflow(page, 'about');
    await savePrefixedScreenshot(page, testInfo, 'about', true);

    // 4. Perfect Circle game & result
    await page.goto('/vi/perfect-circle/');
    await waitForCanvasDrawn(page);
    await savePrefixedScreenshot(page, testInfo, 'circle-game', false);
    await drawLogicalStroke(page, isMobile, buildLogicalCirclePoints({ radius: 260, steps: 96 }));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await savePrefixedScreenshot(page, testInfo, 'circle-result', true);

    // 5. Find Center game & result
    await page.goto('/vi/find-center/');
    await waitForCanvasDrawn(page);
    await savePrefixedScreenshot(page, testInfo, 'center-game', false);
    const detected = await detectCircleCenterFromCanvas(page.getByTestId('game-canvas'));
    await tapOrClick(page, isMobile, detected.centerCss.x + 3, detected.centerCss.y + 4);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await savePrefixedScreenshot(page, testInfo, 'center-result', true);

    // 6. Perfect Second game & result
    await openPerfectSecondWithClock(page);
    await savePrefixedScreenshot(page, testInfo, 'timer-game', false);
    await playTimedRound(page, testInfo, 10_037);
    await savePrefixedScreenshot(page, testInfo, 'timer-result', true);

    // 7. Home with records
    await page.goto('/');
    await expect(page.getByTestId('home-best-list-perfect-second')).toBeVisible();
    await savePrefixedScreenshot(page, testInfo, 'home-with-records', true);
  });

  test('WEB-E2E-15: captures records populated, multiple inputs, history, legacy, clear dialog, cleared, fallback, conflict', async ({
    page,
    browser,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);

    await page.addInitScript(() => {
      if (!window.localStorage.getItem('almost100.playful.v1')) {
        window.localStorage.setItem(
          'almost100.playful.v1',
          JSON.stringify([
            { g: 0, n: 93.4 },
            { g: 2, n: 100 },
          ]),
        );
      }
      if (!window.localStorage.getItem('almost100.playful.v2')) {
        const makeTimer = (rawError: number, sec: string, inputType = 'mouse') => ({
          gameId: 'perfect-second',
          rulesVersion: 1,
          scoringVersion: 1,
          difficulty: 'standard',
          inputType,
          rawError,
          normalizedError: rawError / 10000,
          scale: 10000,
          score: Math.min(99.99, 100 * (1 - rawError / 10000)),
          isPerfect: false,
          unit: 'ms',
          playedAt: `2026-12-23T02:00:${sec}.000Z`,
          summaryText: `Lệch ${rawError} ms`,
          status: 'completed',
          meta: {
            elapsedMs: 10000 + rawError,
            deltaMs: rawError,
            targetMs: 10000,
          },
        });
        const mouseHistory = [
          makeTimer(37, '05', 'mouse'),
          makeTimer(62, '04', 'mouse'),
          makeTimer(110, '03', 'mouse'),
        ];
        const kbHistory = [makeTimer(18, '06', 'keyboard')];
        window.localStorage.setItem(
          'almost100.playful.v2',
          JSON.stringify({
            schemaVersion: 2,
            groups: [
              {
                group: {
                  gameId: 'perfect-second',
                  rulesVersion: 1,
                  scoringVersion: 1,
                  difficulty: 'standard',
                  inputType: 'mouse',
                  unit: 'ms',
                },
                history: mouseHistory,
                best: mouseHistory[0],
              },
              {
                group: {
                  gameId: 'perfect-second',
                  rulesVersion: 1,
                  scoringVersion: 1,
                  difficulty: 'standard',
                  inputType: 'keyboard',
                  unit: 'ms',
                },
                history: kbHistory,
                best: kbHistory[0],
              },
            ],
          }),
        );
      }
    });

    await page.goto('/vi/best/');
    await expect(page.getByTestId('record-game-card-perfect-second')).toBeVisible();
    await savePrefixedScreenshot(page, testInfo, 'records-populated', false);

    // Switch to keyboard tab
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByTestId('group-tab-perfect-second-keyboard'),
    );
    await expect(page.getByTestId('best-input-perfect-second')).toHaveText('Bàn phím');
    await savePrefixedScreenshot(page, testInfo, 'records-multiple-inputs', false);

    // Switch back to mouse for 3-item history view
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByTestId('group-tab-perfect-second-mouse'),
    );
    await page.getByTestId('history-list-perfect-second').scrollIntoViewIfNeeded();
    await savePrefixedScreenshot(page, testInfo, 'records-history', true);

    // Legacy section
    await page.getByTestId('legacy-history-section').scrollIntoViewIfNeeded();
    await savePrefixedScreenshot(page, testInfo, 'records-legacy', false);

    // Clear dialog
    await tapOrClickLocator(page, isMobile, page.getByTestId('clear-all-btn'));
    await expect(page.getByTestId('clear-history-dialog')).toBeVisible();
    await savePrefixedScreenshot(page, testInfo, 'records-clear-dialog', false);

    // Confirm cleared
    await tapOrClickLocator(page, isMobile, page.getByTestId('clear-dialog-confirm'));
    await expect(page.getByTestId('records-empty-state')).toBeVisible();
    await savePrefixedScreenshot(page, testInfo, 'records-cleared', true);

    // Storage fallback page (isolated context)
    const fallbackCtx = await browser.newContext(
      isMobile
        ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
        : { viewport: { width: 1366, height: 768 } },
    );
    const fallbackPage = await fallbackCtx.newPage();
    await fallbackPage.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get() {
          const err = new Error('Disabled');
          err.name = 'SecurityError';
          throw err;
        },
      });
    });
    await fallbackPage.goto('/vi/best/');
    await expect(fallbackPage.getByTestId('records-storage-banner')).toHaveAttribute(
      'data-storage-reason',
      'security',
    );
    await savePrefixedScreenshot(fallbackPage, testInfo, 'records-storage-fallback', true);
    await fallbackCtx.close();

    // Storage conflict page (isolated context)
    const conflictCtx = await browser.newContext(
      isMobile
        ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
        : { viewport: { width: 1366, height: 768 } },
    );
    const conflictPage = await conflictCtx.newPage();
    await conflictPage.addInitScript(() => {
      if (!window.localStorage.getItem('almost100.playful.v2')) {
        const res = {
          gameId: 'perfect-second',
          rulesVersion: 1,
          scoringVersion: 1,
          difficulty: 'standard',
          inputType: 'mouse',
          rawError: 50,
          normalizedError: 0.005,
          scale: 10000,
          score: 99.5,
          isPerfect: false,
          unit: 'ms',
          playedAt: '2026-12-23T02:00:00.000Z',
          summaryText: '50 ms',
          status: 'completed',
        };
        window.localStorage.setItem(
          'almost100.playful.v2',
          JSON.stringify({
            schemaVersion: 2,
            groups: [
              {
                group: {
                  gameId: 'perfect-second',
                  rulesVersion: 1,
                  scoringVersion: 1,
                  difficulty: 'standard',
                  inputType: 'mouse',
                  unit: 'ms',
                },
                history: [res],
                best: res,
              },
            ],
          }),
        );
      }
    });
    await conflictPage.goto('/vi/best/');
    await expect(conflictPage.getByTestId('best-score-perfect-second')).toHaveText('99,50%');
    await conflictPage.evaluate(() => {
      window.localStorage.setItem(
        'almost100.playful.v2',
        JSON.stringify({ schemaVersion: 2, groups: [] }),
      );
    });
    await tapOrClickLocator(conflictPage, isMobile, conflictPage.getByTestId('clear-all-btn'));
    await tapOrClickLocator(conflictPage, isMobile, conflictPage.getByTestId('clear-dialog-confirm'));
    await expect(conflictPage.getByTestId('records-storage-banner')).toHaveAttribute(
      'data-storage-reason',
      'conflict',
    );
    await savePrefixedScreenshot(conflictPage, testInfo, 'records-conflict', true);
    await conflictCtx.close();
  });

  test('WEB-E2E-16: captures full responsive viewport matrix without overflow', async ({
    page,
  }, testInfo) => {
    if (isMobileProject(testInfo)) {
      return;
    }

    const homeViewports = [
      { name: 'home-320', width: 320, height: 568 },
      { name: 'home-360', width: 360, height: 800 },
      { name: 'home-375', width: 375, height: 812 },
      { name: 'home-430', width: 430, height: 932 },
      { name: 'home-768', width: 768, height: 1024 },
      { name: 'home-1920', width: 1920, height: 1080 },
    ];

    for (const vp of homeViewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await assertNoHorizontalOverflow(page, vp.name);
      await saveP306Screenshot(page, `${vp.name}.png`, true);
    }

    const otherViewports = [
      { name: 'records-320', url: '/vi/best/', width: 320, height: 568 },
      { name: 'records-768', url: '/vi/best/', width: 768, height: 1024 },
      { name: 'about-320', url: '/vi/about/', width: 320, height: 568 },
      { name: 'about-768', url: '/vi/about/', width: 768, height: 1024 },
    ];

    for (const vp of otherViewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(vp.url);
      await assertNoHorizontalOverflow(page, vp.name);
      await saveP306Screenshot(page, `${vp.name}.png`, true);
    }
  });
});
