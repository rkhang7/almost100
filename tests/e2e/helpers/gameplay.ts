import fs from 'node:fs';
import path from 'node:path';
import { expect, type CDPSession, type Locator, type Page, type TestInfo } from '@playwright/test';

export const HISTORY_STORAGE_KEY = 'almost100.playful.v1';
export const LEGACY_FIXTURE_ORIGIN =
  process.env.LEGACY_FIXTURE_ORIGIN ?? 'http://127.0.0.1:3101';
export const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots/p2-03');
export const P2041_SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots/p2-04-1');

export function legacyViewUrl(view: string): string {
  return `${LEGACY_FIXTURE_ORIGIN}/prototype.html?view=${view}`;
}

export interface Point {
  x: number;
  y: number;
}

export interface HistoryEntry {
  g: number;
  n: number;
}

export interface DetectedCircle {
  centerCss: Point;
  radiusCss: number;
  centerCanvas: Point;
  radiusCanvas: number;
}

export function isMobileProject(testInfo: TestInfo): boolean {
  return testInfo.project.name === 'mobile-chromium';
}

export function getScreenshotPrefix(testInfo: TestInfo): 'desktop' | 'mobile' {
  return isMobileProject(testInfo) ? 'mobile' : 'desktop';
}

export async function saveEvidenceScreenshot(
  page: Page,
  testInfo: TestInfo,
  name: string,
): Promise<string> {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const fileName = `${getScreenshotPrefix(testInfo)}-${name}.png`;
  const filePath = path.join(SCREENSHOT_DIR, fileName);
  await page.screenshot({
    path: filePath,
    fullPage: true,
    animations: 'disabled',
  });
  return filePath;
}

export async function saveP2041Screenshot(
  page: Page,
  testInfo: TestInfo,
  name: string,
): Promise<string> {
  fs.mkdirSync(P2041_SCREENSHOT_DIR, { recursive: true });
  const fileName = `${getScreenshotPrefix(testInfo)}-${name}.png`;
  const filePath = path.join(P2041_SCREENSHOT_DIR, fileName);
  await page.screenshot({
    path: filePath,
    fullPage: true,
    animations: 'disabled',
  });
  return filePath;
}

export async function simulateVisibilityHidden(page: Page): Promise<void> {
  await page.evaluate(() => {
    const prevHidden = Object.getOwnPropertyDescriptor(document, 'hidden');
    const prevVisibilityState = Object.getOwnPropertyDescriptor(document, 'visibilityState');

    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => true,
    });
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'hidden',
    });

    try {
      document.dispatchEvent(new Event('visibilitychange'));
    } finally {
      if (prevHidden) {
        Object.defineProperty(document, 'hidden', prevHidden);
      } else {
        delete (document as unknown as Record<string, unknown>).hidden;
      }
      if (prevVisibilityState) {
        Object.defineProperty(document, 'visibilityState', prevVisibilityState);
      } else {
        delete (document as unknown as Record<string, unknown>).visibilityState;
      }
    }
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
    throw new Error(`startPartialStroke requires at least 2 points, got ${points.length}`);
  }

  const first = points[0];
  if (isMobile) {
    const cdp: CDPSession = await page.context().newCDPSession(page);
    let closed = false;
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: first.x, y: first.y, id: 0 }],
    });
    for (let i = 1; i < points.length; i += 1) {
      const pt = points[i];
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: pt.x, y: pt.y, id: 0 }],
      });
    }
    return {
      release: async () => {
        if (closed) return;
        closed = true;
        try {
          await cdp.send('Input.dispatchTouchEvent', {
            type: 'touchEnd',
            touchPoints: [],
          });
        } finally {
          await cdp.detach();
        }
        await page.waitForTimeout(350);
      },
      cancel: async () => {
        if (closed) return;
        closed = true;
        try {
          await cdp.send('Input.dispatchTouchEvent', {
            type: 'touchCancel',
            touchPoints: [],
          });
        } finally {
          await cdp.detach();
        }
        await page.waitForTimeout(350);
      },
    };
  }

  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  for (let i = 1; i < points.length; i += 1) {
    const pt = points[i];
    await page.mouse.move(pt.x, pt.y);
  }
  let released = false;
  return {
    release: async () => {
      if (released) return;
      released = true;
      await page.mouse.up();
    },
    cancel: async () => {
      if (released) return;
      released = true;
      await page.locator('.art canvas').dispatchEvent('pointercancel', {
        bubbles: true,
        isPrimary: true,
        pointerId: 1,
      });
      await page.mouse.up();
    },
  };
}

