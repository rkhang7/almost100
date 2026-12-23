import type { FindCenterChallenge } from './challenge.ts';
import {
  FIND_CENTER_LOGICAL_SIZE,
  FIND_CENTER_STROKE_WIDTH,
  computeZoomDetailViewport,
  type LogicalPoint,
} from './geometry.ts';

export interface Canvas2DLike {
  clearRect(x: number, y: number, w: number, h: number): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  closePath(): void;
  arc(
    x: number,
    y: number,
    radius: number,
    startAngle: number,
    endAngle: number,
  ): void;
  stroke(): void;
  fill(): void;
  save(): void;
  restore(): void;
  translate(x: number, y: number): void;
  scale(x: number, y: number): void;
  setLineDash(segments: number[]): void;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  fillStyle: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
}

export interface FindCenterBoardRenderState {
  readonly state: 'READY' | 'PLAYING' | 'COMPLETED' | 'CANCELLED';
  readonly challenge: FindCenterChallenge | null;
  readonly aimPoint: LogicalPoint | null;
  readonly completedSelection: LogicalPoint | null;
  readonly isPerfect: boolean;
}

const INK_COLOR = '#231a42';
const CIRCLE_FILL = 'rgba(178, 245, 200, 0.38)';
const CIRCLE_STROKE = '#1f5e4b';
const AIM_PURPLE = '#6434dc';
const TRUE_CENTER_GREEN = '#15803d';
const PERFECT_GOLD = '#fff4af';

function drawChallengeCircle(
  ctx: Canvas2DLike,
  challenge: FindCenterChallenge,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(challenge.centerX, challenge.centerY, challenge.radius, 0, Math.PI * 2);
  ctx.fillStyle = CIRCLE_FILL;
  ctx.fill();
  ctx.lineWidth = FIND_CENTER_STROKE_WIDTH;
  ctx.strokeStyle = CIRCLE_STROKE;
  ctx.stroke();

  // Thin crisp ink accent outline to preserve Playful black-outline style
  ctx.beginPath();
  ctx.arc(challenge.centerX, challenge.centerY, challenge.radius, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK_COLOR;
  ctx.stroke();
  ctx.restore();
}

function drawAimCrosshair(
  ctx: Canvas2DLike,
  point: LogicalPoint,
  scaleFactor = 1,
): void {
  const arm = 22 * scaleFactor;
  const ringRadius = 11 * scaleFactor;
  const dotRadius = 3.2 * scaleFactor;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // White halo for contrast over any background/stroke
  ctx.beginPath();
  ctx.moveTo(point.x - arm, point.y);
  ctx.lineTo(point.x + arm, point.y);
  ctx.moveTo(point.x, point.y - arm);
  ctx.lineTo(point.x, point.y + arm);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6 * scaleFactor;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(point.x - arm, point.y);
  ctx.lineTo(point.x + arm, point.y);
  ctx.moveTo(point.x, point.y - arm);
  ctx.lineTo(point.x, point.y + arm);
  ctx.strokeStyle = AIM_PURPLE;
  ctx.lineWidth = 3 * scaleFactor;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(point.x, point.y, ringRadius, 0, Math.PI * 2);
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2.5 * scaleFactor;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(point.x, point.y, dotRadius, 0, Math.PI * 2);
  ctx.fillStyle = AIM_PURPLE;
  ctx.fill();
  ctx.restore();
}

function drawTrueCenterMarker(
  ctx: Canvas2DLike,
  x: number,
  y: number,
  unitScale = 1,
): void {
  const diamondRadius = 14 * unitScale;
  const arm = 24 * unitScale;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Crosshair halo
  ctx.beginPath();
  ctx.moveTo(x - arm, y);
  ctx.lineTo(x + arm, y);
  ctx.moveTo(x, y - arm);
  ctx.lineTo(x, y + arm);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 7 * unitScale;
  ctx.stroke();

  // Green crosshair lines
  ctx.beginPath();
  ctx.moveTo(x - arm, y);
  ctx.lineTo(x + arm, y);
  ctx.moveTo(x, y - arm);
  ctx.lineTo(x, y + arm);
  ctx.strokeStyle = TRUE_CENTER_GREEN;
  ctx.lineWidth = 3.5 * unitScale;
  ctx.stroke();

  // Distinct diamond shape in green with dark outline
  ctx.beginPath();
  ctx.moveTo(x, y - diamondRadius);
  ctx.lineTo(x + diamondRadius, y);
  ctx.lineTo(x, y + diamondRadius);
  ctx.lineTo(x - diamondRadius, y);
  ctx.closePath();
  ctx.fillStyle = TRUE_CENTER_GREEN;
  ctx.fill();
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 3 * unitScale;
  ctx.stroke();
  ctx.restore();
}

function drawPlayerSelectionMarker(
  ctx: Canvas2DLike,
  x: number,
  y: number,
  unitScale = 1,
): void {
  const outerRadius = 14 * unitScale;
  const dotRadius = 5 * unitScale;

  ctx.save();
  // Distinct circular ring marker in purple with white halo & ink outline
  ctx.beginPath();
  ctx.arc(x, y, outerRadius, 0, Math.PI * 2);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 7 * unitScale;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x, y, outerRadius, 0, Math.PI * 2);
  ctx.strokeStyle = AIM_PURPLE;
  ctx.lineWidth = 4.5 * unitScale;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x, y, outerRadius + 2 * unitScale, 0, Math.PI * 2);
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2 * unitScale;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x, y, dotRadius, 0, Math.PI * 2);
  ctx.fillStyle = AIM_PURPLE;
  ctx.fill();
  ctx.restore();
}

