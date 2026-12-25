import type { GameRenderSurface } from '../../core/engine/index.ts';
import type { Point2D } from './geometry.ts';
import type { SplitInHalfEvaluationValid } from './rules.ts';

function drawPolygonPath(
  ctx: CanvasRenderingContext2D,
  vertices: readonly Point2D[],
): void {
  if (vertices.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(vertices[0].x, vertices[0].y);
  for (let i = 1; i < vertices.length; i += 1) {
    ctx.lineTo(vertices[i].x, vertices[i].y);
  }
  ctx.closePath();
}

function drawExtendedLine(
  ctx: CanvasRenderingContext2D,
  p1: Point2D,
  p2: Point2D,
  logicalWidth: number,
  logicalHeight: number,
): void {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return;
  const ux = dx / len;
  const uy = dy / len;
  const span = Math.max(logicalWidth, logicalHeight) * 2;
  ctx.beginPath();
  ctx.moveTo(p1.x - ux * span, p1.y - uy * span);
  ctx.lineTo(p1.x + ux * span, p1.y + uy * span);
  ctx.stroke();
}

export interface SplitInHalfRenderState {
  readonly vertices: readonly Point2D[];
  readonly previewStart: Point2D | null;
  readonly previewEnd: Point2D | null;
  readonly evaluation: SplitInHalfEvaluationValid | null;
  readonly showOverlays: boolean;
  readonly isCompleted: boolean;
  readonly isKeyboardActive: boolean;
  readonly activeHandle: 0 | 1;
}

export function renderSplitInHalfSurface(
  surface: GameRenderSurface,
  renderState: SplitInHalfRenderState,
): void {
  const ctx = surface.context as CanvasRenderingContext2D | null;
  if (!ctx) return;

  const { logicalWidth, logicalHeight } = surface;
  ctx.save();
  ctx.clearRect(0, 0, logicalWidth, logicalHeight);

  // Subtle board background grid
  ctx.fillStyle = '#fffdf6';
  ctx.fillRect(0, 0, logicalWidth, logicalHeight);

  ctx.strokeStyle = 'rgba(35, 26, 66, 0.06)';
  ctx.lineWidth = 2;
  for (let i = 100; i < logicalWidth; i += 100) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, logicalHeight);
    ctx.stroke();
  }
  for (let j = 100; j < logicalHeight; j += 100) {
    ctx.beginPath();
    ctx.moveTo(0, j);
    ctx.lineTo(logicalWidth, j);
    ctx.stroke();
  }

  // Completed clipped regions
  if (renderState.isCompleted && renderState.evaluation && renderState.showOverlays) {
    const evalData = renderState.evaluation;
    drawPolygonPath(ctx, evalData.polygonA);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.38)';
    ctx.fill();

    drawPolygonPath(ctx, evalData.polygonB);
    ctx.fillStyle = 'rgba(99, 102, 241, 0.32)';
    ctx.fill();
  } else {
    drawPolygonPath(ctx, renderState.vertices);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
    ctx.fill();
  }

  // Polygon border
  drawPolygonPath(ctx, renderState.vertices);
  ctx.strokeStyle = '#231a42';
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Cutting line (preview during play, final line after completion)
  const lineStart = renderState.isCompleted
    ? renderState.evaluation?.lineStart ?? null
    : renderState.previewStart;
  const lineEnd = renderState.isCompleted
    ? renderState.evaluation?.lineEnd ?? null
    : renderState.previewEnd;

  if (lineStart && lineEnd) {
    ctx.save();
    ctx.strokeStyle = renderState.isCompleted ? '#231a42' : '#059669';
    ctx.lineWidth = renderState.isCompleted ? 5 : 4;
    if (!renderState.isCompleted) {
      ctx.setLineDash([14, 10]);
    }
    drawExtendedLine(ctx, lineStart, lineEnd, logicalWidth, logicalHeight);
    ctx.restore();

    // Draw endpoints
    const drawHandle = (pt: Point2D, isFocused: boolean) => {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, isFocused ? 14 : 10, 0, Math.PI * 2);
      ctx.fillStyle = isFocused ? '#10b981' : '#ffffff';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#231a42';
      ctx.stroke();
    };
    drawHandle(lineStart, renderState.isKeyboardActive && renderState.activeHandle === 0);
    drawHandle(lineEnd, renderState.isKeyboardActive && renderState.activeHandle === 1);
  }

  ctx.restore();
}
