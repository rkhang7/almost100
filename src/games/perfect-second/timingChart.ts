import { formatMilliseconds } from '../../core/scoring/index.ts';

export interface TimingChartTick {
  readonly valueMs: number;
  readonly position: number;
  readonly label: string;
}

export interface TimingChartModel {
  readonly deltaMs: number;
  readonly rangeMs: number;
  readonly normalizedPosition: number;
  readonly direction: 'early' | 'exact' | 'late';
  readonly isExact: boolean;
  readonly isTinyError: boolean;
  readonly isClamped: boolean;
  readonly ticks: readonly TimingChartTick[];
  readonly ariaLabel: string;
}

const SYMMETRICAL_RANGES_MS: readonly number[] = Object.freeze([
  10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000,
]);

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

/**
 * Selects a clean symmetrical half-range (in ms) so small and large timing
 * deviations remain readable without artificially exaggerating errors.
 */
export function selectTimingChartRangeMs(absDeltaMs: number): number {
  if (!Number.isFinite(absDeltaMs) || absDeltaMs <= 0) {
    return 100;
  }
  for (const candidate of SYMMETRICAL_RANGES_MS) {
    if (absDeltaMs <= candidate) {
      return candidate;
    }
  }
  // For very large errors (> 10s), round up to a clean multiple of 5000 ms
  return Math.ceil(absDeltaMs / 5000) * 5000;
}

function formatTickLabel(valueMs: number): string {
  const clean = normalizeZero(valueMs);
  if (clean === 0) {
    return '0';
  }
  const abs = Math.abs(clean);
  const sign = clean < 0 ? '−' : '+';
  if (abs >= 1000 && abs % 1000 === 0) {
    return `${sign}${abs / 1000} s`;
  }
  return `${sign}${Math.round(abs)} ms`;
}

/**
 * Builds a pure, immutable model for the G03 post-result timing deviation chart.
 * Target (10,000 s) is always at the center (`normalizedPosition === 0.5`).
 * Early results (< 0 ms) sit on the left (`< 0.5`).
 * Late results (> 0 ms) sit on the right (`> 0.5`).
 */
export function buildTimingChartModel(deltaMs: number): TimingChartModel {
  if (typeof deltaMs !== 'number' || !Number.isFinite(deltaMs)) {
    throw new RangeError('deltaMs must be a finite number');
  }

  const cleanDelta = normalizeZero(deltaMs);
  const absDelta = Math.abs(cleanDelta);
  const isExact = cleanDelta === 0;
  const direction: 'early' | 'exact' | 'late' = isExact
    ? 'exact'
    : cleanDelta < 0
      ? 'early'
      : 'late';

  const rangeMs = selectTimingChartRangeMs(absDelta);
  const rawPosition = 0.5 + cleanDelta / (2 * rangeMs);
  const clampedPosition = Math.min(1, Math.max(0, rawPosition));
  const isClamped = clampedPosition !== rawPosition;
  const isTinyError = !isExact && absDelta < 0.01;

  const halfRange = rangeMs / 2;
  const ticks: readonly TimingChartTick[] = Object.freeze([
    Object.freeze({
      valueMs: -rangeMs,
      position: 0,
      label: formatTickLabel(-rangeMs),
    }),
    Object.freeze({
      valueMs: -halfRange,
      position: 0.25,
      label: formatTickLabel(-halfRange),
    }),
    Object.freeze({
      valueMs: 0,
      position: 0.5,
      label: '0',
    }),
    Object.freeze({
      valueMs: halfRange,
      position: 0.75,
      label: formatTickLabel(halfRange),
    }),
    Object.freeze({
      valueMs: rangeMs,
      position: 1,
      label: formatTickLabel(rangeMs),
    }),
  ]);

  let ariaLabel: string;
  if (isExact) {
    ariaLabel = 'Biểu đồ độ lệch thời gian: dừng đúng tâm 10,000 giây, sai số 0 ms.';
  } else if (isTinyError) {
    const side = direction === 'early' ? 'sớm' : 'muộn';
    ariaLabel = `Biểu đồ độ lệch thời gian: dừng ${side} dưới 0,01 ms so với mốc 10,000 giây.`;
  } else {
    const side = direction === 'early' ? 'sớm' : 'muộn';
    ariaLabel = `Biểu đồ độ lệch thời gian: dừng ${side} ${formatMilliseconds(absDelta)} so với mốc 10,000 giây (thang từ ${formatTickLabel(-rangeMs)} đến ${formatTickLabel(rangeMs)}).`;
  }

  return Object.freeze({
    deltaMs: cleanDelta,
    rangeMs,
    normalizedPosition: clampedPosition,
    direction,
    isExact,
    isTinyError,
    isClamped,
    ticks,
    ariaLabel,
  });
}