function drawPerfectCombinedMarker(
  ctx: Canvas2DLike,
  x: number,
  y: number,
): void {
  ctx.save();
  ctx.lineCap = 'round';

  // Golden celebratory halo
  ctx.beginPath();
  ctx.arc(x, y, 28, 0, Math.PI * 2);
  ctx.fillStyle = PERFECT_GOLD;
  ctx.fill();
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Green + purple dual rings
  ctx.beginPath();
  ctx.arc(x, y, 19, 0, Math.PI * 2);
  ctx.strokeStyle = TRUE_CENTER_GREEN;
  ctx.lineWidth = 4.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x, y, 11, 0, Math.PI * 2);
  ctx.strokeStyle = AIM_PURPLE;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Crosshair
  ctx.beginPath();
  ctx.moveTo(x - 34, y);
  ctx.lineTo(x + 34, y);
  ctx.moveTo(x, y - 34);
  ctx.lineTo(x, y + 34);
  ctx.strokeStyle = TRUE_CENTER_GREEN;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x, y, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = INK_COLOR;
  ctx.fill();
  ctx.restore();
}

/**
 * Renders the 1000x1000 logical Find the Center board.
 * Never draws the hidden center during READY, PLAYING, or CANCELLED states.
 */
export function renderFindCenterBoard(
  ctx: Canvas2DLike,
  renderState: FindCenterBoardRenderState,
): void {
  ctx.clearRect(0, 0, FIND_CENTER_LOGICAL_SIZE, FIND_CENTER_LOGICAL_SIZE);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const { challenge, state, aimPoint, completedSelection, isPerfect } =
    renderState;

  if (!challenge) {
    return;
  }

  // Always preserve and display the target circle without center guides
  drawChallengeCircle(ctx, challenge);

  if (state === 'PLAYING' && aimPoint !== null) {
    drawAimCrosshair(ctx, aimPoint, 1);
    return;
  }

  if (state === 'COMPLETED' && completedSelection !== null) {
    if (isPerfect) {
      drawPerfectCombinedMarker(ctx, challenge.centerX, challenge.centerY);
      return;
    }

    // Connecting line between true center and player selection
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(challenge.centerX, challenge.centerY);
    ctx.lineTo(completedSelection.x, completedSelection.y);
    ctx.setLineDash([12, 10]);
    ctx.strokeStyle = INK_COLOR;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    drawTrueCenterMarker(ctx, challenge.centerX, challenge.centerY, 1);
    drawPlayerSelectionMarker(
      ctx,
      completedSelection.x,
      completedSelection.y,
      1,
    );
  }
}

/**
 * Renders the mobile touch magnifier centered on the current pointer logical
 * position using actual visual circle geometry without revealing the hidden center.
 */
