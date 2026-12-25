export interface RgbColor {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

export interface ColorMatchChallenge {
  readonly seed: string;
  readonly target: RgbColor;
  readonly initial: RgbColor;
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

function randomChannel(rng: () => number): number {
  return Math.floor(rng() * 256);
}

/**
 * Normalizes an optional seed into a deterministic non-empty string.
 */
function normalizeSeed(seed?: string | number): string {
  if (seed !== undefined && seed !== null) {
    const s = String(seed).trim();
    if (s.length > 0) return s;
  }
  return String(Math.floor(10000 + Math.random() * 90000));
}

export function areRgbEqual(a: RgbColor, b: RgbColor): boolean {
  return a.r === b.r && a.g === b.g && a.b === b.b;
}

/**
 * Generates a deterministic Color Match challenge.
 * Guarantees valid integer sRGB channels in [0, 255] and that the initial
 * selected color always differs from the target color.
 */
export function generateColorMatchChallenge(
  seedInput?: string | number,
): ColorMatchChallenge {
  const seed = normalizeSeed(seedInput);
  const rng = createMulberry32(hashSeed(seed));

  const target: RgbColor = Object.freeze({
    r: randomChannel(rng),
    g: randomChannel(rng),
    b: randomChannel(rng),
  });

  // Ensure starting selected color differs meaningfully from target
  let initial: RgbColor = Object.freeze({
    r: randomChannel(rng),
    g: randomChannel(rng),
    b: randomChannel(rng),
  });

  if (areRgbEqual(initial, target)) {
    initial = Object.freeze({
      r: (target.r + 128) % 256,
      g: (target.g + 96) % 256,
      b: (target.b + 64) % 256,
    });
  }

  return Object.freeze({
    seed,
    target,
    initial,
  });
}
