import path from 'node:path';
import { expect, type Locator, type Page, type TestInfo } from '@playwright/test';
import { savePrefixedScreenshotFile, saveScreenshotFile } from '../helpers/screenshots';

export const P4022_AFTER_DIR = path.resolve(
  process.cwd(),
  'docs/screenshots/p4-02-2/after',
);

export const PRIMARY_BG = 'rgb(100, 52, 220)';
export const SECONDARY_BG = 'rgb(255, 255, 255)';

export const ALL_REQUIRED_VIEWPORTS = [
  { name: '320x568', width: 320, height: 568 },
  { name: '360x800', width: 360, height: 800 },
  { name: '390x844', width: 390, height: 844 },
  { name: '412x915', width: 412, height: 915 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '1366x768', width: 1366, height: 768 },
  { name: '1920x1080', width: 1920, height: 1080 },
] as const;

export async function saveAfterScreenshot(
  page: Page,
  testInfo: TestInfo,
  name: string,
  opts: { fullPage?: boolean } = {},
): Promise<string> {
  return savePrefixedScreenshotFile(page, testInfo, P4022_AFTER_DIR, name, {
    fullPage: opts.fullPage ?? false,
  });
}

export async function saveNamedAfterScreenshot(
  page: Page,
  fileName: string,
  opts: { fullPage?: boolean } = {},
): Promise<string> {
  return saveScreenshotFile(page, P4022_AFTER_DIR, fileName, {
    fullPage: opts.fullPage ?? false,
  });
}

export async function assertDomOrderBefore(
  first: Locator,
  second: Locator,
  label: string,
): Promise<void> {
  const firstEl = await first.elementHandle();
  const secondEl = await second.elementHandle();
  expect(firstEl, `${label}: first element exists`).not.toBeNull();
  expect(secondEl, `${label}: second element exists`).not.toBeNull();
  const precedes = await firstEl!.evaluate((el1, el2) => {
    const pos = el1.compareDocumentPosition(el2 as Node);
    return (pos & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
  }, secondEl);
  expect(precedes, `${label}: expected DOM order first -> second`).toBe(true);
}

export async function assertFullyVisibleInViewport(
  page: Page,
  locator: Locator,
  label: string,
): Promise<{ x: number; y: number; width: number; height: number; bottom: number }> {
  await expect(locator, `${label} visible`).toBeVisible();
  const box = await locator.boundingBox();
  const vp = page.viewportSize();
  expect(box, `${label} boundingBox`).not.toBeNull();
  expect(vp, `${label} viewport`).not.toBeNull();
  const bottom = box!.y + box!.height;
  const right = box!.x + box!.width;
  expect(box!.y, `${label} top >= 0`).toBeGreaterThanOrEqual(-0.5);
  expect(box!.x, `${label} left >= 0`).toBeGreaterThanOrEqual(-0.5);
  expect(
    bottom,
    `${label} bottom (${bottom.toFixed(1)}) <= vh (${vp!.height})`,
  ).toBeLessThanOrEqual(vp!.height + 0.5);
  expect(
    right,
    `${label} right (${right.toFixed(1)}) <= vw (${vp!.width})`,
  ).toBeLessThanOrEqual(vp!.width + 0.5);
  return { ...box!, bottom };
}

export async function assertNoOverflow(page: Page, label: string): Promise<void> {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(
    scrollWidth,
    `${label}: horizontal overflow ${scrollWidth} > ${clientWidth}`,
  ).toBeLessThanOrEqual(clientWidth);
}

export async function readPersistedCount(page: Page): Promise<number> {
  return page.evaluate(() => {
    const raw = window.localStorage.getItem('almost100.playful.v2');
    if (!raw) return 0;
    const doc = JSON.parse(raw) as { groups?: Array<{ history?: unknown[] }> };
    return (doc.groups ?? []).reduce((acc, g) => acc + (g.history?.length ?? 0), 0);
  });
}

export function attachErrorCollectors(page: Page): {
  pageErrors: string[];
  consoleErrors: string[];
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
