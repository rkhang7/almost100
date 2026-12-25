import {
  VESSEL_PROFILES,
  type VesselProfileId,
} from './vessels.ts';

export interface PerfectFillChallenge {
  readonly seed: number;
  readonly vesselId: VesselProfileId;
  /** Integer target volume in [200, 800] out of 1000 canonical units. */
  readonly targetUnits: number;
}

export const PERFECT_FILL_MIN_TARGET_UNITS = 200;
export const PERFECT_FILL_MAX_TARGET_UNITS = 800;

function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generatePerfectFillChallenge(seed: number): PerfectFillChallenge {
  const safeSeed = Number.isFinite(seed) ? Math.trunc(seed) >>> 0 : 1;
  const rng = createMulberry32(safeSeed);

  const vesselIndex = Math.floor(rng() * VESSEL_PROFILES.length) % VESSEL_PROFILES.length;
  const vesselId = VESSEL_PROFILES[vesselIndex].id;

  const span = PERFECT_FILL_MAX_TARGET_UNITS - PERFECT_FILL_MIN_TARGET_UNITS + 1;
  const targetUnits = PERFECT_FILL_MIN_TARGET_UNITS + Math.floor(rng() * span);

  return Object.freeze({
    seed: safeSeed,
    vesselId,
    targetUnits,
  });
}

export function formatVolumePercent(units: number): string {
  const pct = units / 10;
  if (Number.isInteger(pct)) {
    return `${pct}%`;
  }
  return `${pct.toFixed(1).replace('.', ',')}%`;
}
