import {
  compareGameResults,
  type ComparisonMessage,
  type PreviousAttemptComparison,
} from '../../core/results/index.ts';
import { formatPercentagePoints } from '../../core/scoring/index.ts';
import type { CircleSector } from './geometry.ts';
import type { PerfectCircleAttemptRecord } from './rules.ts';
import type { AngularBinSample } from './sampling.ts';
import type { InvalidStrokeReason } from './validation.ts';

const unitFmt = new Intl.NumberFormat('vi-VN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatCircleUnits(value: number): string {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return '—';
  }
  if (value === 0) {
    return '0';
  }
  if (value < 0.01) {
    return '< 0,01';
  }
  return unitFmt.format(value);
}

/**
 * Formats maximum radial deviation with direction expressed separately from
 * magnitude to prevent contradictory strings such as "−< 0,01 đơn vị".
 */
export function formatMaxDeviationLabel(
  maxDeviation: number,
  signedMaxDeviation: number,
): string {
  if (
    typeof maxDeviation !== 'number' ||
    !Number.isFinite(maxDeviation) ||
    maxDeviation < 0 ||
    typeof signedMaxDeviation !== 'number' ||
    !Number.isFinite(signedMaxDeviation)
  ) {
    return '—';
  }
  if (maxDeviation === 0 || signedMaxDeviation === 0) {
    return '0 đơn vị';
  }
  const directionLabel =
    signedMaxDeviation > 0 ? 'Lệch ra ngoài' : 'Lõm vào trong';
  return `${directionLabel} (${formatCircleUnits(maxDeviation)} đơn vị)`;
}

const SECTOR_LABELS: Readonly<Record<CircleSector, string>> = {
  top: 'phía trên',
  'top-right': 'phía trên bên phải',
  right: 'bên phải',
  'bottom-right': 'phía dưới bên phải',
  bottom: 'phía dưới',
  'bottom-left': 'phía dưới bên trái',
  left: 'bên trái',
  'top-left': 'phía trên bên trái',
};

export function formatWorstDeviationMessage(
  worst: AngularBinSample | null,
): string | null {
  if (worst === null || worst.absDeviation === 0) {
    return null;
  }
  const location = SECTOR_LABELS[worst.sector];
  if (worst.absDeviation < 0.01) {
    return worst.direction === 'outward'
      ? `Đoạn ${location} lệch rất nhẹ ra ngoài (< 0,01 đơn vị).`
      : `Đoạn ${location} hơi lõm rất nhẹ vào trong (< 0,01 đơn vị).`;
  }
  return worst.direction === 'outward'
    ? `Đoạn ${location} bị lệch ra ngoài.`
    : `Đoạn ${location} hơi lõm vào trong.`;
}

export function formatClosureGapMessage(closureGap: number): string | null {
  if (closureGap === 0) {
    return null;
  }
  return `Hai đầu nét vẽ còn cách nhau ${formatCircleUnits(closureGap)} đơn vị.`;
}

/**
 * Pure emotional Vietnamese feedback message for Perfect Circle.
 * Avoids recommending closure fixes when closureGap is already 0.
 */
export function getPerfectCircleFeedback(params: {
  readonly isPerfect: boolean;
  readonly score: number;
  readonly rmsError: number;
  readonly closureGap: number;
}): string {
  const { isPerfect, score, rmsError, closureGap } = params;

  if (isPerfect) {
    return 'Vòng tròn hoàn hảo tuyệt đối!';
  }
  if (score >= 99.9) {
    return 'Chỉ thiếu một chút nữa thôi!';
  }
  if (score >= 99) {
    return 'Tròn đến khó tin!';
  }
  if (score >= 97) {
    return 'Tay bạn khá chuẩn đấy!';
  }
  if (score >= 95) {
    return 'Gần hoàn hảo rồi!';
  }
  if (score >= 90) {
    if (closureGap > 0 && 0.2 * closureGap >= 0.8 * rmsError) {
      return 'Thử khép vòng tròn chính xác hơn nhé!';
    }
    return 'Thử giữ đều tay quanh tâm hơn nhé!';
  }
  if (score >= 80) {
    return 'Khá tốt, thử thêm một lần nữa!';
  }
  return 'Vòng tròn này hơi cá tính!';
}

/**
 * Selects helpful, truthful improvement advice based on the actual largest
 * error contributor (`0.8 * D` vs `0.2 * C`). Never recommends fixing closure
 * when closure is already exact.
 */
export function getPerfectCircleAdvice(params: {
  readonly isPerfect: boolean;
  readonly rmsError: number;
  readonly closureGap: number;
  readonly worstDeviation: AngularBinSample | null;
}): string | null {
  const { isPerfect, rmsError, closureGap, worstDeviation } = params;
  if (isPerfect) {
    return null;
  }

  const closureContribution = 0.2 * closureGap;
  const rmsContribution = 0.8 * rmsError;

  if (closureGap > 0 && closureContribution > rmsContribution) {
    return formatClosureGapMessage(closureGap);
  }

  const worstMsg = formatWorstDeviationMessage(worstDeviation);
  if (worstMsg) {
    return worstMsg;
  }

  return formatClosureGapMessage(closureGap);
}

