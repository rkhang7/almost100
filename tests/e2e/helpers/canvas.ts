import type { Locator } from '@playwright/test';

export interface Point {
  x: number;
  y: number;
}

export interface DetectedCircle {
  centerCss: Point;
  radiusCss: number;
  centerCanvas: Point;
  radiusCanvas: number;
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
    const angle = startAngle + (dir * (sweepRad * i)) / steps;
    points.push({
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
    });
  }
  return points;
}

export async function logicalPointToCss(
  canvas: Locator,
  logicalX: number,
  logicalY: number,
  logicalSize = 1000,
): Promise<Point> {
  const box = await canvas.boundingBox();
  if (!box) {
    throw new Error('logicalPointToCss: canvas has no boundingBox');
  }
  return {
    x: box.x + (logicalX / logicalSize) * box.width,
    y: box.y + (logicalY / logicalSize) * box.height,
  };
}

export async function logicalPointsToCss(
  canvas: Locator,
  points: readonly Point[],
  logicalSize = 1000,
): Promise<Point[]> {
  const box = await canvas.boundingBox();
  if (!box) {
    throw new Error('logicalPointsToCss: canvas has no boundingBox');
  }
  return points.map((pt) => ({
    x: box.x + (pt.x / logicalSize) * box.width,
    y: box.y + (pt.y / logicalSize) * box.height,
  }));
}

export async function detectCircleCenterFromCanvas(
  canvas: Locator,
): Promise<DetectedCircle> {
  return canvas.evaluate((el) => {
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
    const radiusCanvas = (maxX - minX + (maxY - minY)) / 4;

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
}
