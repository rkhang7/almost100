import { calculateScore } from '../../core/scoring/index.ts';
import type { InvisibleBallChallenge } from './challenge.ts';

export type InvisibleBallPhase =
  | 'READY'
  | 'VISIBLE_MOTION'
  | 'OCCLUDED_MOTION'
  | 'COMPLETED'
  | 'CANCELLED';

export interface InvisibleBallEvaluation {
  readonly occlusionTimestampMs: number;
  readonly inputTimestampMs: number;
  readonly actualHiddenMs: number;
  readonly targetHiddenMs: number;
  /** Signed timing error: negative = early, positive = late. */
  readonly signedErrorMs: number;
  /** Absolute timing error E = |actualHiddenMs - targetHiddenMs|. */
  readonly rawErrorMs: number;
  /** Scale S = targetHiddenMs. */
  readonly scaleMs: number;
  readonly score: number;
  readonly isPerfect: boolean;
  /** Analytical ball center X coordinate at exact input time. */
  readonly actualBallX: number;
  /** Analytical total elapsed time from start (ms). */
  readonly elapsedFromStartMs: number;
  /** Whether the ball position lies outside the logical board bounds. */
  readonly isOffBoard: boolean;
}

/**
 * Computes the deterministic occlusion entry timestamp from round start.
 */
export function getOcclusionTimestampMs(
  startTimestampMs: number,
  challenge: InvisibleBallChallenge,
): number {
  return startTimestampMs + challenge.visibleDurationMs;
}

/**
 * Analytically computes ball center X at `elapsedFromStartMs` without
 * accumulating per-frame pixel increments.
 */
export function computeBallX(
  challenge: InvisibleBallChallenge,
  elapsedFromStartMs: number,
): number {
  return challenge.xStart + challenge.velocityPxPerSec * (elapsedFromStartMs / 1000);
}

/**
 * Determines whether the ball is currently in visible or occluded motion.
 */
export function getMotionPhase(
  challenge: InvisibleBallChallenge,
  elapsedFromStartMs: number,
): 'VISIBLE_MOTION' | 'OCCLUDED_MOTION' {
  return elapsedFromStartMs < challenge.visibleDurationMs
    ? 'VISIBLE_MOTION'
    : 'OCCLUDED_MOTION';
}

/**
 * Evaluates a player's stop input captured after occlusion entry.
 * Uses exact floating-point monotonic timestamps with NO rounding and NO epsilon.
 * Exact 100% requires `actualHiddenMs === targetHiddenMs` (`E === 0`).
 */
export function evaluateInvisibleBallInput(
  challenge: InvisibleBallChallenge,
  startTimestampMs: number,
  inputTimestampMs: number,
): InvisibleBallEvaluation {
  const occlusionTimestampMs = getOcclusionTimestampMs(startTimestampMs, challenge);
  const actualHiddenMs = inputTimestampMs - occlusionTimestampMs;
  const elapsedFromStartMs = inputTimestampMs - startTimestampMs;
  const signedErrorMs = actualHiddenMs - challenge.targetHiddenMs;
  const rawErrorMs = Math.abs(signedErrorMs);
  const scaleMs = challenge.targetHiddenMs;

  const scoreResult = calculateScore({
    rawError: rawErrorMs,
    scale: scaleMs,
  });

  const actualBallX = computeBallX(challenge, elapsedFromStartMs);
  const isOffBoard =
    actualBallX < 0 || actualBallX > challenge.boardWidth;

  return Object.freeze({
    occlusionTimestampMs,
    inputTimestampMs,
    actualHiddenMs,
    targetHiddenMs: challenge.targetHiddenMs,
    signedErrorMs,
    rawErrorMs,
    scaleMs,
    score: scoreResult.score,
    isPerfect: rawErrorMs === 0,
    actualBallX,
    elapsedFromStartMs,
    isOffBoard,
  });
}
