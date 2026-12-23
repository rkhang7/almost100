export const PERFECT_CIRCLE_LOGICAL_SIZE = 1000;
export const PERFECT_CIRCLE_CENTER_X = 500;
export const PERFECT_CIRCLE_CENTER_Y = 500;
export const PERFECT_CIRCLE_MIN_RADIUS = 180;
export const PERFECT_CIRCLE_MAX_RADIUS = 420;
export const PERFECT_CIRCLE_MIN_DISTINCT_POINTS = 24;
export const PERFECT_CIRCLE_MAX_SAMPLES = 10_000;

export const PERFECT_CIRCLE_MIN_NET_ANGLE_DEG = 345;
export const PERFECT_CIRCLE_MAX_NET_ANGLE_DEG = 375;
export const PERFECT_CIRCLE_MAX_TOTAL_MOVEMENT_DEG = 410;
export const PERFECT_CIRCLE_MAX_STEP_ANGLE_DEG = 30;

/**
 * Small IEEE-754 boundary tolerance (in degrees) used strictly for angular
 * validation thresholds (345°, 375°, 410°, 30°). Never used to award 100%.
 */
export const ANGULAR_BOUNDARY_EPSILON_DEG = 1e-9;

export interface StrokePoint {
  readonly x: number;
  readonly y: number;
}

export const PERFECT_CIRCLE_CENTER: StrokePoint = Object.freeze({
  x: PERFECT_CIRCLE_CENTER_X,
  y: PERFECT_CIRCLE_CENTER_Y,
});

export function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

export function isFinitePoint(point: unknown): point is StrokePoint {
  if (point === null || typeof point !== 'object') {
    return false;
  }
  const p = point as { x?: unknown; y?: unknown };
  return (
    typeof p.x === 'number' &&
    typeof p.y === 'number' &&
    Number.isFinite(p.x) &&
    Number.isFinite(p.y)
  );
}

export function isInsideBoard(x: number, y: number): boolean {
  return (
    Number.isFinite(x) &&
    Number.isFinite(y) &&
    x >= 0 &&
    x <= PERFECT_CIRCLE_LOGICAL_SIZE &&
    y >= 0 &&
    y <= PERFECT_CIRCLE_LOGICAL_SIZE
  );
}

export function computeSquaredDistance(a: StrokePoint, b: StrokePoint): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

export function computeDistance(a: StrokePoint, b: StrokePoint): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  if (dx === 0 && dy === 0) {
    return 0;
  }
  return Math.hypot(dx, dy);
}

/**
 * Returns the exact squared distance from a point to the board center O.
 */
export function computeSquaredRadius(
  point: StrokePoint,
  center: StrokePoint = PERFECT_CIRCLE_CENTER,
): number {
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  return dx * dx + dy * dy;
}

/**
 * Numerically stable signed radial deviation relative to the starting radius.
 * Uses (r_i^2 - R^2) / (r_i + R) to avoid catastrophic cancellation near R.
 * Also checks axis-split squared difference if the summed difference cancels.
 */
export function computeStableSignedRadialDeviation(
  point: StrokePoint,
  firstPoint: StrokePoint,
  targetRadius: number,
  targetRadiusSq: number,
  center: StrokePoint = PERFECT_CIRCLE_CENTER,
): number {
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  const dx0 = firstPoint.x - center.x;
  const dy0 = firstPoint.y - center.y;

  const rSq = dx * dx + dy * dy;
  let rSqDiff = rSq - targetRadiusSq;
  if (rSqDiff === 0) {
    const splitDiff =
      (dx - dx0) * (dx + dx0) + (dy - dy0) * (dy + dy0);
    if (splitDiff === 0) {
      return 0;
    }
    rSqDiff = splitDiff;
  }

  const ri = Math.hypot(dx, dy);
  const denom = ri + targetRadius;
  if (denom === 0) {
    return 0;
  }
  return normalizeZero(rSqDiff / denom);
}

/**
 * Returns true if the closed line segment AB passes directly through center O.
 */
export function segmentCrossesCenter(
  a: StrokePoint,
  b: StrokePoint,
  center: StrokePoint = PERFECT_CIRCLE_CENTER,
): boolean {
  const ax = a.x - center.x;
  const ay = a.y - center.y;
  const bx = b.x - center.x;
  const by = b.y - center.y;

  if ((ax === 0 && ay === 0) || (bx === 0 && by === 0)) {
    return true;
  }

  const abx = bx - ax;
  const aby = by - ay;
  const abLenSq = abx * abx + aby * aby;
  if (abLenSq === 0) {
    return false;
  }

  const dot = -(ax * abx + ay * aby);
  if (dot <= 0 || dot >= abLenSq) {
    return false;
  }

  // Exact collinearity test via cross product (avoids division rounding false positives)
  const cross = ax * by - ay * bx;
  if (cross === 0) {
    return true;
  }

  const t = dot / abLenSq;
  const closestX = ax + t * abx;
  const closestY = ay + t * aby;
  const closestDistSq = closestX * closestX + closestY * closestY;
  // Treat passing within 1e-6 logical units as crossing the exact center marker
  return closestDistSq <= 1e-12;
}

/**
 * Normalizes a polar angle in radians into [0, 360) degrees.
 */
export function normalizeAngleDeg(radians: number): number {
  let deg = (radians * 180) / Math.PI;
  deg = ((deg % 360) + 360) % 360;
  if (deg >= 360) {
    deg = 0;
  }
  return normalizeZero(deg);
}

/**
 * Computes signed shortest angular step from angle1 to angle2 in degrees
 * properly wrapped across the -180 / +180 discontinuity.
 */
export function signedAngularDifferenceDeg(
  prevAngleRad: number,
  nextAngleRad: number,
): number {
  const deltaRad = nextAngleRad - prevAngleRad;
  const wrappedRad = Math.atan2(Math.sin(deltaRad), Math.cos(deltaRad));
  return normalizeZero((wrappedRad * 180) / Math.PI);
}

/**
 * Screen-coordinate sector label (Y-down: smaller Y is top / phía trên).
 */
export type CircleSector =
  | 'top'
  | 'top-right'
  | 'right'
  | 'bottom-right'
  | 'bottom'
  | 'bottom-left'
  | 'left'
  | 'top-left';

export function getCircleSector(
  point: StrokePoint,
  center: StrokePoint = PERFECT_CIRCLE_CENTER,
): CircleSector {
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  const deg = normalizeAngleDeg(Math.atan2(dy, dx));
  // atan2 in Y-down screen coords: 0° = right, 90° = bottom, 180° = left, 270° = top
  if (deg >= 337.5 || deg < 22.5) return 'right';
  if (deg < 67.5) return 'bottom-right';
  if (deg < 112.5) return 'bottom';
  if (deg < 157.5) return 'bottom-left';
  if (deg < 202.5) return 'left';
  if (deg < 247.5) return 'top-left';
  if (deg < 292.5) return 'top';
  return 'top-right';
}
