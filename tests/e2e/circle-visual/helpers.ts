import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { isMobileProject, tapOrClickLocator } from '../helpers/gameplay';
import {
  buildLogicalCirclePoints,
  drawLogicalStroke,
  openPerfectCircle,
} from '../perfect-circle/helpers';

export const AFTER_SCREENSHOT_DIR = path.resolve(
  process.cwd(),
  'docs/screenshots/p4-02-4a/after',
);

export const ALL_VIEWPORTS = [
  { name: '320x568', width: 320, height: 568 },
  { name: '360x800', width: 360, height: 800 },
  { name: '390x844', width: 390, height: 844 },
  { name: '412x915', width: 412, height: 915 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '1366x768', width: 1366, height: 768 },
  { name: '1920x1080', width: 1920, height: 1080 },
] as const;

export function attachErrorCollectors(page: import('@playwright/test').Page): {
  readonly pageErrors: string[];
  readonly consoleErrors: string[];
} {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  return { pageErrors, consoleErrors };
}

export async function readPersistedCount(
  page: import('@playwright/test').Page,
): Promise<number> {
  return page.evaluate(() => {
    const raw = window.localStorage.getItem('almost100.playful.v2');
    if (!raw) return 0;
    try {
      const doc = JSON.parse(raw);
      if (!Array.isArray(doc?.groups)) return 0;
      return doc.groups.reduce(
        (sum: number, g: { history?: unknown[] }) =>
          sum + (Array.isArray(g?.history) ? g.history.length : 0),
        0,
      );
    } catch {
      return -1;
    }
  });
}

/**
 * Counts canvas pixels matching a target RGB color family (within tolerance)
 * so visual assertions verify actual Canvas 2D rendering, not just DOM labels.
 */
export async function countCanvasColorPixels(
  page: import('@playwright/test').Page,
  testId: string,
  predicateName: 'green' | 'purple' | 'orange' | 'red' | 'blue',
): Promise<number> {
  return page.evaluate(
    ({ tid, pred }) => {
      const canvas = document.querySelector(
        `[data-testid="${tid}"]`,
      ) as HTMLCanvasElement | null;
      if (!canvas || canvas.width === 0 || canvas.height === 0) return -1;
      const ctx = canvas.getContext('2d');
      if (!ctx) return -1;
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let count = 0;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        if (pred === 'green' && g > 100 && g > r + 40 && g > b + 20) count += 1;
        else if (pred === 'purple' && r > 70 && r < 145 && g < 90 && b > 170) count += 1;
        else if (pred === 'orange' && r > 210 && g > 90 && g < 160 && b < 80) count += 1;
        else if (pred === 'red' && r > 180 && g < 85 && b < 85) count += 1;
        else if (pred === 'blue' && b > 175 && b > r + 60 && g < 130) count += 1;
      }
      return count;
    },
    { tid: testId, pred: predicateName },
  );
}

export async function getCanvasPixelDigest(
  page: import('@playwright/test').Page,
  testId: string,
): Promise<string> {
  return page.evaluate((tid) => {
    const canvas = document.querySelector(
      `[data-testid="${tid}"]`,
    ) as HTMLCanvasElement | null;
    if (!canvas) return '';
    return canvas.toDataURL('image/png');
  }, testId);
}

export async function saveAfterScreenshot(
  page: import('@playwright/test').Page,
  testInfo: import('@playwright/test').TestInfo,
  name: string,
  fullPage = false,
): Promise<void> {
  fs.mkdirSync(AFTER_SCREENSHOT_DIR, { recursive: true });
  const prefix = isMobileProject(testInfo) ? 'mobile' : 'desktop';
  await page.screenshot({
    path: path.join(AFTER_SCREENSHOT_DIR, `${prefix}-${name}.png`),
    fullPage,
  });
}

export async function saveNamedAfterScreenshot(
  page: import('@playwright/test').Page,
  name: string,
  fullPage = false,
): Promise<void> {
  fs.mkdirSync(AFTER_SCREENSHOT_DIR, { recursive: true });
  await page.screenshot({
    path: path.join(AFTER_SCREENSHOT_DIR, `${name}.png`),
    fullPage,
  });
}

export async function drawStandardCircle(
  page: import('@playwright/test').Page,
  testInfo: import('@playwright/test').TestInfo,
): Promise<void> {
  const isMobile = isMobileProject(testInfo);
  await drawLogicalStroke(
    page,
    isMobile,
    buildLogicalCirclePoints({
      radius: 260,
      steps: 108,
      sweepDeg: 356,
      closeExactly: false,
      radiusFn: (deg) =>
        260 +
        Math.sin((deg * Math.PI) / 180) * 14 +
        Math.cos((deg * 2 * Math.PI) / 180) * 9,
    }),
  );
  await expect(page.getByTestId('game-shell')).toHaveAttribute(
    'data-game-state',
    'COMPLETED',
  );
}

export async function drawNearPerfectCircle(
  page: import('@playwright/test').Page,
  testInfo: import('@playwright/test').TestInfo,
): Promise<void> {
  const isMobile = isMobileProject(testInfo);
  await drawLogicalStroke(
    page,
    isMobile,
    buildLogicalCirclePoints({
      radius: 260,
      steps: 120,
      sweepDeg: 360,
      closeExactly: true,
      radiusFn: (deg) => 260 + Math.sin((deg * Math.PI) / 180) * 0.4,
    }),
  );
  await expect(page.getByTestId('game-shell')).toHaveAttribute(
    'data-game-state',
    'COMPLETED',
  );
}

export async function waitOneFrame(
  page: import('@playwright/test').Page,
): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

export async function clickControl(
  page: import('@playwright/test').Page,
  testInfo: import('@playwright/test').TestInfo,
  testId: string,
): Promise<void> {
  await tapOrClickLocator(
    page,
    isMobileProject(testInfo),
    page.getByTestId(testId),
  );
}