export function renderFindCenterMagnifier(
  ctx: Canvas2DLike,
  params: {
    readonly width: number;
    readonly height: number;
    readonly focusLogicalX: number;
    readonly focusLogicalY: number;
    readonly zoomFactor: number;
    readonly challenge: FindCenterChallenge;
    readonly logicalToCssScale: number;
  },
): void {
  const {
    width,
    height,
    focusLogicalX,
    focusLogicalY,
    zoomFactor,
    challenge,
    logicalToCssScale,
  } = params;

  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.fillStyle = '#fffdf6';
  ctx.fillRect(0, 0, width, height);

  const scale = Math.max(0.25, logicalToCssScale) * zoomFactor;
  ctx.translate(width / 2, height / 2);
  ctx.scale(scale, scale);
  ctx.translate(-focusLogicalX, -focusLogicalY);

  drawChallengeCircle(ctx, challenge);
  ctx.restore();

  // Draw crisp centered aiming crosshair inside the loupe
  const cx = width / 2;
  const cy = height / 2;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 14, cy);
  ctx.lineTo(cx + 14, cy);
  ctx.moveTo(cx, cy - 14);
  ctx.lineTo(cx, cy + 14);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - 14, cy);
  ctx.lineTo(cx + 14, cy);
  ctx.moveTo(cx, cy - 14);
  ctx.lineTo(cx, cy + 14);
  ctx.strokeStyle = AIM_PURPLE;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fillStyle = AIM_PURPLE;
  ctx.fill();
  ctx.restore();
}

/**
 * Renders the near-perfect enlarged detail view preserving exact relative
 * direction and dx:dy ratio between true center and player selection.
 */
export function renderFindCenterZoomDetail(
  ctx: Canvas2DLike,
  params: {
    readonly size: number;
    readonly centerX: number;
    readonly centerY: number;
    readonly selectedX: number;
    readonly selectedY: number;
  },
): void {
  const { size, centerX, centerY, selectedX, selectedY } = params;
  const viewport = computeZoomDetailViewport(
    centerX,
    centerY,
    selectedX,
    selectedY,
  );
  const scale = size / (viewport.halfSpan * 2);
  // Keep marker radius around ~6.5 CSS px regardless of zoom factor so markers stay distinct even at 1-unit offset
  const unitScale = 0.46 / scale;

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.fillStyle = '#fffdf6';
  ctx.fillRect(0, 0, size, size);

  ctx.translate(size / 2, size / 2);
  ctx.scale(scale, scale);
  ctx.translate(-viewport.centerLogicalX, -viewport.centerLogicalY);

  // Subtle single-unit reference ticks around the zoomed view (post-completion only)
  const minGridX = Math.floor(viewport.centerLogicalX - viewport.halfSpan);
  const maxGridX = Math.ceil(viewport.centerLogicalX + viewport.halfSpan);
  const minGridY = Math.floor(viewport.centerLogicalY - viewport.halfSpan);
  const maxGridY = Math.ceil(viewport.centerLogicalY + viewport.halfSpan);

  ctx.beginPath();
  for (let gx = minGridX; gx <= maxGridX; gx += 1) {
    ctx.moveTo(gx, minGridY);
    ctx.lineTo(gx, maxGridY);
  }
  for (let gy = minGridY; gy <= maxGridY; gy += 1) {
    ctx.moveTo(minGridX, gy);
    ctx.lineTo(maxGridX, gy);
  }
  ctx.strokeStyle = 'rgba(35, 26, 66, 0.1)';
  ctx.lineWidth = Math.max(0.03, 1 / scale);
  ctx.stroke();

  // Connecting line preserving exact relative angle & dx:dy ratio
  ctx.beginPath();
  ctx.moveTo(centerX, centerY);
  ctx.lineTo(selectedX, selectedY);
  ctx.setLineDash([4 / scale, 3 / scale]);
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2.5 / scale;
  ctx.stroke();
  ctx.setLineDash([]);

  drawTrueCenterMarker(ctx, centerX, centerY, unitScale);
  drawPlayerSelectionMarker(ctx, selectedX, selectedY, unitScale);
  ctx.restore();
}
