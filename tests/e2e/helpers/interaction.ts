import { expect, type CDPSession, type Locator, type Page } from '@playwright/test';
import type { Point } from './canvas';

export async function waitForAnimationFrames(
  page: Page,
  count = 2,
): Promise<void> {
  await page.evaluate(
    (frameCount) =>
      new Promise<void>((resolve) => {
        let remaining = Math.max(1, frameCount);
        const step = () => {
          remaining -= 1;
          if (remaining <= 0) {
            resolve();
          } else {
            requestAnimationFrame(step);
          }
        };
        requestAnimationFrame(step);
      }),
    count,
  );
}

export async function waitForCanvasReady(
  page: Page,
  options: { requirePaintedPixels?: boolean } = {},
): Promise<void> {
  await expect(page.getByTestId('game-canvas')).toBeVisible();
  await page.waitForFunction((needPixels) => {
    const cv = document.querySelector(
      '[data-testid="game-canvas"]',
    ) as HTMLCanvasElement | null;
    if (!cv || cv.width === 0 || cv.height === 0) {
      return false;
    }
    if (!needPixels) {
      return true;
    }
    const ctx = cv.getContext('2d');
    if (!ctx) {
      return false;
    }
    const data = ctx.getImageData(0, 0, cv.width, cv.height).data;
    for (let i = 3; i < data.length; i += 400) {
      if (data[i] > 20) {
        return true;
      }
    }
    return false;
  }, options.requirePaintedPixels ?? false);
  await waitForAnimationFrames(page, 2);
}

export async function waitForCanvasResizeSettlement(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const cv = document.querySelector(
      '[data-testid="game-canvas"]',
    ) as HTMLCanvasElement | null;
    if (!cv) {
      return false;
    }
    const rect = cv.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return false;
    }
    const dpr = Number.isFinite(window.devicePixelRatio)
      ? window.devicePixelRatio
      : 1;
    const expectedW = Math.round(rect.width * dpr);
    const expectedH = Math.round(rect.height * dpr);
    return (
      Math.abs(cv.width - expectedW) <= 2 &&
      Math.abs(cv.height - expectedH) <= 2
    );
  });
  await waitForAnimationFrames(page, 2);
}

export async function simulateVisibilityHidden(page: Page): Promise<void> {
  await page.evaluate(() => {
    const prevHidden = Object.getOwnPropertyDescriptor(document, 'hidden');
    const prevVisibilityState = Object.getOwnPropertyDescriptor(
      document,
      'visibilityState',
    );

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

export function parseViScore(text: string): number {
  const cleaned = text.replace('%', '').replace(/\s+/g, '').replace(',', '.');
  const value = Number.parseFloat(cleaned);
  expect(
    Number.isFinite(value),
    `Expected finite score from "${text}", got ${value}`,
  ).toBe(true);
  expect(
    value,
    `Expected score >= 0 from "${text}", got ${value}`,
  ).toBeGreaterThanOrEqual(0);
  expect(
    value,
    `Expected score <= 100 from "${text}", got ${value}`,
  ).toBeLessThanOrEqual(100);
  return value;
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
  _page: Page,
  isMobile: boolean,
  locator: Locator,
): Promise<void> {
  if (isMobile) {
    await locator.tap();
  } else {
    await locator.click();
  }
}

export interface ActiveDragSession {
  moveTo: (pt: Point) => Promise<void>;
  releaseAt: (pt?: Point) => Promise<void>;
  cancel: () => Promise<void>;
}

export async function startPointerDragSession(
  page: Page,
  isMobile: boolean,
  points: readonly Point[],
  cancelSelector = '[data-testid="game-canvas"]',
): Promise<ActiveDragSession> {
  if (points.length === 0) {
    throw new Error('startPointerDragSession requires at least 1 point');
  }

  let closed = false;
  const first = points[0];

  if (isMobile) {
    const cdp: CDPSession = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: first.x, y: first.y, id: 0 }],
    });
    for (let i = 1; i < points.length; i += 1) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: points[i].x, y: points[i].y, id: 0 }],
      });
    }

    return {
      async moveTo(pt: Point) {
        if (closed) return;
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
        // Allow Chromium's browser-process CDP touch gesture recognizer to finalize touchEnd before subsequent taps.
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

  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  for (let i = 1; i < points.length; i += 1) {
    await page.mouse.move(points[i].x, points[i].y);
  }

  return {
    async moveTo(pt: Point) {
      if (closed) return;
      await page.mouse.move(pt.x, pt.y);
    },
    async releaseAt(pt?: Point) {
      if (closed) return;
      closed = true;
      if (pt) {
        await page.mouse.move(pt.x, pt.y);
      }
      await page.mouse.up();
    },
    async cancel() {
      if (closed) return;
      closed = true;
      await page.locator(cancelSelector).dispatchEvent('pointercancel', {
        bubbles: true,
        isPrimary: true,
        pointerId: 1,
        pointerType: 'mouse',
      });
      await page.mouse.up();
    },
  };
}

export async function drawCssStroke(
  page: Page,
  isMobile: boolean,
  points: readonly Point[],
): Promise<void> {
  if (points.length < 2) {
    throw new Error(`drawCssStroke requires at least 2 points, got ${points.length}`);
  }
  const session = await startPointerDragSession(page, isMobile, points);
  await session.releaseAt();
}
