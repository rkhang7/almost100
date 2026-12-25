import { calculateScore } from '../../core/scoring/index.ts';
import {
  SAME_SIZE_MAX_RADIUS,
  SAME_SIZE_MEMORIZE_DURATION_MS,
  SAME_SIZE_MIN_RADIUS,
} from './challenge.ts';

export type SameSizePhase =
  | 'READY'
  | 'MEMORIZING'
  | 'ADJUSTING'
  | 'COMPLETED'
  | 'CANCELLED';

export interface SameSizeEvaluation {
  readonly targetRadius: number;
  readonly selectedRadius: number;
  /** `selectedRadius - targetRadius`. Negative = smaller, positive = larger. */
  readonly signedDiff: number;
  /** `|selectedRadius - targetRadius|`. */
  readonly rawError: number;
  /** `targetRadius`. */
  readonly scale: number;
  readonly score: number;
  readonly isPerfect: boolean;
}

export function isValidLogicalRadius(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    Number.isInteger(value) &&
    value >= SAME_SIZE_MIN_RADIUS &&
    value <= SAME_SIZE_MAX_RADIUS
  );
}

export function clampLogicalRadius(value: number): number {
  if (!Number.isFinite(value)) return SAME_SIZE_MIN_RADIUS;
  return Math.max(
    SAME_SIZE_MIN_RADIUS,
    Math.min(SAME_SIZE_MAX_RADIUS, Math.round(value)),
  );
}

/**
 * Resolves whether the memorizing phase has ended strictly by monotonic elapsed ms.
 * Never depends on frame count.
 */
export function isMemorizePhaseElapsed(elapsedMs: number): boolean {
  return Number.isFinite(elapsedMs) && elapsedMs >= SAME_SIZE_MEMORIZE_DURATION_MS;
}

/**
 * Evaluates a player's reproduced radius against the sample target radius.
 * Formula (approved PRD):
 * - E = |selectedRadius - targetRadius|
 * - S = targetRadius
 * Exact perfect requires integer radius equality.
 */
export function evaluateSameSize(
  targetRadius: number,
  selectedRadius: number,
): SameSizeEvaluation {
  if (!isValidLogicalRadius(targetRadius)) {
    throw new RangeError(
      `targetRadius must be an integer in [${SAME_SIZE_MIN_RADIUS}, ${SAME_SIZE_MAX_RADIUS}]`,
    );
  }
  if (!isValidLogicalRadius(selectedRadius)) {
    throw new RangeError(
      `selectedRadius must be an integer in [${SAME_SIZE_MIN_RADIUS}, ${SAME_SIZE_MAX_RADIUS}]`,
    );
  }

  const signedDiff = selectedRadius - targetRadius;
  const rawError = Math.abs(signedDiff);
  const scale = targetRadius;

  const scoreResult = calculateScore({
    rawError,
    scale,
  });

  return Object.freeze({
    targetRadius,
    selectedRadius,
    signedDiff,
    rawError,
    scale,
    score: scoreResult.score,
    isPerfect: rawError === 0,
  });
}
