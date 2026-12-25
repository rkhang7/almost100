import type { GameResultSeed } from '../../core/results/index.ts';

export interface LinePoint {
  readonly x: number;
  readonly y: number;
}

export interface PerfectLineChallenge {
  readonly seed: string;
  readonly a: LinePoint;
  readonly b: LinePoint;
  readonly length: number;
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

/**
 * Generates varied valid target pairs A and B padded >= 130 logical units
 * from all board edges, with length between 420 and 660 logical units.
 */
export function generatePerfectLineChallenge(
  seedInput?: GameResultSeed,
): PerfectLineChallenge {
  const seed = normalizeSeedString(seedInput);
  const rng = createMulberry32(hashSeed(seed));

  const targetLen = 420 + Math.floor(rng() * 241); // 420..660
  const angle = rng() * Math.PI * 2;
  const cx = 440 + Math.floor(rng() * 121); // 440..560
  const cy = 440 + Math.floor(rng() * 121); // 440..560

  const half = targetLen / 2;
  const dx = Math.cos(angle) * half;
  const dy = Math.sin(angle) * half;

  const clamp = (v: number) => Math.max(130, Math.min(870, Math.round(v)));
  const a = Object.freeze({ x: clamp(cx - dx), y: clamp(cy - dy) });
  const b = Object.freeze({ x: clamp(cx + dx), y: clamp(cy + dy) });
  const length = Math.hypot(b.x - a.x, b.y - a.y);

  return Object.freeze({ seed, a, b, length });
}
