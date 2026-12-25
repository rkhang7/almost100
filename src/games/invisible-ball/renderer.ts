import type { InvisibleBallChallenge } from './challenge.ts';
import {
  computeBallX,
  type InvisibleBallEvaluation,
  type InvisibleBallPhase,
} from './rules.ts';

export interface InvisibleBallRenderState {
  readonly challenge: InvisibleBallChallenge;
  readonly phase: InvisibleBallPhase;
  readonly elapsedFromStartMs: number;
  readonly evaluation: InvisibleBallEvaluation | null;
  readonly revealHidden: boolean;
  readonly isReplaying: boolean;
  readonly replayElapsedMs: number;
}

export function renderInvisibleBallCanvas(
  ctx: CanvasRenderingContext2D,
  state: InvisibleBallRenderState,
): void {
  const { challenge, phase, evaluation, revealHidden, isReplaying, replayElapsedMs } = state;
  const {
    boardWidth,
    boardHeight,
    trackY,
    ballRadius,
    xStart,
    xOcclusionStart,
    xOcclusionEnd,
    xTarget,
  } = challenge;

  ctx.save();
  ctx.clearRect(0, 0, boardWidth, boardHeight);

  // Playful light sky background
  const bg = ctx.createLinearGradient(0, 0, 0, boardHeight);
  bg.addColorStop(0, '#f0f9ff');
  bg.addColorStop(1, '#e0f2fe');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, boardWidth, boardHeight);

  // Subtle decorative grid dots (purely visual)
  ctx.fillStyle = 'rgba(14, 165, 233, 0.12)';
  for (let gx = 40; gx < boardWidth; gx += 40) {
    for (let gy = 40; gy < boardHeight; gy += 40) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Track rail
  const trackHeight = 14;
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.roundRect(24, trackY - trackHeight / 2, boardWidth - 48, trackHeight, 7);
  ctx.fill();

  // Track centerline
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(32, trackY);
  ctx.lineTo(boardWidth - 32, trackY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Determine ball position to draw
  let drawBallX: number | null = null;
  const showActiveBall =
    phase === 'READY' ||
    phase === 'VISIBLE_MOTION' ||
    (phase === 'OCCLUDED_MOTION' && false); // never show hidden ball while active

  if (phase === 'READY') {
    drawBallX = xStart;
  } else if (phase === 'VISIBLE_MOTION') {
    drawBallX = computeBallX(challenge, state.elapsedFromStartMs);
  } else if (isReplaying && evaluation !== null) {
    const clampedReplay = Math.min(replayElapsedMs, evaluation.elapsedFromStartMs);
    drawBallX = computeBallX(challenge, clampedReplay);
  } else if (phase === 'COMPLETED' && evaluation !== null) {
    drawBallX = evaluation.actualBallX;
  }

  // Draw ball BEFORE opaque occlusion curtain during active gameplay
  if (showActiveBall && drawBallX !== null) {
    drawBall(ctx, drawBallX, trackY, ballRadius, '#0284c7', '#38bdf8');
  }

  // Draw opaque occlusion region
  const occTop = trackY - 76;
  const occHeight = 152;
  const occWidth = xOcclusionEnd - xOcclusionStart;

  if (revealHidden) {
    // Translucent reveal after completion
    ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
    ctx.strokeStyle = '#0ea5e9';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.roundRect(xOcclusionStart, occTop, occWidth, occHeight, 16);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    // Completely opaque curtain during active gameplay
    const curtainGrad = ctx.createLinearGradient(
      xOcclusionStart,
      occTop,
      xOcclusionStart,
      occTop + occHeight,
    );
    curtainGrad.addColorStop(0, '#0f172a');
    curtainGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = curtainGrad;
    ctx.beginPath();
    ctx.roundRect(xOcclusionStart, occTop, occWidth, occHeight, 16);
    ctx.fill();

    // Decorative diagonal stripes on curtain (subtle, no position hints)
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(xOcclusionStart, occTop, occWidth, occHeight, 16);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 10;
    for (let sx = xOcclusionStart - occHeight; sx < xOcclusionEnd + occHeight; sx += 28) {
      ctx.beginPath();
      ctx.moveTo(sx, occTop);
      ctx.lineTo(sx + occHeight, occTop + occHeight);
      ctx.stroke();
    }
    ctx.restore();
  }

  // High-contrast target line (always visible)
  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(xTarget, occTop - 16);
  ctx.lineTo(xTarget, occTop + occHeight + 16);
  ctx.stroke();

  // Target flag triangle at top
  ctx.fillStyle = '#f43f5e';
  ctx.beginPath();
  ctx.moveTo(xTarget - 9, occTop - 26);
  ctx.lineTo(xTarget + 9, occTop - 26);
  ctx.lineTo(xTarget, occTop - 12);
  ctx.closePath();
  ctx.fill();

  // Label for target line
  ctx.fillStyle = '#be123c';
  ctx.font = '700 13px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VẠCH ĐÍCH', xTarget, occTop - 34);

  // Reveal ball AFTER curtain when completed or replaying
  if ((phase === 'COMPLETED' || isReplaying) && drawBallX !== null && revealHidden) {
    // Draw target ghost ring
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(xTarget, trackY, ballRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw directional error segment
    const clampedLineEnd = Math.max(16, Math.min(boardWidth - 16, drawBallX));
    ctx.strokeStyle = evaluation?.isPerfect ? '#10b981' : '#0284c7';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(xTarget, trackY + ballRadius + 24);
    ctx.lineTo(clampedLineEnd, trackY + ballRadius + 24);
    ctx.stroke();

    if (drawBallX >= -ballRadius && drawBallX <= boardWidth + ballRadius) {
      drawBall(
        ctx,
        drawBallX,
        trackY,
        ballRadius,
        evaluation?.isPerfect ? '#059669' : '#0284c7',
        evaluation?.isPerfect ? '#34d399' : '#38bdf8',
      );
    } else {
      // Truthful off-board indicator
      const edgeX = drawBallX > boardWidth ? boardWidth - 28 : 28;
      ctx.fillStyle = '#ef4444';
      ctx.font = '700 13px system-ui, -apple-system, sans-serif';
      ctx.textAlign = drawBallX > boardWidth ? 'right' : 'left';
      ctx.fillText(
        drawBallX > boardWidth ? 'Bóng đã đi quá khung →' : '← Bóng ngoài khung',
        edgeX,
        trackY - ballRadius - 10,
      );
    }
  } else if (phase === 'OCCLUDED_MOTION' && !revealHidden) {
    // Simple minimal label on curtain, no timer or hints
    ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.font = '600 14px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Nhấn khi tâm bóng chạm vạch', (xOcclusionStart + xOcclusionEnd) / 2, occTop + occHeight + 28);
  }

  ctx.restore();
}

function drawBall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  outerColor: string,
  highlightColor: string,
): void {
  // Shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
  ctx.beginPath();
  ctx.ellipse(x, y + r + 4, r * 0.8, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  const grad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  grad.addColorStop(0, highlightColor);
  grad.addColorStop(1, outerColor);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // Subtle center crosshair dot for visual precision
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath();
  ctx.arc(x, y, 2.5, 0, Math.PI * 2);
  ctx.fill();
}
