import path from 'node:path';
import { expect, type Page, type TestInfo } from '@playwright/test';
import { tapOrClickLocator } from '../helpers/interaction';
import { ROUTES } from '../helpers/routes';
import {
  isMobileProject,
  savePrefixedScreenshotFile,
  saveScreenshotFile,
} from '../helpers/screenshots';

export const GAME_ROUTE = ROUTES.PERFECT_SECOND;
export const P303_SCREENSHOT_DIR = path.resolve(
  process.cwd(),
  'docs/screenshots/p3-03',
);

export async function saveP303Screenshot(
  page: Page,
  testInfo: TestInfo,
  name: string,
): Promise<string> {
  return savePrefixedScreenshotFile(page, testInfo, P303_SCREENSHOT_DIR, name, {
    fullPage: true,
  });
}

export async function saveResponsiveScreenshot(
  page: Page,
  name: string,
): Promise<string> {
  return saveScreenshotFile(page, P303_SCREENSHOT_DIR, name, {
    fullPage: true,
  });
}

export async function openPerfectSecondWithClock(
  page: Page,
  baseTime = 1_700_000_000_000,
): Promise<void> {
  await page.clock.install({ time: baseTime });
  await page.goto(GAME_ROUTE);
  await expect(page.getByTestId('game-shell')).toHaveAttribute(
    'data-game-state',
    'READY',
  );
  await expect(page.getByTestId('active-action-btn')).toBeEnabled({
    timeout: 15_000,
  });
  const currentTime = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(currentTime + 100);
}

export async function openPerfectSecondWithSubMsClock(
  page: Page,
  startTime = 1_000,
): Promise<void> {
  await page.addInitScript((initialNow: number) => {
    let nowMs = initialNow;
    Object.defineProperty(window, '__psTestClock', {
      value: {
        advance(deltaMs: number) {
          nowMs += deltaMs;
        },
      },
      configurable: true,
    });
    window.performance.now = () => nowMs;
  }, startTime);

  await page.goto(GAME_ROUTE);
  await expect(page.getByTestId('game-shell')).toHaveAttribute(
    'data-game-state',
    'READY',
  );
  await expect(page.getByTestId('active-action-btn')).toBeEnabled({
    timeout: 15_000,
  });
}

export async function playSubMsTimedRound(
  page: Page,
  testInfo: TestInfo,
  elapsedMs: number,
): Promise<void> {
  const isMobile = isMobileProject(testInfo);
  const startBtn = page.getByRole('button', { name: 'Bắt đầu' });
  await expect(startBtn).toBeVisible();
  await tapOrClickLocator(page, isMobile, startBtn);

  const stopBtn = page.getByRole('button', { name: 'Dừng' });
  await expect(stopBtn).toBeVisible();
  await page.evaluate((delta: number) => {
    (
      window as unknown as { __psTestClock: { advance(ms: number): void } }
    ).__psTestClock.advance(delta);
  }, elapsedMs);
  await tapOrClickLocator(page, isMobile, stopBtn);

  await expect(page.getByTestId('game-shell')).toHaveAttribute(
    'data-game-state',
    'COMPLETED',
  );
  // Model normal human pause to read the result before any subsequent deliberate
  // Retry tap when using a manually frozen sub-ms test clock.
  await page.evaluate(() => {
    (
      window as unknown as { __psTestClock?: { advance(ms: number): void } }
    ).__psTestClock?.advance(350);
  });
}

export async function playTimedRound(
  page: Page,
  testInfo: TestInfo,
  elapsedMs: number,
): Promise<void> {
  const isMobile = isMobileProject(testInfo);
  const startBtn = page.getByRole('button', { name: 'Bắt đầu' });
  await expect(startBtn).toBeVisible();
  await tapOrClickLocator(page, isMobile, startBtn);

  const stopBtn = page.getByRole('button', { name: 'Dừng' });
  await expect(stopBtn).toBeVisible();
  await page.clock.fastForward(elapsedMs);
  await tapOrClickLocator(page, isMobile, stopBtn);

  await expect(page.getByTestId('game-shell')).toHaveAttribute(
    'data-game-state',
    'COMPLETED',
  );
  // Model normal human pause to read the result before any subsequent deliberate
  // Retry tap when using a paused Playwright clock.
  await page.clock.fastForward(350);
}
