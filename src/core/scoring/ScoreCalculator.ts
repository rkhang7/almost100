import type { ScoreInput, ScoreResult } from './scoring.types.ts';

/**
 * Computes a normalized Almost100 score in [0, 100] from a raw error and scale.
 *
 * Error contract:
 * - Throws TypeError if `input` is not a non-null, non-array object, or if
 *   `input.rawError` or `input.scale` is not a primitive `number` (missing fields,
 *   `undefined`, `null`, strings, etc. are rejected without coercion).
 * - Throws RangeError if `rawError` is non-finite or `< 0`, if `scale` is
 *   non-finite or `<= 0`, or if `rawError / scale` overflows to `Infinity`.
 */
export function calculateScore(input: ScoreInput): ScoreResult {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('ScoreInput must be a non-null object');
  }

  if (typeof input.rawError !== 'number' || typeof input.scale !== 'number') {
    throw new TypeError('ScoreInput.rawError and ScoreInput.scale must be numbers');
  }

  if (!Number.isFinite(input.rawError) || input.rawError < 0) {
    throw new RangeError('ScoreInput.rawError must be a finite number >= 0');
  }

  if (!Number.isFinite(input.scale) || input.scale <= 0) {
    throw new RangeError('ScoreInput.scale must be a finite number > 0');
  }

  // Normalize -0 to +0 without rounding or epsilon tolerance.
  const rawError = input.rawError === 0 ? 0 : input.rawError;
  const scale = input.scale;

  const normalizedError = rawError / scale;
  if (!Number.isFinite(normalizedError)) {
    throw new RangeError('Calculation overflow: normalizedError is not finite');
  }

  const isPerfect = rawError === 0;
  const score = isPerfect
    ? 100
    : Math.min(99.99, Math.max(0, 100 * (1 - normalizedError)));

  return {
    rawError,
    scale,
    normalizedError,
    score,
    isPerfect,
  };
}
