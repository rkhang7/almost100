import type { GameResultSeed } from '../../core/results/index.ts';
import {
  FIND_CENTER_MAX_RADIUS,
  FIND_CENTER_MIN_RADIUS,
  getValidCenterBounds,
  isValidCircleChallengeGeometry,
  normalizeZero,
} from './geometry.ts';

export interface FindCenterChallenge {
  readonly seed: GameResultSeed;
  readonly centerX: number;
  readonly centerY: number;
  readonly radius: number;
}

export type SeedProvider = () => GameResultSeed;

/**
 * Normalizes and validates a challenge seed (`string` non-empty trimmed or finite `number`).
 */
export function normalizeChallengeSeed(seed: GameResultSeed): GameResultSeed {
  if (typeof seed === 'string') {
    if (seed.length === 0 || seed.trim() !== seed) {
      throw new RangeError('seed string must be non-empty and trimmed');
    }
    return seed;
  }
  if (typeof seed === 'number') {
    if (!Number.isFinite(seed)) {
      throw new RangeError('seed number must be finite');
    }
    return normalizeZero(seed);
  }
  throw new TypeError('seed must be a non-empty string or finite number');
}

/**
 * Deterministic 32-bit FNV-1a hash with avalanche mixing so even sequential
 * numeric or string seeds produce uncorrelated PRNG streams.
 */
export function hashSeedToUint32(seed: GameResultSeed): number {
  const normalized = normalizeChallengeSeed(seed);
  const canonical =
    typeof normalized === 'number' ? `num:${normalized}` : `str:${normalized}`;

  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i += 1) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }

  // Murmur3-style 32-bit finalizer
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35);
  hash ^= hash >>> 16;
  return hash >>> 0;
}

/**
 * Deterministic Mulberry32 PRNG returning values in [0, 1).
 */
export function createMulberry32(initialState: number): () => number {
  let state = initialState >>> 0;
  return (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function nextIntInclusive(prng: () => number, min: number, max: number): number {
  const span = max - min + 1;
  return min + Math.floor(prng() * span);
}

/**
 * Pure, deterministic seeded challenge generator for Find the Center.
 * Produces identical integer circle geometry for a given seed without `Math.random`.
 */
export function generateFindCenterChallenge(
  seed: GameResultSeed,
): FindCenterChallenge {
  const normalizedSeed = normalizeChallengeSeed(seed);
  const prng = createMulberry32(hashSeedToUint32(normalizedSeed));

  const radius = nextIntInclusive(
    prng,
    FIND_CENTER_MIN_RADIUS,
    FIND_CENTER_MAX_RADIUS,
  );
  const bounds = getValidCenterBounds(radius);
  const centerX = nextIntInclusive(prng, bounds.min, bounds.max);
  const centerY = nextIntInclusive(prng, bounds.min, bounds.max);

  if (!isValidCircleChallengeGeometry(centerX, centerY, radius)) {
    throw new Error('Generated circle geometry failed invariant verification');
  }

  return Object.freeze({
    seed: normalizedSeed,
    centerX,
    centerY,
    radius,
  });
}

/**
 * Creates a runtime seed provider without relying on `Math.random` inside pure rules.
 * Uses `crypto.getRandomValues` when available, with a monotonic counter + time fallback.
 */
export function createDefaultSeedProvider(): SeedProvider {
  let counter = 0;
  return (): string => {
    counter += 1;
    const cryptoObj =
      typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
    if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
      const buf = new Uint32Array(2);
      cryptoObj.getRandomValues(buf);
      return `fc-${buf[0].toString(36)}-${buf[1].toString(36)}`;
    }
    const now =
      typeof globalThis !== 'undefined' &&
      globalThis.performance &&
      typeof globalThis.performance.now === 'function'
        ? Math.floor(globalThis.performance.now() * 1000)
        : Date.now();
    return `fc-${now.toString(36)}-${counter.toString(36)}`;
  };
}

export function isSameChallengeGeometry(
  a: FindCenterChallenge | null | undefined,
  b: FindCenterChallenge | null | undefined,
): boolean {
  if (!a || !b) {
    return false;
  }
  return (
    a.centerX === b.centerX &&
    a.centerY === b.centerY &&
    a.radius === b.radius
  );
}

/**
 * Selects the next challenge using an explicit seed (strictly deterministic) or
 * an injected `seedProvider` while avoiding repeated adjacent challenges.
 */
export function selectNextFindCenterChallenge(options: {
  readonly seed?: GameResultSeed;
  readonly seedProvider?: SeedProvider;
  readonly previousChallenge?: FindCenterChallenge | null;
} = {}): FindCenterChallenge {
  if (options.seed !== undefined) {
    return generateFindCenterChallenge(options.seed);
  }

  const provider = options.seedProvider ?? createDefaultSeedProvider();
  const baseSeed = normalizeChallengeSeed(provider());
  let candidate = generateFindCenterChallenge(baseSeed);

  if (!isSameChallengeGeometry(candidate, options.previousChallenge)) {
    return candidate;
  }

  for (let attempt = 1; attempt <= 8; attempt += 1) {
    const derivedSeed = `${String(baseSeed)}-${attempt}`;
    candidate = generateFindCenterChallenge(derivedSeed);
    if (!isSameChallengeGeometry(candidate, options.previousChallenge)) {
      return candidate;
    }
  }

  return candidate;
}
