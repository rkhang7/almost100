import type { CircleSector } from './geometry.ts';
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