const INVALID_STROKE_MESSAGES: Readonly<Record<InvalidStrokeReason, string>> = {
  INVALID_COORDINATE: 'Dữ liệu nét vẽ không hợp lệ. Vui lòng thử lại.',
  RADIUS_TOO_SMALL: 'Bạn bắt đầu hơi gần tâm. Hãy vẽ vòng lớn hơn.',
  RADIUS_TOO_LARGE: 'Bạn bắt đầu quá xa tâm.',
  INSUFFICIENT_POINTS: 'Bạn vẽ hơi nhanh. Thử vẽ chậm hơn một chút.',
  CENTER_CROSSING: 'Đừng để nét vẽ đi xuyên qua tâm.',
  INCOMPLETE_CIRCLE: 'Hãy vẽ đủ một vòng quanh chấm giữa.',
  MULTIPLE_LOOPS: 'Chỉ vẽ một vòng thôi nhé!',
  EXCESSIVE_BACKTRACKING: 'Hãy vẽ liền mạch theo một chiều.',
  ANGULAR_STEP_TOO_LARGE: 'Nét vẽ bị đứt quãng. Thử vẽ chậm và liền mạch hơn.',
  OUTSIDE_BOARD: 'Nét vẽ vượt ra ngoài khung chơi. Hãy vẽ gọn trong bảng.',
  MAX_SAMPLES_EXCEEDED: 'Nét vẽ quá dài. Hãy vẽ gọn một vòng quanh tâm.',
};

export function getInvalidStrokeMessage(reason: InvalidStrokeReason): string {
  return INVALID_STROKE_MESSAGES[reason];
}

export type PerfectCircleTrendKind = 'improving-streak' | 'closure-gap-dominant';

export interface PerfectCircleTrend {
  readonly kind: PerfectCircleTrendKind;
  readonly message: string;
}

/**
 * Formats a truthful Vietnamese previous-attempt comparison message for G01
 * using percentage points when displayed score changes, and safe non-tie
 * wording when displayed percentages match but raw accuracy differs.
 */
export function formatPerfectCircleComparison(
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
    if (
      comparison.scorePointsDelta !== null &&
      comparison.scorePointsDelta > 0
    ) {
      text =
        comparison.scorePointsDelta < 0.01
          ? 'Tăng dưới 0,01 điểm phần trăm so với lượt trước.'
          : `Tăng ${formatPercentagePoints(comparison.scorePointsDelta)} điểm phần trăm so với lượt trước.`;
    } else if (comparison.displayedScoreTied) {
      text = 'Độ chính xác nhỉnh hơn lượt trước.';
    } else if (
      comparison.sameScale &&
      comparison.rawErrorDelta !== null &&
      comparison.rawErrorDelta > 0
    ) {
      text =
        comparison.rawErrorDelta < 0.01
          ? 'Sai số giảm dưới 0,01 đơn vị so với lượt trước.'
          : `Sai số giảm ${formatCircleUnits(comparison.rawErrorDelta)} đơn vị so với lượt trước.`;
    } else {
      text = 'Độ chính xác tốt hơn lượt trước.';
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
  if (
    comparison.scorePointsDelta !== null &&
    comparison.scorePointsDelta < 0
  ) {
    const absDelta = Math.abs(comparison.scorePointsDelta);
    text =
      absDelta < 0.01
        ? 'Giảm dưới 0,01 điểm phần trăm so với lượt trước.'
        : `Giảm ${formatPercentagePoints(absDelta)} điểm phần trăm so với lượt trước.`;
  } else if (comparison.displayedScoreTied) {
    text = 'Sai số cao hơn nhẹ so với lượt trước.';
  } else if (
    comparison.sameScale &&
    comparison.rawErrorDelta !== null &&
    comparison.rawErrorDelta < 0
  ) {
    const absRaw = Math.abs(comparison.rawErrorDelta);
    text =
      absRaw < 0.01
        ? 'Sai số tăng dưới 0,01 đơn vị so với lượt trước.'
        : `Sai số tăng ${formatCircleUnits(absRaw)} đơn vị so với lượt trước.`;
  } else {
    text = 'Lượt này lệch hơn lượt trước.';
  }

  return Object.freeze({
    state: 'REGRESSED',
    symbol: '▼',
    text,
    comparison,
  });
}

/**
 * Detects at most one short recent-attempt trend for G01 from verified
 * persisted metadata.
 * - `improving-streak` requires 4 ordered compatible valid attempts (3 strict improvements).
 * - `closure-gap-dominant` requires 3 ordered attempts where closure gap outweighs RMS.
 */
export function detectPerfectCircleTrend(
  attempts: readonly PerfectCircleAttemptRecord[],
): PerfectCircleTrend | null {
  if (!Array.isArray(attempts) || attempts.length < 3) {
    return null;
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
        message: 'Bạn đang cải thiện độ tròn liên tiếp qua 3 lượt!',
      });
    }
  }

  const latest3 = attempts.slice(0, 3);
  const allGapDominant = latest3.every(
    (entry) =>
      entry.meta.closureGap > 0 &&
      0.2 * entry.meta.closureGap > 0.8 * entry.meta.rmsError,
  );
  if (allGapDominant) {
    return Object.freeze({
      kind: 'closure-gap-dominant',
      message:
        '3 lượt gần nhất khe hở hai đầu còn khá lớn. Thử khép nét chậm hơn ở điểm bắt đầu nhé!',
    });
  }

  return null;
}
