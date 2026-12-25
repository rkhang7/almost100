import type { GameResultSeed } from '../../core/results/index.ts';
import { isStrictlyConvexPolygon, type Point2D } from './geometry.ts';

export type SplitShapeFamily =
  | 'rectangle'
  | 'triangle'
  | 'trapezoid'
  | 'pentagon'
  | 'irregular';

export interface SplitInHalfChallenge {
  readonly seed: string;
  readonly family: SplitShapeFamily;
  readonly vertices: readonly Point2D[];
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

function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

const FAMILIES: readonly SplitShapeFamily[] = [
  'rectangle',
  'triangle',
  'trapezoid',
  'pentagon',
  'irregular',
];

function normalizeSeedString(seed?: GameResultSeed): string {
  if (seed !== undefined && seed !== null) {
    const s = String(seed).trim();
    if (s.length > 0) {
      return s;
    }
  }
  const randomId = Math.floor(1000 + Math.random() * 9000);
  return String(randomId);
}

/**
 * Generates a deterministic strictly convex polygon with integer-grid vertices
 * safely contained inside [140, 860] x [140, 860].
 */
export function generateSplitInHalfChallenge(
  seedInput?: GameResultSeed,
): SplitInHalfChallenge {
  const seed = normalizeSeedString(seedInput);
  const rng = createMulberry32(hashSeed(seed));
  const family = FAMILIES[randInt(rng, 0, FAMILIES.length - 1)];

  const cx = randInt(rng, 450, 550);
  const cy = randInt(rng, 450, 550);

  let vertices: Point2D[];

  switch (family) {
    case 'rectangle': {
      const hw = randInt(rng, 180, 260);
      const hh = randInt(rng, 160, 240);
      vertices = [
        { x: cx - hw, y: cy - hh },
        { x: cx + hw, y: cy - hh },
        { x: cx + hw, y: cy + hh },
        { x: cx - hw, y: cy + hh },
      ];
      break;
    }
    case 'triangle': {
      const topX = cx + randInt(rng, -90, 90);
      const topY = cy - randInt(rng, 200, 260);
      const leftX = cx - randInt(rng, 200, 270);
      const leftY = cy + randInt(rng, 160, 230);
      const rightX = cx + randInt(rng, 200, 270);
      const rightY = cy + randInt(rng, 160, 230);
      vertices = [
        { x: topX, y: topY },
        { x: rightX, y: rightY },
        { x: leftX, y: leftY },
      ];
      break;
    }
    case 'trapezoid': {
      const topHalf = randInt(rng, 110, 170);
      const botHalf = randInt(rng, 210, 280);
      const halfH = randInt(rng, 160, 230);
      const topShift = randInt(rng, -40, 40);
      vertices = [
        { x: cx - topHalf + topShift, y: cy - halfH },
        { x: cx + topHalf + topShift, y: cy - halfH },
        { x: cx + botHalf, y: cy + halfH },
        { x: cx - botHalf, y: cy + halfH },
      ];
      break;
    }
    case 'pentagon': {
      const r = randInt(rng, 210, 270);
      const baseAngle = rng() * Math.PI * 2;
      vertices = [];
      for (let i = 0; i < 5; i += 1) {
        const angle = baseAngle + (i * Math.PI * 2) / 5;
        const ri = r + randInt(rng, -35, 35);
        vertices.push({
          x: Math.round(cx + Math.cos(angle) * ri),
          y: Math.round(cy + Math.sin(angle) * ri),
        });
      }
      break;
    }
    case 'irregular': {
      const count = randInt(rng, 6, 7);
      const rx = randInt(rng, 220, 270);
      const ry = randInt(rng, 190, 250);
      const baseAngle = rng() * Math.PI * 2;
      vertices = [];
      for (let i = 0; i < count; i += 1) {
        const angle = baseAngle + (i * Math.PI * 2) / count;
        vertices.push({
          x: Math.round(cx + Math.cos(angle) * rx),
          y: Math.round(cy + Math.sin(angle) * ry),
        });
      }
      break;
    }
  }

  // Safety fallback to a guaranteed valid rectangle if randomized jitter ever violates convexity
  if (!isStrictlyConvexPolygon(vertices)) {
    vertices = [
      { x: 250, y: 280 },
      { x: 750, y: 280 },
      { x: 750, y: 720 },
      { x: 250, y: 720 },
    ];
  }

  return Object.freeze({
    seed,
    family,
    vertices: Object.freeze(vertices.map((v) => Object.freeze({ x: v.x, y: v.y }))),
  });
}
