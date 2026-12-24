import {
  compareGameResults,
  type ComparisonMessage,
  type PreviousAttemptComparison,
} from '../../core/results/index.ts';
import { formatMilliseconds } from '../../core/scoring/index.ts';
import {
  detectPerfectSecondTrend,
  type PerfectSecondAttemptRecord,
  type PerfectSecondTrendKind,
} from './rules.ts';

/**
 * Computes a truthful, encouraging Vietnamese feedback message for Perfect Second
 * solely from the measured `rawError` (ms) and signed `deltaMs` (ms).
 */
export function getPerfectSecondFeedback(rawError: number, deltaMs: number): string {
  if (typeof rawError !== 'number' || !Number.isFinite(rawError) || rawError < 0) {
    throw new RangeError('rawError must be a finite number >= 0');
  }
  if (typeof deltaMs !== 'number' || !Number.isFinite(deltaMs)) {
    throw new RangeError('deltaMs must be a finite number');
  }

  if (rawError === 0) {
    return 'Hoàn hảo tuyệt đối!';
  }
  if (rawError < 1) {
    return 'Chỉ thiếu chưa đầy 1 mili giây!';
  }
  if (rawError < 10) {
    return 'Gần đến mức khó tin!';
  }
  if (rawError < 50) {
    return 'Suýt nữa thì hoàn hảo!';
  }
  if (rawError < 100) {
    return 'Bạn gần chạm 100% rồi đấy!';
  }
  if (rawError < 300) {
    return 'Cảm nhận thời gian khá tốt!';
  }
  if (rawError < 1000) {
    return 'Thử điều chỉnh một chút nữa!';
  }
  if (deltaMs < 0) {
    return 'Bạn dừng hơi sớm. Thử đếm chậm lại một chút nhé!';
  }
  return 'Bạn dừng hơi muộn. Thử dừng sớm hơn một nhịp nhé!';
}

/**
 * Formats a truthful Vietnamese previous-attempt comparison message for G03
 * using absolute timing deviation (|elapsedMs - targetMs|).
 * Switching from early to late (or vice versa) is evaluated purely by accuracy.
 */
export function formatPerfectSecondComparison(
  comparison: PreviousAttemptComparison | null | undefined,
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

  const deltaMs = comparison.rawErrorDelta;
  if (deltaMs === null || !Number.isFinite(deltaMs)) {
    return null;
  }

  if (comparison.state === 'IMPROVED' && deltaMs > 0) {
    const text =
      deltaMs < 0.01
        ? 'Chính xác hơn dưới 0,01 ms.'
        : `Bạn chính xác hơn lượt trước ${formatMilliseconds(deltaMs)}.`;
    return Object.freeze({
      state: 'IMPROVED',
      symbol: '▲',
      text,
      comparison,
    });
  }

  if (comparison.state === 'REGRESSED' && deltaMs < 0) {
    const absMs = Math.abs(deltaMs);
    const text =
      absMs < 0.01
        ? 'Chệch hơn lượt trước dưới 0,01 ms.'
        : `Chệch hơn lượt trước ${formatMilliseconds(absMs)}.`;
    return Object.freeze({
      state: 'REGRESSED',
      symbol: '▼',
      text,
      comparison,
    });
  }

  return null;
}

export type PerfectSecondExtendedTrendKind =
  | PerfectSecondTrendKind
  | 'improving-streak';

export interface PerfectSecondExtendedTrend {
  readonly kind: PerfectSecondExtendedTrendKind;
  readonly message: string;
}

/**
 * Returns at most one recent-attempt trend for G03:
 * - `all-early` / `all-late` from 3 valid recent attempts (existing rule)
 * - `improving-streak` from 4 valid recent attempts (3 strict improvements)
 */
export function detectPerfectSecondExtendedTrend(
  attempts: readonly PerfectSecondAttemptRecord[],
): PerfectSecondExtendedTrend | null {
  const directional = detectPerfectSecondTrend(attempts);
  if (directional !== null) {
    return directional;
  }

  if (!Array.isArray(attempts) || attempts.length < 4) {
    return null;
  }

  const [a0, a1, a2, a3] = attempts;
  const isStrictStreak =
    compareGameResults(a0.result, a1.result) === 'better' &&
    compareGameResults(a1.result, a2.result) === 'better' &&
    compareGameResults(a2.result, a3.result) === 'better';

  if (isStrictStreak) {
    return Object.freeze({
      kind: 'improving-streak',
      message: 'Bạn đang dừng sát 10 giây hơn liên tiếp qua 3 lượt!',
    });
  }

  return null;
}
