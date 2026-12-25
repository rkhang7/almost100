import type {
  ComparisonMessage,
  PreviousAttemptComparison,
} from '../core/results/index.ts';

function formatPositivePoints(value: number): string {
  const abs = Math.abs(value);
  if (abs === 0) {
    return '0,00';
  }
  if (abs < 0.01) {
    return '< 0,01';
  }
  return abs.toFixed(2).replace('.', ',');
}

/**
 * Formats a truthful Vietnamese previous-attempt comparison message for games
 * whose attempts may share either a fixed scale or seed-dependent scales.
 * Evaluates strictly using the exact `PreviousAttemptComparison` state derived
 * from normalized error (never from rounded score strings).
 */
export function formatGenericAttemptComparison(
  comparison: PreviousAttemptComparison | null | undefined,
  options?: {
    readonly sameScaleUnitLabel?: string;
    readonly formatRawDelta?: (absDelta: number) => string;
  },
): ComparisonMessage | null {
  if (
    !comparison ||
    comparison.state === 'NO_PREVIOUS' ||
    comparison.state === 'NOT_COMPARABLE' ||
    !comparison.current ||
    !comparison.previous
  ) {
    return null;
  }

  if (comparison.state === 'UNCHANGED') {
    return Object.freeze({
      state: 'UNCHANGED',
      symbol: '=',
      text: 'Độ chính xác bằng lượt trước.',
      comparison,
    });
  }

  const useRaw =
    comparison.sameScale &&
    comparison.rawErrorDelta !== null &&
    Number.isFinite(comparison.rawErrorDelta) &&
    (options?.formatRawDelta || options?.sameScaleUnitLabel);

  const deltaLabel = useRaw
    ? options?.formatRawDelta
      ? options.formatRawDelta(Math.abs(comparison.rawErrorDelta!))
      : `${Math.abs(comparison.rawErrorDelta!).toFixed(2).replace('.', ',')} ${options!.sameScaleUnitLabel}`
    : `${formatPositivePoints((comparison.normalizedErrorDelta ?? 0) * 100)} điểm %`;

  const isTinyNorm = !useRaw && Math.abs((comparison.normalizedErrorDelta ?? 0) * 100) < 0.01;

  if (comparison.state === 'IMPROVED') {
    return Object.freeze({
      state: 'IMPROVED',
      symbol: '▲',
      text: isTinyNorm
        ? 'Chính xác hơn lượt trước dưới 0,01 điểm %.'
        : `Chính xác hơn lượt trước ${deltaLabel}.`,
      comparison,
    });
  }

  if (comparison.state === 'REGRESSED') {
    return Object.freeze({
      state: 'REGRESSED',
      symbol: '▼',
      text: isTinyNorm
        ? 'Chệch hơn lượt trước dưới 0,01 điểm %.'
        : `Chệch hơn lượt trước ${deltaLabel}.`,
      comparison,
    });
  }

  return null;
}
