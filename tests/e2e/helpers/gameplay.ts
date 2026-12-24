import path from 'node:path';
import type { Page, TestInfo } from '@playwright/test';
import {
  detectCircleCenterFromCanvas,
  generateCirclePoints,
  type CircleStrokeOptions,
  type DetectedCircle,
  type Point,
} from './canvas';
import {
  drawCssStroke,
  parseViScore,
  simulateVisibilityHidden,
  startPointerDragSession,
  tapOrClick,
  tapOrClickLocator,
  type ActiveDragSession,
} from './interaction';
import {
  getScreenshotPrefix,
  isMobileProject,
  savePrefixedScreenshotFile,
} from './screenshots';

export {
  detectCircleCenterFromCanvas,
  generateCirclePoints,
  getScreenshotPrefix,
  isMobileProject,
  parseViScore,
  simulateVisibilityHidden,
  tapOrClick,
  tapOrClickLocator,
};
export type { CircleStrokeOptions, DetectedCircle, Point };

// Isolated legacy prototype fixture constants & helpers
export const HISTORY_STORAGE_KEY = 'almost100.playful.v1';
export const LEGACY_FIXTURE_ORIGIN =
  process.env.LEGACY_FIXTURE_ORIGIN ?? 'http://127.0.0.1:3101';
export const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots/p2-03');
export const P2041_SCREENSHOT_DIR = path.resolve(
  process.cwd(),
  'docs/screenshots/p2-04-1',
);

export function legacyViewUrl(view: string): string {
  return `${LEGACY_FIXTURE_ORIGIN}/prototype.html?view=${view}`;
}

export interface HistoryEntry {
  g: number;
  n: number;
}

export async function saveEvidenceScreenshot(
  page: Page,
  testInfo: TestInfo,
  name: string,
): Promise<string> {
  return savePrefixedScreenshotFile(page, testInfo, SCREENSHOT_DIR, name, {
    fullPage: true,
  });
}

export async function saveP2041Screenshot(
  page: Page,
  testInfo: TestInfo,
  name: string,
): Promise<string> {
  return savePrefixedScreenshotFile(page, testInfo, P2041_SCREENSHOT_DIR, name, {
    fullPage: true,
  });
}

export interface ActiveStrokeHandle {
  release: () => Promise<void>;
  cancel: () => Promise<void>;
}

export async function startPartialStroke(
  page: Page,
  isMobile: boolean,
  points: Point[],
): Promise<ActiveStrokeHandle> {
  if (points.length < 2) {
    throw new Error(
      `startPartialStroke requires at least 2 points, got ${points.length}`,
    );
  }
  const session: ActiveDragSession = await startPointerDragSession(
    page,
    isMobile,
    points,
    '.art canvas',
  );
  return {
    release: () => session.releaseAt(),
    cancel: () => session.cancel(),
  };
}

export async function readHistory(page: Page): Promise<HistoryEntry[]> {
  return page.evaluate((key) => {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    return JSON.parse(raw) as HistoryEntry[];
  }, HISTORY_STORAGE_KEY);
}

export async function drawStroke(
  page: Page,
  isMobile: boolean,
  points: Point[],
): Promise<void> {
  await drawCssStroke(page, isMobile, points);
}
