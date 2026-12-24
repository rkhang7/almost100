import {
  compareGameResults,
  type ComparisonMessage,
  type PreviousAttemptComparison,
} from '../../core/results/index.ts';
import { formatPercentagePoints } from '../../core/scoring/index.ts';
import {
  formatGridDistance,
  type FindCenterAttemptRecord,
} from './rules.ts';

const unitIntFmt = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 0,
});

/**
 * Computes a truthful, encouraging Vietnamese feedback message for Find the Center
 * using raw grid-unit error for tight accuracy and normalized error (rawError / radius)
 * for larger deviations across varying circle radii.
 */
export function getFindCenterFeedback(
  rawError: number,
  radius: number,
  dx?: number,
  dy?: number,
): string {
  if (
    typeof rawError !== 'number' ||
    !Number.isFinite(rawError) ||
    rawError < 0
  ) {
    throw new RangeError('rawError must be a finite number >= 0');
  }
  if (typeof radius !== 'number' || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError('radius must be a finite number > 0');
  }

  if (rawError === 0) {
    return 'Bạn đã tìm đúng tâm tuyệt đối!';
  }
  if (rawError === 1) {
    if (typeof dx === 'number' && typeof dy === 'number') {
      if (dx === 1 && dy === 0) return 'Chỉ lệch 1 đơn vị sang phải!';
      if (dx === -1 && dy === 0) return 'Chỉ lệch 1 đơn vị sang trái!';
      if (dx === 0 && dy === -1) return 'Chỉ lệch 1 đơn vị lên trên!';
      if (dx === 0 && dy === 1) return 'Chỉ lệch 1 đơn vị xuống dưới!';
    }
    return 'Chỉ lệch đúng 1 đơn vị!';
  }
  if (rawError <= 3) {
    return 'Suýt nữa thì hoàn hảo!';
  }
  if (rawError <= 10) {
    return 'Mắt bạn khá chuẩn đấy!';
  }

  const normalizedError = rawError / radius;
  if (normalizedError <= 0.1) {
    return 'Gần trúng tâm rồi!';
  }
  if (normalizedError <= 0.25) {
    return 'Thử căn lại một chút nhé!';
  }
  return 'Lần này hơi xa tâm rồi!';
}

/**
 * Builds a concise Vietnamese correction hint pointing from the player's
 * selected coordinate TOWARD the actual circle center.
 *
 * Sign convention:
 *   dx = selectedX - centerX  =>  dx > 0 means true center is to the LEFT.
 *   dy = selectedY - centerY  =>  dy > 0 means true center is ABOVE.
 *
 * Returns `null` when dx === 0 && dy === 0 (exact center).
 */
export function getFindCenterCorrectionHint(
  dx: number,
  dy: number,
): string | null {
  if (
    typeof dx !== 'number' ||
    typeof dy !== 'number' ||
    !Number.isFinite(dx) ||
    !Number.isFinite(dy)
  ) {
    return null;
  }
  if (dx === 0 && dy === 0) {
    return null;
  }
  const vertical = dy > 0 ? 'phía trên' : dy < 0 ? 'phía dưới' : null;
  const horizontal = dx > 0 ? 'bên trái' : dx < 0 ? 'bên phải' : null;

  if (vertical && horizontal) {
    return `Tâm thật nằm ${vertical} ${horizontal} điểm bạn chọn.`;
  }
  if (horizontal) {
    return `Tâm thật nằm ${horizontal} điểm bạn chọn.`;
  }
  return `Tâm thật nằm ${vertical} điểm bạn chọn.`;
}

/**
 * Builds an explicit correction instruction pointing FROM the player's selected
 * coordinate TOWARD the true target center (e.g. "Dịch sang trái 1 đơn vị và lên trên 3 đơn vị.").
 *
 * Sign convention:
 *   dx = selectedX - centerX => dx > 0 means move LEFT, dx < 0 means move RIGHT.
 *   dy = selectedY - centerY => dy > 0 means move UP, dy < 0 means move DOWN.
 *
 * Returns `null` for exact center (`dx === 0 && dy === 0`) or invalid numbers.
 */
export function getFindCenterMoveInstruction(
  dx: number,
  dy: number,
): string | null {
  if (
    typeof dx !== 'number' ||
    typeof dy !== 'number' ||
    !Number.isFinite(dx) ||
    !Number.isFinite(dy)
  ) {
    return null;
  }
  if (dx === 0 && dy === 0) {
    return null;
  }

  const parts: string[] = [];
  if (dx > 0) {
    parts.push(`sang trái ${unitIntFmt.format(Math.abs(dx))} đơn vị`);
  } else if (dx < 0) {
    parts.push(`sang phải ${unitIntFmt.format(Math.abs(dx))} đơn vị`);
  }

  if (dy > 0) {
    parts.push(`lên trên ${unitIntFmt.format(Math.abs(dy))} đơn vị`);
  } else if (dy < 0) {
    parts.push(`xuống dưới ${unitIntFmt.format(Math.abs(dy))} đơn vị`);
  }

  return `Dịch ${parts.join(' và ')}.`;
}

