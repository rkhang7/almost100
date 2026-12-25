import {
  INVISIBLE_BALL_LOGICAL_HEIGHT,
  INVISIBLE_BALL_LOGICAL_WIDTH,
} from './definition.ts';

export interface InvisibleBallChallenge {
  readonly seed: number;
  readonly boardWidth: number;
  readonly boardHeight: number;
  readonly trackY: number;
  readonly ballRadius: number;
  /** Starting X coordinate of the ball center at t = 0. */
  readonly xStart: number;
  /** X coordinate where the ball enters the opaque occlusion region. */
  readonly xOcclusionStart: number;
  /** X coordinate of the right edge of the opaque occlusion region. */
  readonly xOcclusionEnd: number;
  /** X coordinate of the target line inside/at the end of the occlusion region. */
  readonly xTarget: number;
  /** Constant horizontal velocity in logical units per second. */
  readonly velocityPxPerSec: number;
  /** Visible travel duration before entering the occlusion region (ms). */
  readonly visibleDurationMs: number;
  /** Exact integer target hidden travel duration from occlusion entry to target (ms, 800..2500). */
  readonly targetHiddenMs: number;
  /** Finite timeout after targetHiddenMs before auto-cancelling the round (ms). */
  readonly timeoutAfterTargetMs: number;
}

export const INVISIBLE_BALL_MIN_TARGET_MS = 800;
export const INVISIBLE_BALL_MAX_TARGET_MS = 2500;
export const INVISIBLE_BALL_MIN_VISIBLE_MS = 1000;
export const INVISIBLE_BALL_MAX_VISIBLE_MS = 1800;
export const INVISIBLE_BALL_BALL_RADIUS = 16;

function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

/**
 * Generates a deterministic Invisible Ball challenge from a numeric seed.
 * Guarantees:
 * - `targetHiddenMs` is an integer in `[800, 2500]` ms.
 * - `xTarget - xOcclusionStart === velocityPxPerSec * (targetHiddenMs / 1000)`.
 * - Sufficient visible motion (`visibleDurationMs` in `[1000, 1800]` ms) to judge speed.
 */
export function generateInvisibleBallChallenge(seed: number): InvisibleBallChallenge {
  const safeSeed = Number.isFinite(seed) ? Math.trunc(seed) >>> 0 : 1;
  const rng = createMulberry32(safeSeed);

  const boardWidth = INVISIBLE_BALL_LOGICAL_WIDTH;
  const boardHeight = INVISIBLE_BALL_LOGICAL_HEIGHT;
  const trackY = Math.round(boardHeight * 0.52);
  const ballRadius = INVISIBLE_BALL_BALL_RADIUS;

  const targetHiddenMs = randomInt(
    rng,
    INVISIBLE_BALL_MIN_TARGET_MS,
    INVISIBLE_BALL_MAX_TARGET_MS,
  );
  const visibleDurationMs = randomInt(
    rng,
    INVISIBLE_BALL_MIN_VISIBLE_MS,
    INVISIBLE_BALL_MAX_VISIBLE_MS,
  );

  // Keep ball starting point and target comfortably inside the board.
  const xStart = randomInt(rng, 48, 84);
  const totalDurationSec = (visibleDurationMs + targetHiddenMs) / 1000;
  const maxTravel = 670 - xStart;
  const minTravel = 420;
  const desiredTravel = randomInt(rng, minTravel, Math.max(minTravel, Math.floor(maxTravel)));
  const velocityPxPerSec = desiredTravel / totalDurationSec;

  const xOcclusionStart = xStart + velocityPxPerSec * (visibleDurationMs / 1000);
  const xTarget = xOcclusionStart + velocityPxPerSec * (targetHiddenMs / 1000);
  const tailPadding = randomInt(rng, 32, 68);
  const xOcclusionEnd = Math.min(boardWidth - 28, xTarget + tailPadding);

  // Finite timeout: 2x target duration past the target (at least 2500 ms).
  const timeoutAfterTargetMs = Math.max(2500, targetHiddenMs * 2);

  return Object.freeze({
    seed: safeSeed,
    boardWidth,
    boardHeight,
    trackY,
    ballRadius,
    xStart,
    xOcclusionStart,
    xOcclusionEnd,
    xTarget,
    velocityPxPerSec,
    visibleDurationMs,
    targetHiddenMs,
    timeoutAfterTargetMs,
  });
}
