import path from 'node:path';
import { expect, type Locator, type Page, type TestInfo } from '@playwright/test';
import {
  FIND_CENTER_INITIAL_KEYBOARD_AIM,
  FIND_CENTER_LOGICAL_SIZE,
  generateFindCenterChallenge,
  type FindCenterChallenge,
} from '../../../src/games/find-center/index.ts';
import type { Point } from '../helpers/canvas';
import { logicalPointToCss } from '../helpers/canvas';
import {
  startPointerDragSession,
  waitForCanvasReady,
} from '../helpers/interaction';
import { ROUTES } from '../helpers/routes';
import {
  savePrefixedScreenshotFile,
  saveScreenshotFile,
} from '../helpers/screenshots';

export const GAME_ROUTE = ROUTES.FIND_CENTER;
export const P304_SCREENSHOT_DIR = path.resolve(
  process.cwd(),
  'docs/screenshots/p3-04',
);

export async function saveP304Screenshot(
  page: Page,
  testInfo: TestInfo,
  name: string,
): Promise<string> {
  return savePrefixedScreenshotFile(page, testInfo, P304_SCREENSHOT_DIR, name, {
    fullPage: true,
  });
}

export async function saveNamedScreenshot(
  page: Page,
  fileName: string,
): Promise<string> {
  return saveScreenshotFile(page, P304_SCREENSHOT_DIR, fileName, {
    fullPage: true,
  });
}

export async function installDeterministicSeedSequence(
  page: Page,
  seedPairs: readonly (readonly [number, number])[],
): Promise<readonly FindCenterChallenge[]> {
  const expected = seedPairs.map(([a, b]) =>
    generateFindCenterChallenge(
      `fc-${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`,
    ),
  );

  await page.addInitScript((pairs: readonly (readonly [number, number])[]) => {
    let seedIndex = 0;
    Object.defineProperty(window, '__fcAdvanceSeed', {
      configurable: true,
      value: () => {
        if (seedIndex < pairs.length - 1) {
          seedIndex += 1;
        }
      },
    });

    const cryptoObj = window.crypto;
    if (cryptoObj) {
      Object.defineProperty(cryptoObj, 'getRandomValues', {
        configurable: true,
        value: <T extends ArrayBufferView>(arr: T): T => {
          const view = new Uint32Array(
            arr.buffer,
            arr.byteOffset,
            Math.floor(arr.byteLength / 4),
          );
          const pair = pairs[Math.min(seedIndex, pairs.length - 1)];
          if (view.length >= 2) {
            view[0] = pair[0] >>> 0;
            view[1] = pair[1] >>> 0;
          }
          return arr;
        },
      });
    }
  }, seedPairs);

  return expected;
}

export async function advanceDeterministicSeed(page: Page): Promise<void> {
  await page.evaluate(() => {
    (window as unknown as { __fcAdvanceSeed?: () => void }).__fcAdvanceSeed?.();
  });
}

export async function openFindCenter(page: Page): Promise<void> {
  await page.goto(GAME_ROUTE);
  await expect(page.getByTestId('game-shell')).toHaveAttribute(
    'data-game-state',
    'PLAYING',
    { timeout: 15_000 },
  );
  await waitForCanvasReady(page, { requirePaintedPixels: true });
}

export async function logicalToCssPoint(
  canvas: Locator,
  logicalX: number,
  logicalY: number,
): Promise<Point> {
  return logicalPointToCss(
    canvas,
    logicalX,
    logicalY,
    FIND_CENTER_LOGICAL_SIZE,
  );
}

export interface ActiveDragHandle {
  moveTo(pt: Point): Promise<void>;
  releaseAt(pt?: Point): Promise<void>;
  cancel(): Promise<void>;
}

export async function startPointerDrag(
  page: Page,
  isMobile: boolean,
  startPt: Point,
  initialMovePt?: Point,
): Promise<ActiveDragHandle> {
  const initialPoints = initialMovePt ? [startPt, initialMovePt] : [startPt];
  return startPointerDragSession(page, isMobile, initialPoints);
}

export async function performDragSelection(
  page: Page,
  isMobile: boolean,
  startPt: Point,
  endPt: Point,
): Promise<void> {
  const drag = await startPointerDrag(page, isMobile, startPt, endPt);
  await drag.releaseAt();
}

export async function aimWithKeyboard(
  page: Page,
  targetX: number,
  targetY: number,
): Promise<void> {
  const canvas = page.getByTestId('game-canvas');
  await canvas.focus();

  const dx = targetX - FIND_CENTER_INITIAL_KEYBOARD_AIM.x;
  const dy = targetY - FIND_CENTER_INITIAL_KEYBOARD_AIM.y;

  const xKey = dx >= 0 ? 'ArrowRight' : 'ArrowLeft';
  const yKey = dy >= 0 ? 'ArrowDown' : 'ArrowUp';

  for (let i = 0; i < Math.abs(dx); i += 1) {
    await page.keyboard.press(xKey);
  }
  for (let i = 0; i < Math.abs(dy); i += 1) {
    await page.keyboard.press(yKey);
  }
}

export async function submitKeyboardSelection(
  page: Page,
  targetX: number,
  targetY: number,
): Promise<void> {
  await aimWithKeyboard(page, targetX, targetY);
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('game-shell')).toHaveAttribute(
    'data-game-state',
    'COMPLETED',
  );
}
