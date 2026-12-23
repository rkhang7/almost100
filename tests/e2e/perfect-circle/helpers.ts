import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type CDPSession, type Locator, type Page, type TestInfo } from '@playwright/test';
import {
  PERFECT_CIRCLE_CENTER_X,
  PERFECT_CIRCLE_CENTER_Y,
  PERFECT_CIRCLE_LOGICAL_SIZE,
} from '../../../src/games/perfect-circle/index.ts';
import { getScreenshotPrefix, type Point } from '../helpers/gameplay';

export const GAME_ROUTE = '/vi/perfect-circle/';
export const P305_SCREENSHOT_DIR = path.resolve(
  process.cwd(),
  'docs/screenshots/p3-05',
);

export async function saveP305Screenshot(
  page: Page,
  testInfo: TestInfo,
  name: string,
  opts: { fullPage?: boolean } = {},
): Promise<string> {
  fs.mkdirSync(P305_SCREENSHOT_DIR, { recursive: true });
  const fileName = `${getScreenshotPrefix(testInfo)}-${name}.png`;
  const filePath = path.join(P305_SCREENSHOT_DIR, fileName);
  await page.screenshot({
    path: filePath,
    fullPage: opts.fullPage ?? true,
    animations: 'disabled',
  });
  return filePath;
}

export async function saveNamedScreenshot(
  page: Page,
  fileName: string,
  opts: { fullPage?: boolean } = {},
): Promise<string> {
  fs.mkdirSync(P305_SCREENSHOT_DIR, { recursive: true });
  const filePath = path.join(P305_SCREENSHOT_DIR, `${fileName}.png`);
  await page.screenshot({
    path: filePath,
    fullPage: opts.fullPage ?? true,
    animations: 'disabled',
  });
  return filePath;
}

export async function openPerfectCircle(page: Page): Promise<void> {
  await page.goto(GAME_ROUTE);
  await expect(page.getByTestId('game-shell')).toHaveAttribute(
    'data-game-state',
    'READY',
  );
  await expect(page.getByTestId('game-canvas')).toBeVisible();
  await page.waitForFunction(() => {
    const cv = document.querySelector('[data-testid="game-canvas"]') as HTMLCanvasElement | null;
    if (!cv || cv.width === 0 || cv.height === 0) return false;
    return true;
  });
}

export async function logicalStrokeToCss(
  canvas: Locator,
  points: readonly Point[],
): Promise<Point[]> {
  const box = await canvas.boundingBox();
  if (!box) {
    throw new Error('logicalStrokeToCss: canvas has no boundingBox');
  }
  return points.map((pt) => ({
    x: box.x + (pt.x / PERFECT_CIRCLE_LOGICAL_SIZE) * box.width,
    y: box.y + (pt.y / PERFECT_CIRCLE_LOGICAL_SIZE) * box.height,
  }));
}

export function buildLogicalCirclePoints(options: {
  radius?: number;
  steps?: number;
  sweepDeg?: number;
  startDeg?: number;
  clockwise?: boolean;
  closeExactly?: boolean;
  radiusFn?: (deg: number, i: number) => number;
} = {}): Point[] {
  const radius = options.radius ?? 260;
  const steps = options.steps ?? 96;
  const sweepDeg = options.sweepDeg ?? 360;
  const startDeg = options.startDeg ?? 0;
  const dir = options.clockwise === false ? -1 : 1;
  const closeExactly = options.closeExactly !== false;
  const pts: Point[] = [];
  for (let i = 0; i <= steps; i += 1) {
    if (closeExactly && sweepDeg === 360 && i === steps) {
      pts.push({ x: pts[0].x, y: pts[0].y });
      break;
    }
    const deg = startDeg + dir * ((sweepDeg * i) / steps);
    const rad = (deg * Math.PI) / 180;
    const r = options.radiusFn ? options.radiusFn(deg, i) : radius;
    pts.push({
      x: PERFECT_CIRCLE_CENTER_X + Math.cos(rad) * r,
      y: PERFECT_CIRCLE_CENTER_Y + Math.sin(rad) * r,
    });
  }
  return pts;
}

