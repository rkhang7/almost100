export const SAME_SIZE_MIN_RADIUS = 80;
export const SAME_SIZE_MAX_RADIUS = 400;
export const SAME_SIZE_MEMORIZE_DURATION_MS = 2000;

export interface SameSizeChallenge {
  readonly seed: string;
  /** Integer logical target radius in [80, 400]. */
  readonly targetRadius: number;
  /** Integer logical initial selected radius in [80, 400], guaranteed !== targetRadius. */
  readonly initialRadius: number;
}

function hashSeed(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalizeSeed(seed?: string | number): string {
  if (seed !== undefined && seed !== null) {
    const s = String(seed).trim();
    if (s.length > 0) return s;
  }
  return String(Math.floor(10000 + Math.random() * 90000));
}

function randomRadius(rng: () => number): number {
  const span = SAME_SIZE_MAX_RADIUS - SAME_SIZE_MIN_RADIUS + 1;
  return SAME_SIZE_MIN_RADIUS + Math.floor(rng() * span);
}

/**
 * Generates a deterministic Same Size challenge with integer logical radii
 * in `[80, 400]`. Guarantees `initialRadius !== targetRadius`.
 */
export function generateSameSizeChallenge(
  seedInput?: string | number,
): SameSizeChallenge {
  const seed = normalizeSeed(seedInput);
  const rng = createMulberry32(hashSeed(seed));

  const targetRadius = randomRadius(rng);
  let initialRadius = randomRadius(rng);
  if (Math.abs(initialRadius - targetRadius) < 12) {
    initialRadius =
      targetRadius > 240
        ? Math.max(SAME_SIZE_MIN_RADIUS, targetRadius - 80)
        : Math.min(SAME_SIZE_MAX_RADIUS, targetRadius + 80);
  }
  if (initialRadius === targetRadius) {
    initialRadius =
      targetRadius < SAME_SIZE_MAX_RADIUS ? targetRadius + 1 : targetRadius - 1;
  }

  return Object.freeze({
    seed,
    targetRadius,
    initialRadius,
  });
}
