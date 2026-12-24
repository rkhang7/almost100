import path from 'node:path';
import { expect, type Locator, type Page } from '@playwright/test';
import { saveScreenshotFile } from './screenshots';

export const P2043_SCREENSHOT_DIR = path.resolve(
  process.cwd(),
  'docs/screenshots/p2-04-3',
);

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ViewportSpec {
  name: string;
  width: number;
  height: number;
  isMobileLayout: boolean;
  normalFit: boolean;
}

export const VIEWPORT_MATRIX: ViewportSpec[] = [
  { name: 'small-320', width: 320, height: 568, isMobileLayout: true, normalFit: false },
  { name: 'mobile-360', width: 360, height: 800, isMobileLayout: true, normalFit: true },
  { name: 'mobile-390', width: 390, height: 844, isMobileLayout: true, normalFit: true },
  { name: 'mobile-430', width: 430, height: 932, isMobileLayout: true, normalFit: true },
  { name: 'landscape-844', width: 844, height: 390, isMobileLayout: false, normalFit: true },
  { name: 'tablet-768', width: 768, height: 1024, isMobileLayout: true, normalFit: true },
  { name: 'desktop-1366', width: 1366, height: 768, isMobileLayout: false, normalFit: true },
  { name: 'desktop-1920', width: 1920, height: 1080, isMobileLayout: false, normalFit: true },
];

export const RESPONSIVE_AUDIT_VIEWPORTS: readonly {
  readonly name: string;
  readonly width: number;
  readonly height: number;
}[] = [
  { name: '320x568', width: 320, height: 568 },
  { name: '360x800', width: 360, height: 800 },
  { name: '375x812', width: 375, height: 812 },
  { name: '390x844', width: 390, height: 844 },
  { name: '430x932', width: 430, height: 932 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '1024x768', width: 1024, height: 768 },
  { name: '1366x768', width: 1366, height: 768 },
  { name: '1920x1080', width: 1920, height: 1080 },
];

export async function getRequiredBox(
  locator: Locator,
  label: string,
): Promise<Box> {
  await expect(locator, `${label} should be visible`).toBeVisible();
  const box = await locator.boundingBox();
  expect(box, `${label} should have a boundingBox`).not.toBeNull();
  return box!;
}

export function boxesOverlap(a: Box, b: Box, tolerance = 1): boolean {
  const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const overlapY =
    Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return overlapX > tolerance && overlapY > tolerance;
}

export function assertInsideViewport(
  box: Box,
  viewport: { width: number; height: number },
  label: string,
  tolerance = 2,
): void {
  expect(
    box.x,
    `${label} left edge (${box.x}) should be >= -${tolerance}`,
  ).toBeGreaterThanOrEqual(-tolerance);
  expect(
    box.y,
    `${label} top edge (${box.y}) should be >= -${tolerance}`,
  ).toBeGreaterThanOrEqual(-tolerance);
  expect(
    box.x + box.width,
    `${label} right edge (${box.x + box.width}) should fit within ${viewport.width}`,
  ).toBeLessThanOrEqual(viewport.width + tolerance);
  expect(
    box.y + box.height,
    `${label} bottom edge (${box.y + box.height}) should fit within ${viewport.height}`,
  ).toBeLessThanOrEqual(viewport.height + tolerance);
}

export async function assertNoHorizontalOverflow(
  page: Page,
  label: string,
): Promise<void> {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(
    scrollWidth,
    `${label}: horizontal overflow scrollWidth=${scrollWidth} > clientWidth=${clientWidth}`,
  ).toBeLessThanOrEqual(clientWidth);
}

export function assertTouchTargetSize(
  box: Box,
  label: string,
  minSize = 44,
): void {
  expect(
    box.width,
    `${label} width (${box.width}) should be >= ${minSize}`,
  ).toBeGreaterThanOrEqual(minSize - 0.5);
  expect(
    box.height,
    `${label} height (${box.height}) should be >= ${minSize}`,
  ).toBeGreaterThanOrEqual(minSize - 0.5);
}

export async function saveP2043Screenshot(
  page: Page,
  fileName: string,
  fullPage = false,
): Promise<string> {
  return saveScreenshotFile(page, P2043_SCREENSHOT_DIR, fileName, {
    fullPage,
  });
}
