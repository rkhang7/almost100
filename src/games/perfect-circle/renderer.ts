import type { GameState } from '../../core/engine/index.ts';
import {
  PERFECT_CIRCLE_CENTER,
  PERFECT_CIRCLE_LOGICAL_SIZE,
  type StrokePoint,
} from './geometry.ts';
import type { PerfectCircleEvaluation } from './rules.ts';
import {
  buildCircleVisualFocus,
  mapLogicalToMagnifierCss,
  type CircleMagnifierViewport,
  type CircleVisualFocus,
} from './visualAnalysis.ts';

export interface Canvas2DLike {
  clearRect(x: number, y: number, w: number, h: number): void;
  save(): void;
  restore(): void;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  arc(
    x: number,
    y: number,
    radius: number,
    startAngle: number,
    endAngle: number,
  ): void;
  rect(x: number, y: number, w: number, h: number): void;
  fill(): void;
  stroke(): void;
  setLineDash(segments: number[]): void;
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
}

export interface PerfectCircleRenderParams {
  readonly state: GameState;
  readonly activeStroke: readonly StrokePoint[];
  readonly evaluation: PerfectCircleEvaluation | null;
  readonly showOverlays?: boolean;
}

export interface PerfectCircleMagnifierRenderParams {
  readonly evaluation: PerfectCircleEvaluation;
  readonly viewport: CircleMagnifierViewport;
  readonly visualFocus?: CircleVisualFocus;
  readonly showOverlays?: boolean;
}

const COLOR_BG = '#fffdf6';
const COLOR_INK = '#231a42';
const COLOR_STROKE = '#6434dc';
const COLOR_REFERENCE = '#15803d';
const COLOR_OUTWARD = '#dc2626';
const COLOR_INWARD = '#1d4ed8';
const COLOR_WORST_MARKER = '#f97316';
const COLOR_START = '#2563eb';
const COLOR_END = '#f97316';
const COLOR_GAP = '#dc2626';
const COLOR_PERFECT_HALO = '#f59e0b';
const COLOR_CASING = 'rgba(255, 253, 246, 0.92)';
const COLOR_GRID = 'rgba(35, 26, 66, 0.08)';
const COLOR_OUTSIDE_BOARD = '#efe8d6';

