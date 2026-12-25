export type VesselProfileId =
  | 'cylinder'
  | 'wide-mouth'
  | 'narrow-neck'
  | 'hourglass';

export interface VesselProfile {
  readonly id: VesselProfileId;
  readonly label: string;
  /** Returns strictly positive half-width in normalized units [0..1] for height h in [0..1]. */
  readonly halfWidthAt: (h: number) => number;
  /** Cumulative normalized area table of length `tableSteps + 1`, mapping index -> [0..1]. */
  readonly cumulativeAreaTable: readonly number[];
  readonly tableSteps: number;
}

export const VESSEL_CAPACITY_UNITS = 1000;
const DEFAULT_TABLE_STEPS = 1000;

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function buildVesselProfile(
  id: VesselProfileId,
  label: string,
  halfWidthFn: (h: number) => number,
  tableSteps = DEFAULT_TABLE_STEPS,
): VesselProfile {
  const rawCumulative: number[] = new Array(tableSteps + 1);
  rawCumulative[0] = 0;

  let prevW = Math.max(0.05, halfWidthFn(0));
  for (let i = 1; i <= tableSteps; i += 1) {
    const h = i / tableSteps;
    const currW = Math.max(0.05, halfWidthFn(h));
    // Trapezoidal rule for cross-sectional area (width * dh)
    const sliceArea = 0.5 * (prevW + currW) / tableSteps;
    rawCumulative[i] = rawCumulative[i - 1] + sliceArea;
    prevW = currW;
  }

  const totalArea = rawCumulative[tableSteps] > 0 ? rawCumulative[tableSteps] : 1;
  const cumulativeAreaTable = rawCumulative.map((a) => a / totalArea);
  cumulativeAreaTable[0] = 0;
  cumulativeAreaTable[tableSteps] = 1;

  return Object.freeze({
    id,
    label,
    halfWidthAt: (h: number) => Math.max(0.05, halfWidthFn(clamp01(h))),
    cumulativeAreaTable: Object.freeze(cumulativeAreaTable),
    tableSteps,
  });
}

export const VESSEL_PROFILES: readonly VesselProfile[] = Object.freeze([
  buildVesselProfile(
    'cylinder',
    'Bình trụ thẳng',
    () => 0.72,
  ),
  buildVesselProfile(
    'wide-mouth',
    'Bình miệng rộng',
    (h) => 0.42 + 0.52 * h,
  ),
  buildVesselProfile(
    'narrow-neck',
    'Bình cổ hẹp',
    (h) => 0.9 - 0.56 * h,
  ),
  buildVesselProfile(
    'hourglass',
    'Bình đồng hồ cát',
    (h) => 0.34 + 0.58 * Math.pow((h - 0.5) * 2, 2),
  ),
]);

export function getVesselProfileById(id: VesselProfileId): VesselProfile {
  return VESSEL_PROFILES.find((p) => p.id === id) ?? VESSEL_PROFILES[0];
}

/**
 * Inverts the cumulative cross-sectional area table to convert a volume in
 * `[0, 1000]` units into a normalized liquid height in `[0, 1]`.
 * Guarantees strict monotonicity and exact endpoints (0 -> 0, 1000 -> 1).
 */
export function volumeToHeight(
  profile: VesselProfile,
  volumeUnits: number,
): number {
  const clamped = Math.max(0, Math.min(VESSEL_CAPACITY_UNITS, volumeUnits));
  if (clamped <= 0) return 0;
  if (clamped >= VESSEL_CAPACITY_UNITS) return 1;

  const targetFraction = clamped / VESSEL_CAPACITY_UNITS;
  const table = profile.cumulativeAreaTable;
  let lo = 0;
  let hi = profile.tableSteps;

  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (table[mid] < targetFraction) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const a0 = table[lo];
  const a1 = table[hi];
  const span = a1 - a0;
  const frac = span > 0 ? (targetFraction - a0) / span : 0;
  return clamp01((lo + frac) / profile.tableSteps);
}
