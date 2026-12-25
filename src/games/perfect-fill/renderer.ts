import {
  PERFECT_FILL_LOGICAL_HEIGHT,
  PERFECT_FILL_LOGICAL_WIDTH,
} from './definition.ts';
import { formatVolumePercent } from './challenge.ts';
import {
  VESSEL_CAPACITY_UNITS,
  volumeToHeight,
  type VesselProfile,
} from './vessels.ts';

export interface PerfectFillRenderState {
  readonly vessel: VesselProfile;
  readonly filledUnits: number;
  readonly targetUnits: number;
  readonly showTargetLine: boolean;
  readonly isFilling: boolean;
}

const VESSEL_BOTTOM_Y = 416;
const VESSEL_TOP_Y = 76;
const VESSEL_HEIGHT = VESSEL_BOTTOM_Y - VESSEL_TOP_Y;
const VESSEL_CENTER_X = PERFECT_FILL_LOGICAL_WIDTH / 2;
const VESSEL_MAX_HALF_WIDTH = 136;

function buildVesselPath(ctx: CanvasRenderingContext2D, vessel: VesselProfile): void {
  const steps = 64;
  ctx.beginPath();
  for (let i = 0; i <= steps; i += 1) {
    const h = i / steps;
    const y = VESSEL_BOTTOM_Y - h * VESSEL_HEIGHT;
    const x = VESSEL_CENTER_X - vessel.halfWidthAt(h) * VESSEL_MAX_HALF_WIDTH;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = steps; i >= 0; i -= 1) {
    const h = i / steps;
    const y = VESSEL_BOTTOM_Y - h * VESSEL_HEIGHT;
    const x = VESSEL_CENTER_X + vessel.halfWidthAt(h) * VESSEL_MAX_HALF_WIDTH;
    ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export function renderPerfectFillCanvas(
  ctx: CanvasRenderingContext2D,
  state: PerfectFillRenderState,
): void {
  const { vessel, filledUnits, targetUnits, showTargetLine, isFilling } = state;

  ctx.save();
  ctx.clearRect(0, 0, PERFECT_FILL_LOGICAL_WIDTH, PERFECT_FILL_LOGICAL_HEIGHT);

  // Soft aqua playful background
  const bg = ctx.createLinearGradient(0, 0, 0, PERFECT_FILL_LOGICAL_HEIGHT);
  bg.addColorStop(0, '#ecfeff');
  bg.addColorStop(1, '#cffafe');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, PERFECT_FILL_LOGICAL_WIDTH, PERFECT_FILL_LOGICAL_HEIGHT);

  // Vessel shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.1)';
  ctx.beginPath();
  ctx.ellipse(
    VESSEL_CENTER_X,
    VESSEL_BOTTOM_Y + 12,
    vessel.halfWidthAt(0) * VESSEL_MAX_HALF_WIDTH * 0.92,
    10,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  // Fill vessel interior background
  buildVesselPath(ctx, vessel);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.fill();

  // Clip strictly to the mathematical vessel shape before drawing liquid
  ctx.save();
  buildVesselPath(ctx, vessel);
  ctx.clip();

  const liquidHeightFrac = volumeToHeight(vessel, filledUnits);
  if (liquidHeightFrac > 0) {
    const liquidTopY = VESSEL_BOTTOM_Y - liquidHeightFrac * VESSEL_HEIGHT;
    const liquidGrad = ctx.createLinearGradient(0, liquidTopY, 0, VESSEL_BOTTOM_Y);
    liquidGrad.addColorStop(0, isFilling ? '#22d3ee' : '#06b6d4');
    liquidGrad.addColorStop(1, '#0891b2');
    ctx.fillStyle = liquidGrad;
    ctx.fillRect(0, liquidTopY, PERFECT_FILL_LOGICAL_WIDTH, VESSEL_BOTTOM_Y - liquidTopY + 4);

    // Subtle surface meniscus highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.fillRect(0, liquidTopY, PERFECT_FILL_LOGICAL_WIDTH, 4);
  }

  ctx.restore();

  // Target fill line (ONLY after completion)
  if (showTargetLine) {
    const targetHeightFrac = volumeToHeight(vessel, targetUnits);
    const targetY = VESSEL_BOTTOM_Y - targetHeightFrac * VESSEL_HEIGHT;
    const hw = vessel.halfWidthAt(targetHeightFrac) * VESSEL_MAX_HALF_WIDTH;

    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 5]);
    ctx.beginPath();
    ctx.moveTo(VESSEL_CENTER_X - hw - 18, targetY);
    ctx.lineTo(VESSEL_CENTER_X + hw + 18, targetY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#be123c';
    ctx.font = '700 13px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      `Mục tiêu ${formatVolumePercent(targetUnits)}`,
      VESSEL_CENTER_X + hw + 22,
      targetY + 4,
    );
  }

  // Vessel outline
  buildVesselPath(ctx, vessel);
  ctx.strokeStyle = '#0e7490';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Top rim highlight
  const topHw = vessel.halfWidthAt(1) * VESSEL_MAX_HALF_WIDTH;
  ctx.strokeStyle = '#0891b2';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(VESSEL_CENTER_X - topHw - 6, VESSEL_TOP_Y);
  ctx.lineTo(VESSEL_CENTER_X + topHw + 6, VESSEL_TOP_Y);
  ctx.stroke();

  // Capacity label (100% full line)
  ctx.fillStyle = '#475569';
  ctx.font = '600 12px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${VESSEL_CAPACITY_UNITS / 10}%`, VESSEL_CENTER_X - topHw - 14, VESSEL_TOP_Y + 4);

  // Subtle vessel profile label at bottom
  ctx.fillStyle = '#334155';
  ctx.font = '600 14px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(vessel.label, VESSEL_CENTER_X, VESSEL_BOTTOM_Y + 40);

  ctx.restore();
}
