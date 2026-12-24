import fs from 'node:fs';
import path from 'node:path';
import { expect, type Locator, type Page, type TestInfo } from '@playwright/test';
import { isMobileProject } from '../helpers/gameplay';

export const SCREENSHOT_DIR = path.resolve(
  process.cwd(),
  'docs/screenshots/p4-02-3',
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

export function attachErrorCollectors(page: Page): {
  readonly pageErrors: string[];
  readonly consoleErrors: string[];
} {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  return { pageErrors, consoleErrors };
}

export async function readPersistedCount(page: Page): Promise<number> {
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

export async function assertNoOverflow(
  page: Page,
  label: string,
): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(
    metrics.scrollWidth,
    `${label}: horizontal overflow ${metrics.scrollWidth} > ${metrics.clientWidth}`,
  ).toBeLessThanOrEqual(metrics.clientWidth);
}

export async function assertFullyVisibleInViewport(
  page: Page,
  locator: Locator,
  label: string,
): Promise<void> {
  await expect(locator, `${label} must be visible`).toBeVisible();
  const box = await locator.boundingBox();
  expect(box, `${label} boundingBox must exist`).not.toBeNull();
  const vp = page.viewportSize();
  expect(vp, 'viewportSize must exist').not.toBeNull();
  expect(box!.y, `${label} top ${box!.y} must be >= 0`).toBeGreaterThanOrEqual(-1);
  expect(
    box!.y + box!.height,
    `${label} bottom ${box!.y + box!.height} must fit in ${vp!.height}`,
  ).toBeLessThanOrEqual(vp!.height + 1);
}

export async function saveEvidenceScreenshot(
  page: Page,
  name: string,
  options: { readonly fullPage?: boolean } = { fullPage: false },
): Promise<void> {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, `${name}.png`),
    fullPage: options.fullPage ?? false,
  });
}

export async function saveProjectScreenshot(
  page: Page,
  testInfo: TestInfo,
  name: string,
  options: { readonly fullPage?: boolean } = { fullPage: false },
): Promise<void> {
  const prefix = isMobileProject(testInfo) ? 'mobile' : 'desktop';
  await saveEvidenceScreenshot(page, `${prefix}-${name}`, options);
}
