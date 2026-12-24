import {
  areResultsComparable,
  evaluateRecord,
  isGameResult,
  type GameResult,
} from '../../core/results/index.ts';
import {
  calculateScore,
  formatPercentError,
  formatScoreResult,
  type ScoreResult,
} from '../../core/scoring/index.ts';
import type { FindCenterChallenge } from './challenge.ts';
import { getFindCenterFeedback } from './feedback.ts';
import {
  FIND_CENTER_LOGICAL_SIZE,
  FIND_CENTER_MAX_RADIUS,
  FIND_CENTER_MIN_RADIUS,
  FIND_CENTER_ZOOM_MAX_RAW_ERROR,
  isInsideLogicalBoard,
  isValidCircleChallengeGeometry,
  normalizeZero,
  roundLogicalPoint,
} from './geometry.ts';

export const FIND_CENTER_GAME_ID = 'find-center';
export const FIND_CENTER_UNIT = 'grid-unit';
export const FIND_CENTER_MAX_RECENT_ATTEMPTS = 3;

export type DeviationDirection =
  | 'exact'
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'up-left'
  | 'up-right'
  | 'down-left'
  | 'down-right';

export interface FindCenterMetadata {
  readonly centerX: number;
  readonly centerY: number;
  readonly selectedX: number;
  readonly selectedY: number;
  readonly radius: number;
  readonly dx: number;
  readonly dy: number;
}

export interface AxisDeviationLabels {
  readonly horizontalText: string;
  readonly verticalText: string;
  readonly summaryDirection: string;
}

export interface FindCenterEvaluation {
  readonly centerX: number;
  readonly centerY: number;
  readonly selectedX: number;
  readonly selectedY: number;
  readonly radius: number;
  readonly dx: number;
  readonly dy: number;
  readonly rawError: number;
  readonly scale: number;
  readonly direction: DeviationDirection;
  readonly axisLabels: AxisDeviationLabels;
  readonly scoreResult: ScoreResult;
  readonly formattedScore: string;
  readonly formattedError: string;
  readonly feedbackText: string;
  readonly summaryText: string;
  readonly rawErrorDescription: string;
  readonly shouldShowZoomDetail: boolean;
}

export interface FindCenterAttemptRecord {
  readonly result: GameResult;
  readonly meta: FindCenterMetadata;
  readonly direction: DeviationDirection;
  readonly axisLabels: AxisDeviationLabels;
  readonly formattedError: string;
  readonly formattedScore: string;
}

const gridDistanceFmt = new Intl.NumberFormat('vi-VN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const integerFmt = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 0,
});

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Formats a non-negative grid distance (e.g., 0, 1, 5, 5,39).
 */
export function formatGridDistance(distance: number): string {
  if (typeof distance !== 'number' || !Number.isFinite(distance) || distance < 0) {
    return '—';
  }
  const normalized = normalizeZero(distance);
  if (normalized === 0) {
    return '0';
  }
  if (normalized < 0.01) {
    return '< 0,01';
  }
  return gridDistanceFmt.format(normalized);
}

/**
 * Computes the discrete 8-way or exact directional classification from signed dx, dy.
 * Positive dx = right; negative dx = left. Positive dy = down; negative dy = up.
 */
export function getDeviationDirection(
  dx: number,
  dy: number,
): DeviationDirection {
  if (dx === 0 && dy === 0) {
    return 'exact';
  }
  if (dx === 0) {
    return dy < 0 ? 'up' : 'down';
  }
  if (dy === 0) {
    return dx < 0 ? 'left' : 'right';
  }
  const vertical = dy < 0 ? 'up' : 'down';
  const horizontal = dx < 0 ? 'left' : 'right';
  return `${vertical}-${horizontal}` as DeviationDirection;
}

/**
 * Builds clear, non-contradictory Vietnamese horizontal/vertical deviation labels.
 */
export function formatAxisDeviation(
  dx: number,
  dy: number,
): AxisDeviationLabels {
  if (dx === 0 && dy === 0) {
    return {
      horizontalText: '0 đơn vị',
      verticalText: '0 đơn vị',
      summaryDirection: 'Chính xác tuyệt đối',
    };
  }

  const horizontalText =
    dx === 0
      ? '0 đơn vị (đúng trục ngang)'
      : `${integerFmt.format(Math.abs(dx))} đơn vị ${dx < 0 ? 'Sang trái' : 'Sang phải'}`;

  const verticalText =
    dy === 0
      ? '0 đơn vị (đúng trục dọc)'
      : `${integerFmt.format(Math.abs(dy))} đơn vị ${dy < 0 ? 'Lên trên' : 'Xuống dưới'}`;

  const parts: string[] = [];
  if (dx < 0) parts.push('Sang trái');
  if (dx > 0) parts.push('Sang phải');
  if (dy < 0) parts.push('Lên trên');
  if (dy > 0) parts.push('Xuống dưới');

  return {
    horizontalText,
    verticalText,
    summaryDirection: parts.join(' · '),
  };
}

