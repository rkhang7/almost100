import type { GameRenderSurface } from '../../core/engine/index.ts';
import type { SameSizeEvaluation, SameSizePhase } from './rules.ts';

export interface SameSizeRenderState {
  readonly phase: SameSizePhase;
  readonly targetRadius: number;
  readonly selectedRadius: number;
  readonly evaluation: SameSizeEvaluation | null;
  readonly showOverlay: boolean;
}

/**
 * Renders the Same Size logical 1000x1000 canvas.
 * Strict anti-leakage guarantees:
 * - READY: neutral placeholder only (no target circle).
 * - MEMORIZING: target circle ONLY (no adjustable circle, no numeric radius).
 * - ADJUSTING: adjustable circle ONLY (target circle completely omitted).
 * - COMPLETED: selected circle + optional target overlay in distinct stroke styles.
 */
export function renderSameSizeSurface(
  surface: GameRenderSurface,
  renderState: SameSizeRenderState,
): void {
  const ctx = surface.context as CanvasRenderingContext2D | null;
  if (!ctx) return;

  const { logicalWidth, logicalHeight } = surface;
  const cx = logicalWidth / 2;
  const cy = logicalHeight / 2;

  ctx.save();
  ctx.clearRect(0, 0, logicalWidth, logicalHeight);
  ctx.fillStyle = '#fffdf6';
  ctx.fillRect(0, 0, logicalWidth, logicalHeight);

  // Subtle decorative border grid (no scale rulers or target hints)
  ctx.strokeStyle = 'rgba(100, 52, 220, 0.06)';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, logicalWidth - 40, logicalHeight - 40);

  if (renderState.phase === 'READY') {
    ctx.beginPath();
    ctx.arc(cx, cy, 40, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(167, 139, 250, 0.25)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = '#7c3aed';
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#231a42';
    ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Nhấn Bắt đầu để xem mẫu trong 2 giây', cx, cy + 96);
  } else if (renderState.phase === 'MEMORIZING') {
    // Target circle ONLY — no numeric text, no adjustable circle
    ctx.beginPath();
    ctx.arc(cx, cy, renderState.targetRadius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(100, 52, 220, 0.14)';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#6434dc';
    ctx.stroke();
  } else if (renderState.phase === 'ADJUSTING') {
    // Adjustable circle ONLY — ZERO trace of target circle
    ctx.beginPath();
    ctx.arc(cx, cy, renderState.selectedRadius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(249, 115, 22, 0.12)';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#ea580c';
    ctx.stroke();
  } else if (renderState.phase === 'COMPLETED' && renderState.evaluation) {
    // Selected circle (solid orange/emerald)
    ctx.beginPath();
    ctx.arc(cx, cy, renderState.evaluation.selectedRadius, 0, Math.PI * 2);
    ctx.fillStyle = renderState.evaluation.isPerfect
      ? 'rgba(16, 185, 129, 0.12)'
      : 'rgba(249, 115, 22, 0.10)';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = renderState.evaluation.isPerfect ? '#059669' : '#ea580c';
    ctx.stroke();

    // Target reference circle overlay (dashed purple) when enabled
    if (renderState.showOverlay) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, renderState.evaluation.targetRadius, 0, Math.PI * 2);
      ctx.setLineDash([18, 12]);
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#6434dc';
      ctx.stroke();
      ctx.restore();
    }
  } else if (renderState.phase === 'CANCELLED') {
    ctx.fillStyle = '#574c74';
    ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Lượt chơi đã bị hủy', cx, cy);
  }

  ctx.restore();
}
