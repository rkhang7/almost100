export const PERFECT_ANGLE_SCALE_TENTHS = 1800; // 180.0 degrees
export const PERFECT_ANGLE_MIN_RADIUS = 12;

export interface PerfectAngleEvaluationValid {
  readonly valid: true;
  readonly targetTenths: number;
  readonly selectedTenths: number;
  readonly rawError: number; // integer tenths of a degree
  readonly scale: number; // always 1800
  readonly isExactPerfect: boolean;
  readonly isTooSmall: boolean;
  readonly isTooLarge: boolean;
}

export interface PerfectAngleEvaluationInvalid {
  readonly valid: false;
  readonly reason: 'AT_VERTEX' | 'INVALID_INPUT';
}

export type PerfectAngleEvaluation =
  | PerfectAngleEvaluationValid
  | PerfectAngleEvaluationInvalid;

/**
 * Normalizes any angle in degrees to [0, 360).
 */
export function normalizeAngle360(deg: number): number {
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
}

/**
 * Computes the smaller unsigned angle between two ray angles in [0, 180] degrees,
 * properly handling 0°/360° wraparound.
 */
export function computeSmallerAngleDeg(angleA: number, angleB: number): number {
  const diff = Math.abs(normalizeAngle360(angleA) - normalizeAngle360(angleB));
  return diff > 180 ? 360 - diff : diff;
}

/**
 * Quantizes an angle in degrees to integer tenths of a degree (0..1800).
 */
export function quantizeAngleToTenths(deg: number): number {
  const clamped = Math.max(0, Math.min(180, deg));
  return Math.round(clamped * 10);
}

export function formatTenthsDeg(tenths: number): string {
  return `${(tenths / 10).toFixed(1).replace('.', ',')}°`;
}

export function evaluatePerfectAngleSelection(
  targetDegrees: number,
  referenceAngleDeg: number,
  selectedRayAngleDeg: number,
): PerfectAngleEvaluation {
  if (
    !Number.isFinite(targetDegrees) ||
    !Number.isFinite(referenceAngleDeg) ||
    !Number.isFinite(selectedRayAngleDeg)
  ) {
    return { valid: false, reason: 'INVALID_INPUT' };
  }

  const targetTenths = Math.round(targetDegrees * 10);
  const measuredDeg = computeSmallerAngleDeg(referenceAngleDeg, selectedRayAngleDeg);
  const selectedTenths = quantizeAngleToTenths(measuredDeg);
  const rawError = Math.abs(selectedTenths - targetTenths);

  return {
    valid: true,
    targetTenths,
    selectedTenths,
    rawError,
    scale: PERFECT_ANGLE_SCALE_TENTHS,
    isExactPerfect: rawError === 0,
    isTooSmall: selectedTenths < targetTenths,
    isTooLarge: selectedTenths > targetTenths,
  };
}

export function evaluatePerfectAnglePoint(
  targetDegrees: number,
  referenceAngleDeg: number,
  vertexX: number,
  vertexY: number,
  pointX: number,
  pointY: number,
): PerfectAngleEvaluation {
  if (!Number.isFinite(pointX) || !Number.isFinite(pointY)) {
    return { valid: false, reason: 'INVALID_INPUT' };
  }
  const dx = pointX - vertexX;
  const dy = pointY - vertexY;
  if (Math.hypot(dx, dy) < PERFECT_ANGLE_MIN_RADIUS) {
    return { valid: false, reason: 'AT_VERTEX' };
  }
  const rayDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  return evaluatePerfectAngleSelection(targetDegrees, referenceAngleDeg, rayDeg);
}
