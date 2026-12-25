import type { GameRenderSurface } from '../../core/engine/index.ts';
import type { LinePoint } from './challenge.ts';
import {
  PERFECT_LINE_TARGET_RADIUS,
  type PerfectLineEvaluationValid,
} from './rules.ts';

export interface PerfectLineRenderState {
  readonly a: LinePoint;
  readonly b: LinePoint;
  readonly activeStroke: readonly LinePoint[];
  readonly evaluation: PerfectLineEvaluationValid | null;
  readonly isCompleted: boolean;
  readonly showOverlays: boolean;
  readonly keyboardCursor: LinePoint | null;
}

export function renderPerfectLineSurface(
  surface: GameRenderSurface,
  renderState: PerfectLineRenderState,
): void {
  const ctx = surface.context as CanvasRenderingContext2D | null;
  if (!ctx) return;

  const { logicalWidth, logicalHeight } = surface;
  ctx.save();
  ctx.clearRect(0, 0, logicalWidth, logicalHeight);
  ctx.fillStyle = '#fffdf6';
  ctx.fillRect(0, 0, logicalWidth, logicalHeight);

  // Subtle background grid
  ctx.strokeStyle = 'rgba(35, 26, 66, 0.05)';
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

  // Ideal dashed reference line ONLY after completion when overlays are visible
  if (renderState.isCompleted && renderState.showOverlays) {
    ctx.save();
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 4;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.moveTo(renderState.a.x, renderState.a.y);
    ctx.lineTo(renderState.b.x, renderState.b.y);
    ctx.stroke();
    ctx.restore();
  }

  // Draw player's stroke (purple)
  const strokePts = renderState.isCompleted
    ? renderState.evaluation?.originalPoints ?? renderState.activeStroke
    : renderState.activeStroke;
  if (strokePts.length > 1) {
    ctx.save();
    ctx.strokeStyle = '#6434dc';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(strokePts[0].x, strokePts[0].y);
    for (let i = 1; i < strokePts.length; i += 1) {
      ctx.lineTo(strokePts[i].x, strokePts[i].y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Largest perpendicular deviation indicator after completion
  if (
    renderState.isCompleted &&
    renderState.showOverlays &&
    renderState.evaluation &&
    renderState.evaluation.maxDeviation > 0
  ) {
    const p = renderState.evaluation.maxDeviationPoint;
    const f = renderState.evaluation.maxDeviationFoot;
    ctx.save();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(f.x, f.y);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#ef4444';
    ctx.fill();
    ctx.restore();
  }

  // Draw target regions A and B
  const drawTarget = (pt: LinePoint, label: string, color: string) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, PERFECT_LINE_TARGET_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#231a42';
    ctx.stroke();

    ctx.fillStyle = '#231a42';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, pt.x, pt.y - 42);
    ctx.restore();
  };

  drawTarget(renderState.a, 'A', 'rgba(59, 130, 246, 0.3)');
  drawTarget(renderState.b, 'B', 'rgba(16, 185, 129, 0.3)');

  // Keyboard cursor when active
  if (!renderState.isCompleted && renderState.keyboardCursor) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(renderState.keyboardCursor.x, renderState.keyboardCursor.y, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#6434dc';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}
