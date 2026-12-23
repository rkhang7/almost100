import {
  ANGULAR_BOUNDARY_EPSILON_DEG,
  PERFECT_CIRCLE_CENTER,
  PERFECT_CIRCLE_MAX_NET_ANGLE_DEG,
  PERFECT_CIRCLE_MAX_RADIUS,
  PERFECT_CIRCLE_MAX_SAMPLES,
  PERFECT_CIRCLE_MAX_STEP_ANGLE_DEG,
  PERFECT_CIRCLE_MAX_TOTAL_MOVEMENT_DEG,
  PERFECT_CIRCLE_MIN_DISTINCT_POINTS,
  PERFECT_CIRCLE_MIN_NET_ANGLE_DEG,
  PERFECT_CIRCLE_MIN_RADIUS,
  computeDistance,
  isFinitePoint,
  isInsideBoard,
  segmentCrossesCenter,
  signedAngularDifferenceDeg,
  type StrokePoint,
} from './geometry.ts';
import {
  countGloballyDistinctPoints,
  deduplicateConsecutivePoints,
} from './sampling.ts';

export type InvalidStrokeReason =
  | 'INVALID_COORDINATE'
  | 'RADIUS_TOO_SMALL'
  | 'RADIUS_TOO_LARGE'
  | 'INSUFFICIENT_POINTS'
  | 'CENTER_CROSSING'
  | 'INCOMPLETE_CIRCLE'
  | 'MULTIPLE_LOOPS'
  | 'EXCESSIVE_BACKTRACKING'
  | 'ANGULAR_STEP_TOO_LARGE'
  | 'OUTSIDE_BOARD'
  | 'MAX_SAMPLES_EXCEEDED';

export interface ValidStrokeValidation {
  readonly valid: true;
  readonly points: readonly StrokePoint[];
  readonly rawSampleCount: number;
  readonly distinctPointCount: number;
  readonly radius: number;
  readonly netAngleDegrees: number;
  readonly totalAngularMovementDegrees: number;
  readonly orientation: 'clockwise' | 'counterclockwise';
}

export interface InvalidStrokeValidation {
  readonly valid: false;
  readonly reason: InvalidStrokeReason;
  readonly detail?: string;
}

export type StrokeValidationResult =
  | ValidStrokeValidation
  | InvalidStrokeValidation;

/**
 * Pure, deterministic stroke validity checker implementing all PRD rules for G01.
 *
 * Floating-point boundary handling:
 * - `ANGULAR_BOUNDARY_EPSILON_DEG = 1e-9` accommodates binary64 radian/degree
 *   conversion noise at exact angular validation limits (30°, 345°, 375°, 410°).
 * - This tolerance is never applied to scoring or exact-perfect checks.
 */
export function validatePerfectCircleStroke(
  rawPoints: readonly StrokePoint[],
  center: StrokePoint = PERFECT_CIRCLE_CENTER,
): StrokeValidationResult {
  if (!Array.isArray(rawPoints) || rawPoints.length === 0) {
    return { valid: false, reason: 'INSUFFICIENT_POINTS' };
  }

  if (rawPoints.length > PERFECT_CIRCLE_MAX_SAMPLES) {
    return { valid: false, reason: 'MAX_SAMPLES_EXCEEDED' };
  }

  for (let i = 0; i < rawPoints.length; i += 1) {
    if (!isFinitePoint(rawPoints[i])) {
      return { valid: false, reason: 'INVALID_COORDINATE' };
    }
  }

  for (let i = 0; i < rawPoints.length; i += 1) {
    if (!isInsideBoard(rawPoints[i].x, rawPoints[i].y)) {
      return { valid: false, reason: 'OUTSIDE_BOARD' };
    }
  }

  const points = deduplicateConsecutivePoints(rawPoints);
  if (points.length === 0) {
    return { valid: false, reason: 'INSUFFICIENT_POINTS' };
  }

  const radius = computeDistance(points[0], center);
  if (radius === 0) {
    return { valid: false, reason: 'CENTER_CROSSING' };
  }
  if (radius < PERFECT_CIRCLE_MIN_RADIUS) {
    return { valid: false, reason: 'RADIUS_TOO_SMALL' };
  }
  if (radius > PERFECT_CIRCLE_MAX_RADIUS) {
    return { valid: false, reason: 'RADIUS_TOO_LARGE' };
  }

  // Reject any measured point lying exactly at center or any segment crossing O
  for (let i = 0; i < points.length; i += 1) {
    const p = points[i];
    if (p.x === center.x && p.y === center.y) {
      return { valid: false, reason: 'CENTER_CROSSING' };
    }
    if (i > 0 && segmentCrossesCenter(points[i - 1], p, center)) {
      return { valid: false, reason: 'CENTER_CROSSING' };
    }
  }

  const distinctPointCount = countGloballyDistinctPoints(points);
  if (distinctPointCount < PERFECT_CIRCLE_MIN_DISTINCT_POINTS) {
    return { valid: false, reason: 'INSUFFICIENT_POINTS' };
  }

  let prevAngleRad = Math.atan2(
    points[0].y - center.y,
    points[0].x - center.x,
  );
  let netAngleDegrees = 0;
  let totalAngularMovementDegrees = 0;

  for (let i = 1; i < points.length; i += 1) {
    const nextAngleRad = Math.atan2(
      points[i].y - center.y,
      points[i].x - center.x,
    );
    const stepDeg = signedAngularDifferenceDeg(prevAngleRad, nextAngleRad);
    prevAngleRad = nextAngleRad;

    if (
      Math.abs(stepDeg) >
      PERFECT_CIRCLE_MAX_STEP_ANGLE_DEG + ANGULAR_BOUNDARY_EPSILON_DEG
    ) {
      return { valid: false, reason: 'ANGULAR_STEP_TOO_LARGE' };
    }

    netAngleDegrees += stepDeg;
    totalAngularMovementDegrees += Math.abs(stepDeg);
  }

  const absNet = Math.abs(netAngleDegrees);
  if (absNet > PERFECT_CIRCLE_MAX_NET_ANGLE_DEG + ANGULAR_BOUNDARY_EPSILON_DEG) {
    return { valid: false, reason: 'MULTIPLE_LOOPS' };
  }
  if (absNet < PERFECT_CIRCLE_MIN_NET_ANGLE_DEG - ANGULAR_BOUNDARY_EPSILON_DEG) {
    return { valid: false, reason: 'INCOMPLETE_CIRCLE' };
  }
  if (
    totalAngularMovementDegrees >
    PERFECT_CIRCLE_MAX_TOTAL_MOVEMENT_DEG + ANGULAR_BOUNDARY_EPSILON_DEG
  ) {
    return { valid: false, reason: 'EXCESSIVE_BACKTRACKING' };
  }

  return Object.freeze({
    valid: true,
    points: Object.freeze(points),
    rawSampleCount: rawPoints.length,
    distinctPointCount,
    radius,
    netAngleDegrees,
    totalAngularMovementDegrees,
    orientation: netAngleDegrees >= 0 ? 'clockwise' : 'counterclockwise',
  });
}
