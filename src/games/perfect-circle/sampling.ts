import {
  PERFECT_CIRCLE_CENTER,
  computeSquaredRadius,
  computeStableSignedRadialDeviation,
  getCircleSector,
  normalizeAngleDeg,
  normalizeZero,
  type CircleSector,
  type StrokePoint,
} from './geometry.ts';

export interface AngularBinSample {
  readonly bin: number;
  readonly sampleIndex: number;
  readonly point: StrokePoint;
  readonly radius: number;
  readonly signedDeviation: number;
  readonly absDeviation: number;
  readonly angleDeg: number;
  readonly sector: CircleSector;
  readonly direction: 'inward' | 'outward' | 'exact';
}

export interface AngularBinResult {
  readonly bins: readonly AngularBinSample[];
  readonly occupiedBinCount: number;
  readonly rmsError: number;
  readonly worstDeviation: AngularBinSample | null;
  readonly allSamplesExactRadius: boolean;
}

/**
 * Removes consecutive duplicate points while preserving original order
 * and full floating-point precision.
 */
export function deduplicateConsecutivePoints(
  points: readonly StrokePoint[],
): StrokePoint[] {
  const result: StrokePoint[] = [];
  for (let i = 0; i < points.length; i += 1) {
    const pt = points[i];
    const x = normalizeZero(pt.x);
    const y = normalizeZero(pt.y);
    if (
      result.length > 0 &&
      result[result.length - 1].x === x &&
      result[result.length - 1].y === y
    ) {
      continue;
    }
    result.push({ x, y });
  }
  return result;
}

/**
 * Counts globally distinct measured points without rounding coordinates.
 */
export function countGloballyDistinctPoints(
  points: readonly StrokePoint[],
): number {
  const unique = new Set<string>();
  for (let i = 0; i < points.length; i += 1) {
    const p = points[i];
    unique.add(`${normalizeZero(p.x)},${normalizeZero(p.y)}`);
  }
  return unique.size;
}

/**
 * Maps a normalized polar angle in [0, 360) to its 1-degree bin index [0, 359].
 */
export function getAngularBinIndex(angleDeg: number): number {
  const normalized = ((angleDeg % 360) + 360) % 360;
  const idx = Math.floor(normalized);
  return idx >= 360 ? 0 : idx;
}

/**
 * Performs deterministic 360-bin (1° per bin) angular sampling according to the PRD.
 * - Keeps the measured point with the largest absolute radial deviation per occupied bin.
 * - On exact ties within a bin, retains the earliest measured point deterministically.
 * - Uses only occupied bins for RMS calculation (never invents missing samples).
 * - Checks exact squared-radius equality across ALL measured samples (never bins only).
 * - Never returns a fabricated worst deviation when all samples lie exactly on R^2.
 */
export function computeAngularBinsAndRms(
  points: readonly StrokePoint[],
  targetRadius: number,
  center: StrokePoint = PERFECT_CIRCLE_CENTER,
): AngularBinResult {
  if (points.length === 0) {
    return Object.freeze({
      bins: Object.freeze([]),
      occupiedBinCount: 0,
      rmsError: 0,
      worstDeviation: null,
      allSamplesExactRadius: false,
    });
  }

  const first = points[0];
  const targetRadiusSq = computeSquaredRadius(first, center);
  const binMap = new Map<number, AngularBinSample>();
  let allSamplesExactRadius = true;

  for (let i = 0; i < points.length; i += 1) {
    const point = points[i];
    const rSq = computeSquaredRadius(point, center);
    if (rSq !== targetRadiusSq) {
      allSamplesExactRadius = false;
    }

    const signedDeviation = computeStableSignedRadialDeviation(
      point,
      first,
      targetRadius,
      targetRadiusSq,
      center,
    );
    const absDeviation = Math.abs(signedDeviation);
    const dx = point.x - center.x;
    const dy = point.y - center.y;
    const angleDeg = normalizeAngleDeg(Math.atan2(dy, dx));
    const bin = getAngularBinIndex(angleDeg);
    const existing = binMap.get(bin);

    // Deterministic tie-breaking: strictly greater replaces; equal keeps earliest sampleIndex
    if (!existing || absDeviation > existing.absDeviation) {
      const radius = Math.hypot(dx, dy);
      const direction: 'inward' | 'outward' | 'exact' =
        signedDeviation === 0
          ? 'exact'
          : signedDeviation > 0
            ? 'outward'
            : 'inward';

      binMap.set(bin, {
        bin,
        sampleIndex: i,
        point: { x: point.x, y: point.y },
        radius,
        signedDeviation,
        absDeviation,
        angleDeg,
        sector: getCircleSector(point, center),
        direction,
      });
    }
  }

  const sortedBins = Array.from(binMap.values())
    .sort((a, b) => a.bin - b.bin)
    .map((entry) => Object.freeze(entry));

  const occupiedBinCount = sortedBins.length;
  let sumSq = 0;
  let worst: AngularBinSample | null = null;

  for (let i = 0; i < sortedBins.length; i += 1) {
    const entry = sortedBins[i];
    sumSq += entry.signedDeviation * entry.signedDeviation;
    if (
      !allSamplesExactRadius &&
      entry.absDeviation > 0 &&
      (worst === null ||
        entry.absDeviation > worst.absDeviation ||
        (entry.absDeviation === worst.absDeviation &&
          entry.sampleIndex < worst.sampleIndex))
    ) {
      worst = entry;
    }
  }

  const rmsError =
    allSamplesExactRadius || occupiedBinCount === 0
      ? 0
      : Math.sqrt(sumSq / occupiedBinCount);

  return Object.freeze({
    bins: Object.freeze(sortedBins),
    occupiedBinCount,
    rmsError,
    worstDeviation: allSamplesExactRadius ? null : worst,
    allSamplesExactRadius,
  });
}
