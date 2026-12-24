import path from 'node:path';
import { expect, type Locator, type Page, type TestInfo } from '@playwright/test';
import {
  PERFECT_CIRCLE_CENTER_X,
  PERFECT_CIRCLE_CENTER_Y,
  PERFECT_CIRCLE_LOGICAL_SIZE,
} from '../../../src/games/perfect-circle/index.ts';
import type { Point } from '../helpers/canvas';
import { logicalPointsToCss } from '../helpers/canvas';
import {
  drawCssStroke,
  startPointerDragSession,
  waitForCanvasReady,
} from '../helpers/interaction';
import { ROUTES } from '../helpers/routes';
import {
  savePrefixedScreenshotFile,
  saveScreenshotFile,
} from '../helpers/screenshots';

export const GAME_ROUTE = ROUTES.PERFECT_CIRCLE;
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
  return savePrefixedScreenshotFile(page, testInfo, P305_SCREENSHOT_DIR, name, opts);
}

export async function saveNamedScreenshot(
  page: Page,
  fileName: string,
  opts: { fullPage?: boolean } = {},
): Promise<string> {
  return saveScreenshotFile(page, P305_SCREENSHOT_DIR, fileName, opts);
}

export async function openPerfectCircle(page: Page): Promise<void> {
  await page.goto(GAME_ROUTE);
  await expect(page.getByTestId('game-shell')).toHaveAttribute(
    'data-game-state',
    'READY',
  );
  await waitForCanvasReady(page);
}

export async function logicalStrokeToCss(
  canvas: Locator,
  points: readonly Point[],
): Promise<Point[]> {
  return logicalPointsToCss(canvas, points, PERFECT_CIRCLE_LOGICAL_SIZE);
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
  await drawCssStroke(page, isMobile, cssPoints);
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
  const session = await startPointerDragSession(page, isMobile, cssPoints);

  return {
    async finish(finalPt?: Point) {
      if (finalPt) {
        const [cPt] = await logicalStrokeToCss(
          page.getByTestId('game-canvas'),
          [finalPt],
        );
        await session.releaseAt(cPt);
        return;
      }
      await session.releaseAt();
    },
    async cancel() {
      await session.cancel();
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
