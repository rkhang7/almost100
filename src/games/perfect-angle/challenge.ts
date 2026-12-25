import type { GameResultSeed } from '../../core/results/index.ts';

export interface PerfectAngleChallenge {
  readonly seed: string;
  readonly targetDegrees: number; // integer in [15, 165]
  readonly referenceAngleDeg: number; // integer in [0, 359]
  readonly direction: 1 | -1; // CCW (+1) or CW (-1) for ideal ray display
  readonly vertexX: number;
  readonly vertexY: number;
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
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalizeSeedString(seed?: GameResultSeed): string {
  if (seed !== undefined && seed !== null) {
    const s = String(seed).trim();
    if (s.length > 0) return s;
  }
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function generatePerfectAngleChallenge(
  seedInput?: GameResultSeed,
): PerfectAngleChallenge {
  const seed = normalizeSeedString(seedInput);
  const rng = createMulberry32(hashSeed(seed));

  const targetDegrees = 15 + Math.floor(rng() * 151); // 15..165 inclusive
  const referenceAngleDeg = Math.floor(rng() * 360); // 0..359
  const direction: 1 | -1 = rng() < 0.5 ? 1 : -1;

  return Object.freeze({
    seed,
    targetDegrees,
    referenceAngleDeg,
    direction,
    vertexX: 500,
    vertexY: 500,
  });
}
