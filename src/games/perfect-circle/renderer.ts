import type { GameState } from '../../core/engine/index.ts';
import {
  PERFECT_CIRCLE_CENTER,
  PERFECT_CIRCLE_LOGICAL_SIZE,
  type StrokePoint,
} from './geometry.ts';
import type { PerfectCircleEvaluation } from './rules.ts';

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
}

const COLOR_BG = '#fffdf6';
const COLOR_INK = '#231a42';
const COLOR_STROKE = '#6434dc';
const COLOR_REFERENCE = '#15803d';
const COLOR_WORST = '#ea431f';
const COLOR_START = '#2563eb';
const COLOR_END = '#f97316';
const COLOR_GAP = '#dc2626';
const COLOR_PERFECT_HALO = '#f59e0b';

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
  ctx.moveTo(x, y - radius);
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
 * - READY / PLAYING: draws ONLY the clean background, fixed center point, and
 *   live raw stroke. No reference circle, no grid, no accuracy hints.
 * - COMPLETED: preserves the original stroke, reveals the green dashed
 *   reference circle, highlights the worst deviation segment & marker (never
 *   fabricated for exact perfect results), and shows start/end markers &
 *   closure gap connector.
 */
export function renderPerfectCircleBoard(
  ctx: Canvas2DLike,
  params: PerfectCircleRenderParams,
): void {
  const { state, activeStroke, evaluation } = params;
  const cx = PERFECT_CIRCLE_CENTER.x;
  const cy = PERFECT_CIRCLE_CENTER.y;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Clean board background (no reference grid or hints during play)
  ctx.fillStyle = COLOR_BG;
  ctx.beginPath();
  ctx.rect(0, 0, PERFECT_CIRCLE_LOGICAL_SIZE, PERFECT_CIRCLE_LOGICAL_SIZE);
  ctx.fill();

  // Reference geometry revealed ONLY after valid completion
  if (state === 'COMPLETED' && evaluation !== null) {
    // 1. Ideal dashed reference circle
    ctx.save();
    ctx.setLineDash([18, 16]);
    drawCircle(ctx, cx, cy, evaluation.radius, undefined, COLOR_REFERENCE, 6);
    ctx.restore();

    // 2. Original player stroke (never auto-closed or snapped)
    strokePolyline(ctx, evaluation.points, COLOR_STROKE, 13);

    // 3. Highlight adjacent stroke portion around worst deviation (when imperfect)
    if (!evaluation.isExactPerfect && evaluation.worstDeviation !== null) {
      const idx = evaluation.worstDeviation.sampleIndex;
      const startIdx = Math.max(0, idx - 4);
      const endIdx = Math.min(evaluation.points.length - 1, idx + 4);
      if (endIdx > startIdx) {
        const segment = evaluation.points.slice(startIdx, endIdx + 1);
        strokePolyline(ctx, segment, COLOR_WORST, 17);
      }

      // Draw short radial connector from ideal circle to worst deviation point
      const wp = evaluation.worstDeviation.point;
      const dx = wp.x - cx;
      const dy = wp.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > 0) {
        const idealX = cx + (dx / dist) * evaluation.radius;
        const idealY = cy + (dy / dist) * evaluation.radius;
        ctx.save();
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(idealX, idealY);
        ctx.lineTo(wp.x, wp.y);
        ctx.strokeStyle = COLOR_WORST;
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.restore();
      }

      // Distinct diamond + ring marker for worst deviation
      drawCircle(ctx, wp.x, wp.y, 26, 'rgba(234, 67, 31, 0.22)');
      drawDiamond(ctx, wp.x, wp.y, 15, COLOR_WORST, '#ffffff', 4);
    }

    // 4. Start & end markers + closure gap connector
    const first = evaluation.points[0];
    const last = evaluation.points[evaluation.points.length - 1];
    const endpointsCoincide = first.x === last.x && first.y === last.y;

    if (endpointsCoincide) {
      // Single clean marker when endpoints coincide exactly
      drawCircle(
        ctx,
        first.x,
        first.y,
        evaluation.isExactPerfect ? 24 : 18,
        evaluation.isExactPerfect ? 'rgba(245, 158, 11, 0.28)' : 'rgba(37, 99, 235, 0.2)',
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
      // Contrasting dashed closure gap connector
      ctx.save();
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(first.x, first.y);
      ctx.lineTo(last.x, last.y);
      ctx.strokeStyle = COLOR_GAP;
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.restore();

      // Blue square for starting point
      drawSquare(ctx, first.x, first.y, 18, COLOR_START, '#ffffff', 4);
      // Orange triangle for ending point
      drawTriangle(ctx, last.x, last.y, 13, COLOR_END, '#ffffff', 4);
    }
  } else if (state === 'PLAYING' && activeStroke.length > 0) {
    // Live stroke drawing (raw measured points, no hints)
    strokePolyline(ctx, activeStroke, COLOR_STROKE, 13);
    // Subtle starting dot only (no target circle)
    drawCircle(ctx, activeStroke[0].x, activeStroke[0].y, 9, COLOR_START, '#fff', 3);
  }

  // Fixed center marker O = (500, 500)
  drawCircle(ctx, cx, cy, 26, 'rgba(100, 52, 220, 0.14)');
  drawCircle(ctx, cx, cy, 13, COLOR_INK, '#ffffff', 4);

  ctx.restore();
}
