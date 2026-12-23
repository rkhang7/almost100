import fs from 'node:fs';
import path from 'node:path';
import { expect, type CDPSession, type Locator, type Page, type TestInfo } from '@playwright/test';
import {
  FIND_CENTER_INITIAL_KEYBOARD_AIM,
  FIND_CENTER_LOGICAL_SIZE,
  generateFindCenterChallenge,
  type FindCenterChallenge,
} from '../../../src/games/find-center/index.ts';
import { getScreenshotPrefix, type Point } from '../helpers/gameplay';

export const GAME_ROUTE = '/vi/find-center/';
export const P304_SCREENSHOT_DIR = path.resolve(
  process.cwd(),
  'docs/screenshots/p3-04',
);

export async function saveP304Screenshot(
  page: Page,
  testInfo: TestInfo,
  name: string,
): Promise<string> {
  fs.mkdirSync(P304_SCREENSHOT_DIR, { recursive: true });
  const fileName = `${getScreenshotPrefix(testInfo)}-${name}.png`;
  const filePath = path.join(P304_SCREENSHOT_DIR, fileName);
  await page.screenshot({
    path: filePath,
    fullPage: true,
    animations: 'disabled',
  });
  return filePath;
}

export async function saveNamedScreenshot(
  page: Page,
  fileName: string,
): Promise<string> {
  fs.mkdirSync(P304_SCREENSHOT_DIR, { recursive: true });
  const filePath = path.join(P304_SCREENSHOT_DIR, `${fileName}.png`);
  await page.screenshot({
    path: filePath,
    fullPage: true,
    animations: 'disabled',
  });
  return filePath;
}

/**
 * Installs an isolated Playwright test fixture over Web Crypto `getRandomValues`
 * so deterministic seeded challenges can be verified end-to-end without exposing
 * any test-only hooks or answer coordinates in production code.
 *
 * Keeps the active seed index pinned across React Strict Mode double-mounts until
 * `advanceDeterministicSeed(page)` is called prior to retrying.
 */
export async function installDeterministicSeedSequence(
  page: Page,
  seedPairs: readonly (readonly [number, number])[],
): Promise<readonly FindCenterChallenge[]> {
  const expected = seedPairs.map(([a, b]) =>
    generateFindCenterChallenge(`fc-${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`),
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
  await expect(page.getByTestId('game-canvas')).toBeVisible();
  // Ensure canvas has drawn the initial challenge circle
  await page.waitForFunction(() => {
    const cv = document.querySelector('[data-testid="game-canvas"]') as HTMLCanvasElement | null;
    if (!cv || cv.width === 0 || cv.height === 0) return false;
    const ctx = cv.getContext('2d');
    if (!ctx) return false;
    const data = ctx.getImageData(0, 0, cv.width, cv.height).data;
    for (let i = 3; i < data.length; i += 400) {
      if (data[i] > 20) return true;
    }
    return false;
  });
}

export async function logicalToCssPoint(
  canvas: Locator,
  logicalX: number,
  logicalY: number,
): Promise<Point> {
  const box = await canvas.boundingBox();
  if (!box) {
    throw new Error('logicalToCssPoint: canvas has no boundingBox');
  }
  return {
    x: box.x + (logicalX / FIND_CENTER_LOGICAL_SIZE) * box.width,
    y: box.y + (logicalY / FIND_CENTER_LOGICAL_SIZE) * box.height,
  };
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
  let current = startPt;
  let closed = false;

  if (isMobile) {
    const cdp: CDPSession = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: startPt.x, y: startPt.y, id: 0 }],
    });
    if (initialMovePt) {
      current = initialMovePt;
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: initialMovePt.x, y: initialMovePt.y, id: 0 }],
      });
    }

    return {
      async moveTo(pt: Point) {
        if (closed) return;
        current = pt;
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: pt.x, y: pt.y, id: 0 }],
        });
      },
      async releaseAt(pt?: Point) {
        if (closed) return;
        closed = true;
        try {
          if (pt) {
            current = pt;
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
        await page.waitForTimeout(120);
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
        await page.waitForTimeout(120);
      },
    };
  }

  await page.mouse.move(startPt.x, startPt.y);
  await page.mouse.down();
  if (initialMovePt) {
    current = initialMovePt;
    await page.mouse.move(initialMovePt.x, initialMovePt.y);
  }

  return {
    async moveTo(pt: Point) {
      if (closed) return;
      current = pt;
      await page.mouse.move(pt.x, pt.y);
    },
    async releaseAt(pt?: Point) {
      if (closed) return;
      closed = true;
      if (pt) {
        current = pt;
        await page.mouse.move(pt.x, pt.y);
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