function drawCircle(
  ctx: Canvas2DLike,
  x: number,
  y: number,
  r: number,
  fill?: string,
  stroke?: string,
  lineWidth = 0,
): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke && lineWidth > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawDiamond(
  ctx: Canvas2DLike,
  x: number,
  y: number,
  radius: number,
  fill: string,
  stroke: string,
  lineWidth: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x, y - radius);
  ctx.lineTo(x + radius, y);
  ctx.lineTo(x, y + radius);
  ctx.lineTo(x - radius, y);
  ctx.lineTo(x, y - radius);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function drawSquare(
  ctx: Canvas2DLike,
  x: number,
  y: number,
  size: number,
  fill: string,
  stroke: string,
  lineWidth: number,
): void {
  ctx.beginPath();
  ctx.rect(x - size / 2, y - size / 2, size, size);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function drawTriangle(
  ctx: Canvas2DLike,
  x: number,
  y: number,
  radius: number,
  fill: string,
  stroke: string,
  lineWidth: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x, y - radius);
  ctx.lineTo(x + radius * 0.92, y + radius * 0.72);
  ctx.lineTo(x - radius * 0.92, y + radius * 0.72);
  ctx.lineTo(x, y - radius);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function strokePolyline(
  ctx: Canvas2DLike,
  points: readonly StrokePoint[],
  color: string,
  lineWidth: number,
): void {
  if (points.length === 0) {
    return;
  }
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

/**
 * Pure 2D board renderer for Perfect Circle on the canonical 1000×1000 grid.
 * - READY / PLAYING / CANCELLED: draws ONLY the clean background, fixed center point,
 *   and live raw stroke (never reference circles or accuracy hints).
 * - COMPLETED (`showOverlays === false`): draws ONLY the neutral background and
 *   the unmodified original purple player stroke.
 * - COMPLETED (`showOverlays === true`): preserves the original stroke and layers the
 *   green dashed reference circle cleanly ON TOP with a neutral casing so it remains
 *   visible even at 99%+ overlap, plus distinct directional worst-deviation markers
 *   (red = outward, blue = inward, orange diamond = worst marker) and closure gap.
 */
export function renderPerfectCircleBoard(
  ctx: Canvas2DLike,
  params: PerfectCircleRenderParams,
): void {
  const { state, activeStroke, evaluation, showOverlays = true } = params;
  const cx = PERFECT_CIRCLE_CENTER.x;
  const cy = PERFECT_CIRCLE_CENTER.y;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Neutral board background
  ctx.fillStyle = COLOR_BG;
  ctx.beginPath();
  ctx.rect(0, 0, PERFECT_CIRCLE_LOGICAL_SIZE, PERFECT_CIRCLE_LOGICAL_SIZE);
  ctx.fill();

  if (state === 'COMPLETED' && evaluation !== null) {
    // 1. Original player stroke (never auto-closed, snapped, or distorted)
    strokePolyline(ctx, evaluation.points, COLOR_STROKE, 11);

    if (!showOverlays) {
      ctx.restore();
      return;
    }

    // 2. Crisp reference circle layered ON TOP with subtle neutral casing so it
    // stays unmistakable even when overlapping near-perfect strokes (99%+).
    ctx.save();
    ctx.setLineDash([16, 12]);
    drawCircle(ctx, cx, cy, evaluation.radius, undefined, COLOR_CASING, 6.5);
    drawCircle(ctx, cx, cy, evaluation.radius, undefined, COLOR_REFERENCE, 3.8);
    ctx.restore();

    // 3. Localized directional worst-deviation highlight (never covers entire stroke)
    if (!evaluation.isExactPerfect && evaluation.worstDeviation !== null) {
      const visualFocus = buildCircleVisualFocus(evaluation, PERFECT_CIRCLE_CENTER);
      const annotation = visualFocus.annotation;

      if (annotation !== null) {
        const directionColor =
          annotation.projection.direction === 'outward'
            ? COLOR_OUTWARD
            : COLOR_INWARD;

        const idx = annotation.sampleIndex;
        const startIdx = Math.max(0, idx - 4);
        const endIdx = Math.min(evaluation.points.length - 1, idx + 4);
        if (endIdx > startIdx) {
          const segment = evaluation.points.slice(startIdx, endIdx + 1);
          // Subtle white casing keeps red/blue readable against purple
          strokePolyline(ctx, segment, COLOR_CASING, 17);
          strokePolyline(ctx, segment, directionColor, 13);
        }

        const wp = annotation.projection.actualPoint;
        const rp = annotation.projection.referencePoint;

        // Short connecting segment between actual point and projected reference point
        if (rp !== null) {
          ctx.save();
          ctx.setLineDash([6, 5]);
          ctx.beginPath();
          ctx.moveTo(rp.x, rp.y);
          ctx.lineTo(wp.x, wp.y);
          ctx.strokeStyle = COLOR_CASING;
          ctx.lineWidth = 7;
          ctx.stroke();
          ctx.strokeStyle = COLOR_WORST_MARKER;
          ctx.lineWidth = 4;
          ctx.stroke();
          ctx.restore();

          // Reference point dot on the green circle
          drawCircle(ctx, rp.x, rp.y, 7, COLOR_REFERENCE, '#ffffff', 2.5);
        }

        // High-contrast orange diamond marker at worst actual point
        drawCircle(ctx, wp.x, wp.y, 26, 'rgba(249, 115, 22, 0.24)');
        drawDiamond(ctx, wp.x, wp.y, 15, COLOR_WORST_MARKER, '#ffffff', 4);
        drawDiamond(ctx, wp.x, wp.y, 15, 'rgba(0,0,0,0)', COLOR_INK, 1.5);
      }
    }

    // 4. Start & end markers + closure gap connector
    const first = evaluation.points[0];
    const last = evaluation.points[evaluation.points.length - 1];
    const endpointsCoincide = first.x === last.x && first.y === last.y;

    if (endpointsCoincide) {
      drawCircle(
        ctx,
        first.x,
        first.y,
        evaluation.isExactPerfect ? 24 : 18,
        evaluation.isExactPerfect
          ? 'rgba(245, 158, 11, 0.28)'
          : 'rgba(37, 99, 235, 0.2)',
      );
      drawSquare(
        ctx,
        first.x,
        first.y,
        18,
        evaluation.isExactPerfect ? COLOR_PERFECT_HALO : COLOR_START,
        '#ffffff',
        4,
      );
    } else {
      ctx.save();
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(first.x, first.y);
      ctx.lineTo(last.x, last.y);
      ctx.strokeStyle = COLOR_CASING;
      ctx.lineWidth = 7.5;
      ctx.stroke();
      ctx.strokeStyle = COLOR_GAP;
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.restore();

      drawSquare(ctx, first.x, first.y, 18, COLOR_START, '#ffffff', 4);
      drawTriangle(ctx, last.x, last.y, 13, COLOR_END, '#ffffff', 4);
    }
  } else if (state === 'PLAYING' && activeStroke.length > 0) {
    // Live stroke drawing (raw measured points, no hints)
    strokePolyline(ctx, activeStroke, COLOR_STROKE, 11);
    drawCircle(ctx, activeStroke[0].x, activeStroke[0].y, 9, COLOR_START, '#fff', 3);
  }

  // Fixed center marker O = (500, 500)
  drawCircle(ctx, cx, cy, 26, 'rgba(100, 52, 220, 0.14)');
  drawCircle(ctx, cx, cy, 13, COLOR_INK, '#ffffff', 4);

  ctx.restore();
}

function chooseGridStepLogical(logicalSpan: number): number {
  if (logicalSpan >= 90) return 20;
  if (logicalSpan >= 45) return 10;
  if (logicalSpan >= 20) return 5;
  if (logicalSpan >= 10) return 2;
  return 1;
}

/**
 * Pure vector precision magnifier renderer operating directly on CSS coordinates
 * (caller applies `ctx.setTransform(dpr, 0, 0, dpr, 0, 0)`).
 * Constant screen-pixel stroke widths keep even sub-unit deviations distinguishable
 * at high zoom (2×–32×) without scaling a blurry bitmap or distorting coordinates.
 */
export function renderPerfectCircleMagnifier(
  ctx: Canvas2DLike,
  params: PerfectCircleMagnifierRenderParams,
): void {
  const { evaluation, viewport, showOverlays = true } = params;
  const focus =
    params.visualFocus ?? buildCircleVisualFocus(evaluation, PERFECT_CIRCLE_CENTER);
  const size = viewport.cssSize;
  const half = size / 2;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Background tint showing outside-board boundary accurately if focus nears edge
  ctx.fillStyle = COLOR_OUTSIDE_BOARD;
  ctx.beginPath();
  ctx.rect(0, 0, size, size);
  ctx.fill();

  const boardTopLeft = mapLogicalToMagnifierCss({ x: 0, y: 0 }, viewport);
  const boardBottomRight = mapLogicalToMagnifierCss(
    { x: PERFECT_CIRCLE_LOGICAL_SIZE, y: PERFECT_CIRCLE_LOGICAL_SIZE },
    viewport,
  );
  if (boardTopLeft && boardBottomRight) {
    ctx.fillStyle = COLOR_BG;
    ctx.beginPath();
    ctx.rect(
      boardTopLeft.x,
      boardTopLeft.y,
      boardBottomRight.x - boardTopLeft.x,
      boardBottomRight.y - boardTopLeft.y,
    );
    ctx.fill();
  }

  // Subtle vector reference grid matching exact logical units
  const step = chooseGridStepLogical(viewport.logicalSpan);
  const minX = Math.floor((viewport.centerX - viewport.logicalSpan / 2) / step) * step;
  const maxX = Math.ceil((viewport.centerX + viewport.logicalSpan / 2) / step) * step;
  const minY = Math.floor((viewport.centerY - viewport.logicalSpan / 2) / step) * step;
  const maxY = Math.ceil((viewport.centerY + viewport.logicalSpan / 2) / step) * step;

  ctx.beginPath();
  for (let gx = minX; gx <= maxX; gx += step) {
    const px = half + (gx - viewport.centerX) * viewport.pixelsPerLogicalUnit;
    ctx.moveTo(px, 0);
    ctx.lineTo(px, size);
  }
  for (let gy = minY; gy <= maxY; gy += step) {
    const py = half + (gy - viewport.centerY) * viewport.pixelsPerLogicalUnit;
    ctx.moveTo(0, py);
    ctx.lineTo(size, py);
  }
  ctx.strokeStyle = COLOR_GRID;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Original stroke centerline from exact raw points
  if (evaluation.points.length > 0) {
    ctx.beginPath();
    for (let i = 0; i < evaluation.points.length; i += 1) {
      const mapped = mapLogicalToMagnifierCss(evaluation.points[i], viewport);
      if (!mapped) continue;
      if (i === 0) {
        ctx.moveTo(mapped.x, mapped.y);
      } else {
        ctx.lineTo(mapped.x, mapped.y);
      }
    }
    ctx.strokeStyle = COLOR_STROKE;
    ctx.lineWidth = 3.2;
    ctx.stroke();
  }

  if (showOverlays) {
    // Exact fitted reference arc in vector space
    const centerCss = mapLogicalToMagnifierCss(PERFECT_CIRCLE_CENTER, viewport);
    const radiusPx = evaluation.radius * viewport.pixelsPerLogicalUnit;
    if (centerCss && Number.isFinite(radiusPx) && radiusPx > 0) {
      ctx.save();
      ctx.setLineDash([8, 6]);
      drawCircle(ctx, centerCss.x, centerCss.y, radiusPx, undefined, COLOR_REFERENCE, 2.4);
      ctx.restore();
    }

    if (focus.kind === 'worst-deviation' && focus.annotation !== null) {
      const { projection } = focus.annotation;
      const directionColor =
        projection.direction === 'outward' ? COLOR_OUTWARD : COLOR_INWARD;
      const actualCss = mapLogicalToMagnifierCss(projection.actualPoint, viewport);
      const refCss = projection.referencePoint
        ? mapLogicalToMagnifierCss(projection.referencePoint, viewport)
        : null;

      // Localized directional highlight near sampleIndex
      const idx = focus.annotation.sampleIndex;
      const startIdx = Math.max(0, idx - 2);
      const endIdx = Math.min(evaluation.points.length - 1, idx + 2);
      if (endIdx > startIdx) {
        ctx.beginPath();
        for (let i = startIdx; i <= endIdx; i += 1) {
          const mapped = mapLogicalToMagnifierCss(evaluation.points[i], viewport);
          if (!mapped) continue;
          if (i === startIdx) {
            ctx.moveTo(mapped.x, mapped.y);
          } else {
            ctx.lineTo(mapped.x, mapped.y);
          }
        }
        ctx.strokeStyle = directionColor;
        ctx.lineWidth = 4;
        ctx.stroke();
      }

      if (actualCss && refCss) {
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(refCss.x, refCss.y);
        ctx.lineTo(actualCss.x, actualCss.y);
        ctx.strokeStyle = COLOR_WORST_MARKER;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.restore();

        drawCircle(ctx, refCss.x, refCss.y, 4.5, COLOR_REFERENCE, '#ffffff', 1.5);
      }

      if (actualCss) {
        drawDiamond(ctx, actualCss.x, actualCss.y, 6.5, COLOR_WORST_MARKER, '#ffffff', 1.8);
      }
    } else if (focus.kind === 'closure-gap' && evaluation.points.length >= 2) {
      const firstCss = mapLogicalToMagnifierCss(evaluation.points[0], viewport);
      const lastCss = mapLogicalToMagnifierCss(
        evaluation.points[evaluation.points.length - 1],
        viewport,
      );
      if (firstCss && lastCss) {
        ctx.save();
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(firstCss.x, firstCss.y);
        ctx.lineTo(lastCss.x, lastCss.y);
        ctx.strokeStyle = COLOR_GAP;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.restore();
        drawSquare(ctx, firstCss.x, firstCss.y, 9, COLOR_START, '#ffffff', 2);
        drawTriangle(ctx, lastCss.x, lastCss.y, 6.5, COLOR_END, '#ffffff', 2);
      }
    }
  }

  ctx.restore();
}