export function parseViScore(text: string): number {
  const cleaned = text.replace('%', '').replace(/\s+/g, '').replace(',', '.');
  const value = Number.parseFloat(cleaned);
  expect(Number.isFinite(value), `Expected finite score from "${text}", got ${value}`).toBe(true);
  expect(value, `Expected score >= 0 from "${text}", got ${value}`).toBeGreaterThanOrEqual(0);
  expect(value, `Expected score <= 100 from "${text}", got ${value}`).toBeLessThanOrEqual(100);
  return value;
}

export async function readHistory(page: Page): Promise<HistoryEntry[]> {
  return page.evaluate((key) => {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    return JSON.parse(raw) as HistoryEntry[];
  }, HISTORY_STORAGE_KEY);
}

export async function tapOrClick(
  page: Page,
  isMobile: boolean,
  x: number,
  y: number,
): Promise<void> {
  if (isMobile) {
    await page.touchscreen.tap(x, y);
  } else {
    await page.mouse.click(x, y);
  }
}

export async function tapOrClickLocator(
  page: Page,
  isMobile: boolean,
  locator: Locator,
): Promise<void> {
  if (isMobile) {
    await locator.scrollIntoViewIfNeeded();
    const box = await locator.boundingBox();
    if (!box) {
      throw new Error('tapOrClickLocator: locator has no boundingBox');
    }
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  } else {
    await locator.click();
  }
}

export async function drawStroke(
  page: Page,
  isMobile: boolean,
  points: Point[],
): Promise<void> {
  if (points.length < 2) {
    throw new Error(`drawStroke requires at least 2 points, got ${points.length}`);
  }

  const first = points[0];
  if (isMobile) {
    const cdp = await page.context().newCDPSession(page);
    try {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: first.x, y: first.y, id: 0 }],
      });
      for (let i = 1; i < points.length; i += 1) {
        const pt = points[i];
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: pt.x, y: pt.y, id: 0 }],
        });
      }
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      });
    } finally {
      await cdp.detach();
    }
    await page.waitForTimeout(350);
    return;
  }

  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  for (let i = 1; i < points.length; i += 1) {
    const pt = points[i];
    await page.mouse.move(pt.x, pt.y);
  }
  await page.mouse.up();
}

export interface CircleStrokeOptions {
  radiusRatio: number;
  steps?: number;
  clockwise?: boolean;
  sweepRad?: number;
  startAngle?: number;
}

export function generateCirclePoints(
  box: { x: number; y: number; width: number; height: number },
  opts: CircleStrokeOptions,
): Point[] {
  const steps = opts.steps ?? 120;
  const clockwise = opts.clockwise ?? true;
  const sweepRad = opts.sweepRad ?? Math.PI * 2;
  const startAngle = opts.startAngle ?? 0;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const radius = Math.min(box.width, box.height) * opts.radiusRatio;
  const dir = clockwise ? 1 : -1;

  const points: Point[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const angle = startAngle + dir * (sweepRad * i) / steps;
    points.push({
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
    });
  }
  return points;
}

export async function detectCircleCenterFromCanvas(
  canvas: Locator,
): Promise<DetectedCircle> {
  const result = await canvas.evaluate((el) => {
    const cv = el as HTMLCanvasElement;
    const ctx = cv.getContext('2d');
    if (!ctx) {
      throw new Error('Could not get 2D context from canvas');
    }
    const { width, height } = cv;
    const data = ctx.getImageData(0, 0, width, height).data;
    let minX = width;
    let maxX = -1;
    let minY = height;
    let maxY = -1;

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const alpha = data[(y * width + x) * 4 + 3];
        if (alpha > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX < minX || maxY < minY) {
      throw new Error('No drawn circle pixels detected on canvas');
    }

    const cxCanvas = (minX + maxX) / 2;
    const cyCanvas = (minY + maxY) / 2;
    const radiusCanvas = ((maxX - minX) + (maxY - minY)) / 4;

    const rect = cv.getBoundingClientRect();
    const scaleX = rect.width / width;
    const scaleY = rect.height / height;

    return {
      centerCss: {
        x: rect.left + cxCanvas * scaleX,
        y: rect.top + cyCanvas * scaleY,
      },
      radiusCss: radiusCanvas * Math.min(scaleX, scaleY),
      centerCanvas: { x: cxCanvas, y: cyCanvas },
      radiusCanvas,
    };
  });

  return result;
}