/**
 * Formats a truthful Vietnamese previous-attempt comparison message for G02.
 * - Across different radii: prefers percentage-point score change; never compares
 *   raw distances directly and never emits relative error reductions > 100%.
 * - Across identical radii: reports exact distance change when meaningful.
 * - When both scores are clamped to 0,00%: uses truthful non-numeric wording.
 */
export function formatFindCenterComparison(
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

  if (comparison.state === 'IMPROVED') {
    let text: string;
    if (comparison.bothClampedToZero) {
      text = 'Bạn đã gần tâm hơn so với lượt trước.';
    } else if (
      comparison.sameScale &&
      comparison.rawErrorDelta !== null &&
      comparison.rawErrorDelta > 0
    ) {
      text =
        comparison.rawErrorDelta < 0.01
          ? 'Bạn đã gần tâm hơn dưới 0,01 đơn vị.'
          : `Bạn đã gần tâm hơn ${formatGridDistance(comparison.rawErrorDelta)} đơn vị.`;
    } else if (
      comparison.scorePointsDelta !== null &&
      comparison.scorePointsDelta > 0
    ) {
      text =
        comparison.scorePointsDelta < 0.01
          ? 'Bạn tiến bộ dưới 0,01 điểm phần trăm.'
          : `Bạn tiến bộ ${formatPercentagePoints(comparison.scorePointsDelta)} điểm phần trăm.`;
    } else {
      text = 'Bạn đã gần tâm hơn so với lượt trước.';
    }
    return Object.freeze({
      state: 'IMPROVED',
      symbol: '▲',
      text,
      comparison,
    });
  }

  // REGRESSED
  let text: string;
  if (comparison.bothClampedToZero) {
    text = 'Bạn chọn xa tâm hơn so với lượt trước.';
  } else if (
    comparison.sameScale &&
    comparison.rawErrorDelta !== null &&
    comparison.rawErrorDelta < 0
  ) {
    const absDist = Math.abs(comparison.rawErrorDelta);
    text =
      absDist < 0.01
        ? 'Xa tâm hơn lượt trước dưới 0,01 đơn vị.'
        : `Xa tâm hơn lượt trước ${formatGridDistance(absDist)} đơn vị.`;
  } else if (
    comparison.scorePointsDelta !== null &&
    comparison.scorePointsDelta < 0
  ) {
    const absPts = Math.abs(comparison.scorePointsDelta);
    text =
      absPts < 0.01
        ? 'Giảm dưới 0,01 điểm phần trăm so với lượt trước.'
        : `Giảm ${formatPercentagePoints(absPts)} điểm phần trăm so với lượt trước.`;
  } else {
    text = 'Bạn chọn xa tâm hơn so với lượt trước.';
  }

  return Object.freeze({
    state: 'REGRESSED',
    symbol: '▼',
    text,
    comparison,
  });
}

export type FindCenterTrendKind =
  | 'all-left'
  | 'all-right'
  | 'all-up'
  | 'all-down'
  | 'improving-streak';

export interface FindCenterTrend {
  readonly kind: FindCenterTrendKind;
  readonly message: string;
}

/**
 * Detects at most one short recent-attempt trend for G02 from verified metadata.
 * - Directional habits require 3 ordered valid attempts sharing the same sign.
 * - `improving-streak` requires 4 ordered compatible valid attempts.
 */
export function detectFindCenterTrend(
  attempts: readonly FindCenterAttemptRecord[],
): FindCenterTrend | null {
  if (!Array.isArray(attempts) || attempts.length < 3) {
    return null;
  }

  const latest3 = attempts.slice(0, 3);
  if (latest3.every((entry) => entry.meta.dx < 0)) {
    return Object.freeze({
      kind: 'all-left',
      message: '3 lượt gần nhất bạn đều chọn lệch sang trái tâm.',
    });
  }
  if (latest3.every((entry) => entry.meta.dx > 0)) {
    return Object.freeze({
      kind: 'all-right',
      message: '3 lượt gần nhất bạn đều chọn lệch sang phải tâm.',
    });
  }
  if (latest3.every((entry) => entry.meta.dy < 0)) {
    return Object.freeze({
      kind: 'all-up',
      message: '3 lượt gần nhất bạn đều chọn lệch lên trên tâm.',
    });
  }
  if (latest3.every((entry) => entry.meta.dy > 0)) {
    return Object.freeze({
      kind: 'all-down',
      message: '3 lượt gần nhất bạn đều chọn lệch xuống dưới tâm.',
    });
  }

  if (attempts.length >= 4) {
    const [a0, a1, a2, a3] = attempts;
    const isStrictStreak =
      compareGameResults(a0.result, a1.result) === 'better' &&
      compareGameResults(a1.result, a2.result) === 'better' &&
      compareGameResults(a2.result, a3.result) === 'better';
    if (isStrictStreak) {
      return Object.freeze({
        kind: 'improving-streak',
        message: 'Bạn đang chọn gần tâm hơn liên tiếp qua 3 lượt!',
      });
    }
  }

  return null;
}