/**
 * Evaluates a submitted logical coordinate against a Find the Center challenge.
 * Rounds once at submission, rejects out-of-board coordinates, and delegates
 * scoring exclusively to `calculateScore()`.
 */
export function evaluateFindCenterSelection(
  challenge: FindCenterChallenge,
  logicalX: number,
  logicalY: number,
): FindCenterEvaluation {
  if (
    !challenge ||
    !isValidCircleChallengeGeometry(
      challenge.centerX,
      challenge.centerY,
      challenge.radius,
    )
  ) {
    throw new RangeError('Invalid Find the Center challenge geometry');
  }

  if (
    typeof logicalX !== 'number' ||
    typeof logicalY !== 'number' ||
    !Number.isFinite(logicalX) ||
    !Number.isFinite(logicalY)
  ) {
    throw new TypeError('Selection coordinates must be finite numbers');
  }

  if (!isInsideLogicalBoard(logicalX, logicalY)) {
    throw new RangeError('Selection coordinates lie outside the logical board');
  }

  const rounded = roundLogicalPoint(logicalX, logicalY);
  const dx = normalizeZero(rounded.x - challenge.centerX);
  const dy = normalizeZero(rounded.y - challenge.centerY);
  const rawError = dx === 0 && dy === 0 ? 0 : Math.hypot(dx, dy);
  const scale = challenge.radius;

  const scoreResult = calculateScore({ rawError, scale });
  const formattedScore = formatScoreResult(scoreResult);
  const formattedError = `${formatGridDistance(rawError)} đơn vị`;
  const direction = getDeviationDirection(dx, dy);
  const axisLabels = formatAxisDeviation(dx, dy);
  const feedbackText = getFindCenterFeedback(rawError, challenge.radius, dx, dy);

  const summaryText = feedbackText;

  const rawErrorDescription = `Sai số thô: ${formattedError} / bán kính ${integerFmt.format(challenge.radius)} đơn vị`;

  return Object.freeze({
    centerX: challenge.centerX,
    centerY: challenge.centerY,
    selectedX: rounded.x,
    selectedY: rounded.y,
    radius: challenge.radius,
    dx,
    dy,
    rawError,
    scale,
    direction,
    axisLabels,
    scoreResult,
    formattedScore,
    formattedError,
    feedbackText,
    summaryText,
    rawErrorDescription,
    shouldShowZoomDetail:
      rawError > 0 && rawError <= FIND_CENTER_ZOOM_MAX_RAW_ERROR,
  });
}

/**
 * Validates and extracts Find the Center geometry metadata from a `GameResult`.
 * Returns `null` when metadata is missing, malformed, or mathematically inconsistent.
 */
export function extractFindCenterMetadata(
  result: GameResult,
): FindCenterMetadata | null {
  if (!isGameResult(result)) {
    return null;
  }
  if (
    result.gameId !== FIND_CENTER_GAME_ID ||
    result.unit !== FIND_CENTER_UNIT
  ) {
    return null;
  }

  const meta = result.meta;
  if (!isPlainRecord(meta)) {
    return null;
  }

  const { centerX, centerY, selectedX, selectedY, radius, dx, dy } = meta;

  if (
    typeof centerX !== 'number' ||
    !Number.isSafeInteger(centerX) ||
    typeof centerY !== 'number' ||
    !Number.isSafeInteger(centerY) ||
    typeof selectedX !== 'number' ||
    !Number.isSafeInteger(selectedX) ||
    typeof selectedY !== 'number' ||
    !Number.isSafeInteger(selectedY) ||
    typeof radius !== 'number' ||
    !Number.isSafeInteger(radius) ||
    typeof dx !== 'number' ||
    !Number.isSafeInteger(dx) ||
    typeof dy !== 'number' ||
    !Number.isSafeInteger(dy)
  ) {
    return null;
  }

  if (
    radius < FIND_CENTER_MIN_RADIUS ||
    radius > FIND_CENTER_MAX_RADIUS ||
    result.scale !== radius
  ) {
    return null;
  }

  if (
    centerX - radius < 0 ||
    centerX + radius > FIND_CENTER_LOGICAL_SIZE ||
    centerY - radius < 0 ||
    centerY + radius > FIND_CENTER_LOGICAL_SIZE
  ) {
    return null;
  }

  if (
    selectedX < 0 ||
    selectedX > FIND_CENTER_LOGICAL_SIZE ||
    selectedY < 0 ||
    selectedY > FIND_CENTER_LOGICAL_SIZE
  ) {
    return null;
  }

  if (dx !== selectedX - centerX || dy !== selectedY - centerY) {
    return null;
  }

  const isZeroOffset = dx === 0 && dy === 0;
  if (isZeroOffset !== (result.rawError === 0) || result.isPerfect !== isZeroOffset) {
    return null;
  }

  if (!isZeroOffset) {
    const expectedError = Math.hypot(dx, dy);
    const tolerance = Number.EPSILON * Math.max(1, expectedError) * 8;
    if (Math.abs(expectedError - result.rawError) > tolerance) {
      return null;
    }
  }

  return Object.freeze({
    centerX: normalizeZero(centerX),
    centerY: normalizeZero(centerY),
    selectedX: normalizeZero(selectedX),
    selectedY: normalizeZero(selectedY),
    radius,
    dx: normalizeZero(dx),
    dy: normalizeZero(dy),
  });
}

