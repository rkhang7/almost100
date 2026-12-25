import { calculateScore } from '../../core/scoring/index.ts';
import { VESSEL_CAPACITY_UNITS } from './vessels.ts';

export const PERFECT_FILL_MS_PER_UNIT = 10;
export const PERFECT_FILL_FULL_DURATION_MS =
  VESSEL_CAPACITY_UNITS * PERFECT_FILL_MS_PER_UNIT; // 10,000 ms

export interface PerfectFillEvaluation {
  readonly elapsedMs: number;
  readonly filledUnits: number;
  readonly targetUnits: number;
  /** Signed volume error in units: negative = underfilled, positive = overfilled. */
  readonly signedErrorUnits: number;
  /** Absolute volume error E = |filledUnits - targetUnits|. */
  readonly rawErrorUnits: number;
  /** Scale S = 1000. */
  readonly scaleUnits: number;
  readonly score: number;
  readonly isPerfect: boolean;
  readonly autoCompletedFull: boolean;
}

/**
 * Analytical volume calculation derived from monotonic elapsed time.
 * Every completed 10 ms interval adds exactly 1 volume unit, capped at 1000.
 * Frame-rate independent.
 */
export function computeFilledUnits(elapsedMs: number): number {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) {
    return 0;
  }
  return Math.min(
    VESSEL_CAPACITY_UNITS,
    Math.floor(elapsedMs / PERFECT_FILL_MS_PER_UNIT),
  );
}

/**
 * Evaluates a completed fill attempt.
 * Zero-duration attempts (`elapsedMs < 10`) yield `filledUnits = 0` and are
 * scored truthfully with `E = targetUnits`.
 * Exact 100% requires `filledUnits === targetUnits` (`E === 0`).
 */
export function evaluatePerfectFill(
  targetUnits: number,
  elapsedMs: number,
): PerfectFillEvaluation {
  const safeElapsedMs = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
  const filledUnits = computeFilledUnits(safeElapsedMs);
  const autoCompletedFull = filledUnits >= VESSEL_CAPACITY_UNITS;
  const signedErrorUnits = filledUnits - targetUnits;
  const rawErrorUnits = Math.abs(signedErrorUnits);

  const scoreResult = calculateScore({
    rawError: rawErrorUnits,
    scale: VESSEL_CAPACITY_UNITS,
  });

  return Object.freeze({
    elapsedMs: safeElapsedMs,
    filledUnits,
    targetUnits,
    signedErrorUnits,
    rawErrorUnits,
    scaleUnits: VESSEL_CAPACITY_UNITS,
    score: scoreResult.score,
    isPerfect: rawErrorUnits === 0,
    autoCompletedFull,
  });
}