export async function drawLogicalStroke(
  page: Page,
  isMobile: boolean,
  logicalPoints: readonly Point[],
): Promise<void> {
  const cssPoints = await logicalStrokeToCss(
    page.getByTestId('game-canvas'),
    logicalPoints,
  );
  if (cssPoints.length === 0) return;

  if (isMobile) {
    const cdp: CDPSession = await page.context().newCDPSession(page);
    try {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: cssPoints[0].x, y: cssPoints[0].y, id: 0 }],
      });
      for (let i = 1; i < cssPoints.length; i += 1) {
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: cssPoints[i].x, y: cssPoints[i].y, id: 0 }],
        });
      }
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      });
    } finally {
      await cdp.detach();
    }
    await page.waitForTimeout(150);
    return;
  }

  await page.mouse.move(cssPoints[0].x, cssPoints[0].y);
  await page.mouse.down();
  for (let i = 1; i < cssPoints.length; i += 1) {
    await page.mouse.move(cssPoints[i].x, cssPoints[i].y);
  }
  await page.mouse.up();
}

export async function startPartialLogicalStroke(
  page: Page,
  isMobile: boolean,
  logicalPoints: readonly Point[],
): Promise<{
  finish(finalPt?: Point): Promise<void>;
  cancel(): Promise<void>;
}> {
  const cssPoints = await logicalStrokeToCss(
    page.getByTestId('game-canvas'),
    logicalPoints,
  );
  let closed = false;

  if (isMobile) {
    const cdp: CDPSession = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: cssPoints[0].x, y: cssPoints[0].y, id: 0 }],
    });
    for (let i = 1; i < cssPoints.length; i += 1) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: cssPoints[i].x, y: cssPoints[i].y, id: 0 }],
      });
    }
    return {
      async finish(finalPt?: Point) {
        if (closed) return;
        closed = true;
        try {
          if (finalPt) {
            const [cPt] = await logicalStrokeToCss(
              page.getByTestId('game-canvas'),
              [finalPt],
            );
            await cdp.send('Input.dispatchTouchEvent', {
              type: 'touchMove',
              touchPoints: [{ x: cPt.x, y: cPt.y, id: 0 }],
            });
          }
          await cdp.send('Input.dispatchTouchEvent', {
            type: 'touchEnd',
            touchPoints: [],
          });
        } finally {
          await cdp.detach();
        }
        await page.waitForTimeout(150);
      },
      async cancel() {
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
        await page.waitForTimeout(150);
      },
    };
  }

  await page.mouse.move(cssPoints[0].x, cssPoints[0].y);
  await page.mouse.down();
  for (let i = 1; i < cssPoints.length; i += 1) {
    await page.mouse.move(cssPoints[i].x, cssPoints[i].y);
  }
  return {
    async finish(finalPt?: Point) {
      if (closed) return;
      closed = true;
      if (finalPt) {
        const [cPt] = await logicalStrokeToCss(
          page.getByTestId('game-canvas'),
          [finalPt],
        );
        await page.mouse.move(cPt.x, cPt.y);
      }
      await page.mouse.up();
    },
    async cancel() {
      if (closed) return;
      closed = true;
      await page.getByTestId('game-canvas').dispatchEvent('pointercancel', {
        bubbles: true,
        isPrimary: true,
        pointerId: 1,
        pointerType: 'mouse',
      });
      await page.mouse.up();
    },
  };
}

export async function assertRetryVisibleInViewport(
  page: Page,
  label: string,
): Promise<{ y: number; bottom: number; viewportHeight: number }> {
  const retryBtn = page.getByRole('button', { name: 'Chơi lại' });
  await expect(retryBtn).toBeVisible();
  const box = await retryBtn.boundingBox();
  const viewport = page.viewportSize();
  expect(box, `${label}: retry boundingBox`).not.toBeNull();
  expect(viewport, `${label}: viewport`).not.toBeNull();

  const bottom = box!.y + box!.height;
  expect(box!.y, `${label}: retry top >= 0`).toBeGreaterThanOrEqual(0);
  expect(
    bottom,
    `${label}: retry bottom (${bottom.toFixed(1)}) <= viewport height (${viewport!.height})`,
  ).toBeLessThanOrEqual(viewport!.height);

  return { y: box!.y, bottom, viewportHeight: viewport!.height };
}