/**
 * Extracts up to 3 most recent compatible attempts with verified geometry metadata.
 */
export function extractValidRecentCenterAttempts(
  history: readonly GameResult[],
  limit = FIND_CENTER_MAX_RECENT_ATTEMPTS,
): readonly FindCenterAttemptRecord[] {
  if (!Array.isArray(history) || limit <= 0) {
    return [];
  }

  const valid: FindCenterAttemptRecord[] = [];
  for (const entry of history) {
    if (valid.length >= limit) {
      break;
    }
    const meta = extractFindCenterMetadata(entry);
    if (meta === null) {
      continue;
    }
    const formattedScore = formatScoreResult(entry);
    if (formattedScore === '—') {
      continue;
    }

    valid.push(
      Object.freeze({
        result: entry,
        meta,
        direction: getDeviationDirection(meta.dx, meta.dy),
        axisLabels: formatAxisDeviation(meta.dx, meta.dy),
        formattedError: `${formatGridDistance(entry.rawError)} đơn vị`,
        formattedScore,
      }),
    );
  }

  return Object.freeze(valid);
}

/**
 * Computes a truthful personal-best improvement description.
 * Never claims raw-error improvement across different circle radii; uses
 * normalized error comparison instead when radii differ.
 */
export function computeFindCenterRecordImprovement(
  result: GameResult,
  previousBest: GameResult | null,
): string | null {
  if (
    previousBest === null ||
    !isGameResult(result) ||
    !isGameResult(previousBest)
  ) {
    return null;
  }
  if (!areResultsComparable(result, previousBest)) {
    return null;
  }
  if (
    result.unit !== FIND_CENTER_UNIT ||
    previousBest.unit !== FIND_CENTER_UNIT
  ) {
    return null;
  }

  const decision = evaluateRecord(result, previousBest);
  if (decision.reason !== 'improved') {
    return null;
  }

  if (result.scale === previousBest.scale) {
    const rawDiff = previousBest.rawError - result.rawError;
    if (Number.isFinite(rawDiff) && rawDiff > 0) {
      return `Bạn vừa chính xác hơn ${formatGridDistance(rawDiff)} đơn vị (cùng bán kính ${integerFmt.format(result.scale)}).`;
    }
  }

  const normalizedGainPercent =
    (previousBest.normalizedError - result.normalizedError) * 100;
  if (
    Number.isFinite(normalizedGainPercent) &&
    normalizedGainPercent > 0 &&
    normalizedGainPercent <= 100 &&
    previousBest.normalizedError <= 1
  ) {
    return `Độ lệch theo bán kính giảm ${formatPercentError(normalizedGainPercent)} (so sánh chuẩn hóa theo bán kính).`;
  }

  // Avoid misleading improvement percentages > 100% when the previous best
  // lay outside the circle (rawError > radius). Defer revised semantics to P4-02.3.
  return null;
}

const NON_SHAREABLE_HOSTNAMES = new Set([
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '::1',
  '[::1]',
]);

/**
 * Returns the canonical shareable `/vi/find-center/` URL only when a public
 * HTTP/HTTPS origin (excluding localhost/loopback) is available.
 */
export function getShareableFindCenterUrl(origin?: string | null): string | null {
  if (typeof origin !== 'string' || origin.trim().length === 0) {
    return null;
  }

  try {
    const url = new URL(origin);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
      return null;
    }
    const host = url.hostname.toLowerCase();
    if (host.length === 0 || NON_SHAREABLE_HOSTNAMES.has(host)) {
      return null;
    }
    return `${url.origin}/vi/find-center/`;
  } catch {
    return null;
  }
}

/**
 * Builds truthful Vietnamese challenge share text from a completed Find the Center result.
 */
export function buildFindCenterShareText(
  result: GameResult,
  shareUrl?: string | null,
): string {
  const formattedScore = formatScoreResult(result);
  const meta = extractFindCenterMetadata(result);

  let deviationLine: string;
  if (result.rawError === 0) {
    if (meta !== null && meta.dx === 0 && meta.dy === 0) {
      deviationLine = 'Tôi đã tìm đúng tâm tuyệt đối!';
    } else {
      deviationLine = 'Chưa xác minh được độ lệch tâm.';
    }
  } else if (result.rawError === 1) {
    deviationLine = 'Chỉ lệch 1 đơn vị.';
  } else {
    deviationLine = `Độ lệch ${formatGridDistance(result.rawError)} đơn vị.`;
  }

  const lines = [
    `Tôi vừa đạt ${formattedScore} trong thử thách Tìm tâm!`,
    deviationLine,
    'Bạn có thể tìm chính xác hơn không?',
    'Almost100',
  ];

  if (typeof shareUrl === 'string' && shareUrl.trim().length > 0) {
    lines.push(shareUrl.trim());
  }

  return lines.join('\n');
}
