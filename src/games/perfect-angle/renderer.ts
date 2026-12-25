import type { GameRenderSurface } from '../../core/engine/index.ts';
import type { PerfectAngleChallenge } from './challenge.ts';
import { normalizeAngle360, type PerfectAngleEvaluationValid } from './rules.ts';

export interface PerfectAngleRenderState {
  readonly challenge: PerfectAngleChallenge;
  readonly selectedRayAngleDeg: number;
  readonly isCompleted: boolean;
  readonly showOverlays: boolean;
  readonly evaluation: PerfectAngleEvaluationValid | null;
}

const RAY_LENGTH = 360;

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function drawRay(
  ctx: CanvasRenderingContext2D,
  vx: number,
  vy: number,
  angleDeg: number,
  length: number,
  color: string,
  width: number,
  dashed = false,
): { x: number; y: number } {
  const rad = degToRad(angleDeg);
  const ex = vx + Math.cos(rad) * length;
  const ey = vy + Math.sin(rad) * length;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  if (dashed) {
    ctx.setLineDash([14, 10]);
  }
  ctx.beginPath();
  ctx.moveTo(vx, vy);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.restore();
  return { x: ex, y: ey };
}

export function renderPerfectAngleSurface(
  surface: GameRenderSurface,
  renderState: PerfectAngleRenderState,
): void {
  const ctx = surface.context as CanvasRenderingContext2D | null;
  if (!ctx) return;

  const { logicalWidth, logicalHeight } = surface;
  const { challenge, selectedRayAngleDeg, isCompleted, showOverlays } = renderState;
  const { vertexX: vx, vertexY: vy, referenceAngleDeg, targetDegrees, direction } = challenge;

  ctx.save();
  ctx.clearRect(0, 0, logicalWidth, logicalHeight);
  ctx.fillStyle = '#fffdf6';
  ctx.fillRect(0, 0, logicalWidth, logicalHeight);

  // Subtle concentric guide rings (no angle numbers)
  ctx.strokeStyle = 'rgba(35, 26, 66, 0.06)';
  ctx.lineWidth = 2;
  for (const r of [140, 260, 360]) {
    ctx.beginPath();
    ctx.arc(vx, vy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Draw angle arc between reference and selected rays (NO numeric readout during play)
  const refNorm = normalizeAngle360(referenceAngleDeg);
  const selNorm = normalizeAngle360(selectedRayAngleDeg);
  let delta = selNorm - refNorm;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(vx, vy);
  ctx.arc(
    vx,
    vy,
    120,
    degToRad(refNorm),
    degToRad(refNorm + delta),
    delta < 0,
  );
  ctx.closePath();
  ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
  ctx.fill();
  ctx.restore();

  // After completion, draw ideal target ray and deviation arc
  if (isCompleted && showOverlays) {
    const sign = delta > 0 ? 1 : delta < 0 ? -1 : direction;
    const idealDeg = normalizeAngle360(refNorm + sign * targetDegrees);

    // Deviation arc between selected ray and ideal ray
    let errDelta = idealDeg - selNorm;
    if (errDelta > 180) errDelta -= 360;
    if (errDelta < -180) errDelta += 360;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(vx, vy);
    ctx.arc(
      vx,
      vy,
      190,
      degToRad(selNorm),
      degToRad(selNorm + errDelta),
      errDelta < 0,
    );
    ctx.closePath();
    ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
    ctx.fill();
    ctx.restore();

    drawRay(ctx, vx, vy, idealDeg, RAY_LENGTH, '#10b981', 5, true);
  }

  // Fixed reference ray
  drawRay(ctx, vx, vy, refNorm, RAY_LENGTH, '#231a42', 8);

  // Rotatable player ray
  const tip = drawRay(ctx, vx, vy, selNorm, RAY_LENGTH, '#f59e0b', 8);

  // Handle circle on rotatable ray tip
  ctx.save();
  ctx.beginPath();
  ctx.arc(tip.x, tip.y, 18, 0, Math.PI * 2);
  ctx.fillStyle = isCompleted ? '#f59e0b' : '#ffffff';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#231a42';
  ctx.stroke();
  ctx.restore();

  // Vertex marker
  ctx.save();
  ctx.beginPath();
  ctx.arc(vx, vy, 12, 0, Math.PI * 2);
  ctx.fillStyle = '#231a42';
  ctx.fill();
  ctx.restore();

  ctx.restore();
}
