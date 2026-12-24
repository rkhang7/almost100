import {
  areResultsComparable,
  isGameResult,
  type GameResult,
} from '../../core/results/index.ts';
import {
  calculateScore,
  formatMilliseconds,
  formatScoreResult,
  formatSeconds,
  formatTimeDeviation,
  type ScoreResult,
} from '../../core/scoring/index.ts';
import { getPerfectSecondFeedback } from './feedback.ts';

export const PERFECT_SECOND_GAME_ID = 'perfect-second';
export const PERFECT_SECOND_TARGET_MS = 10_000;
export const PERFECT_SECOND_SCALE_MS = 10_000;
export const PERFECT_SECOND_UNIT = 'ms';
export const PERFECT_SECOND_MAX_RECENT_ATTEMPTS = 3;
export const MIN_STOP_INTERVAL_MS = 150;

export type TimingDirection = 'early' | 'late' | 'exact';

export interface PerfectSecondMetadata {
  readonly elapsedMs: number;
  readonly deltaMs: number;
  readonly targetMs: number;
}

export interface PerfectSecondTimingEvaluation {
  readonly elapsedMs: number;
  readonly deltaMs: number;
  readonly rawError: number;
  readonly scale: number;
  readonly targetMs: number;
  readonly direction: TimingDirection;
  readonly scoreResult: ScoreResult;
  readonly formattedScore: string;
  readonly formattedElapsed: string;
  readonly formattedDeviation: string;
  readonly feedbackText: string;
  readonly summaryText: string;
  readonly rawErrorDescription: string;
}

export interface PerfectSecondAttemptRecord {
  readonly result: GameResult;
  readonly elapsedMs: number;
  readonly deltaMs: number;
  readonly targetMs: number;
  readonly direction: TimingDirection;
  readonly formattedElapsed: string;
  readonly formattedDeviation: string;
  readonly formattedScore: string;
}

export type PerfectSecondTrendKind = 'all-early' | 'all-late';

export interface PerfectSecondTrend {
  readonly kind: PerfectSecondTrendKind;
  readonly message: string;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

export function getTimingDirection(deltaMs: number): TimingDirection {
  if (deltaMs === 0) {
    return 'exact';
  }
  return deltaMs < 0 ? 'early' : 'late';
}

/**
 * Pure timing and scoring evaluation for Perfect Second using two monotonic timestamps.
 * Delegates score calculation exclusively to `calculateScore()` and formatting to `ScoreFormatter`.
 */
export function evaluatePerfectSecondTiming(
  startTime: number,
  endTime: number,
): PerfectSecondTimingEvaluation {
  if (typeof startTime !== 'number' || !Number.isFinite(startTime)) {
    throw new TypeError('startTime must be a finite number');
  }
  if (typeof endTime !== 'number' || !Number.isFinite(endTime)) {
    throw new TypeError('endTime must be a finite number');
  }

  const rawElapsed = endTime - startTime;
  if (!Number.isFinite(rawElapsed) || rawElapsed < 0) {
    throw new RangeError('Elapsed duration must be a finite non-negative number');
  }

  const elapsedMs = normalizeZero(rawElapsed);
  const deltaMs = normalizeZero(elapsedMs - PERFECT_SECOND_TARGET_MS);
  const rawError = deltaMs === 0 ? 0 : Math.abs(deltaMs);
  const direction = getTimingDirection(deltaMs);

  const scoreResult = calculateScore({
    rawError,
    scale: PERFECT_SECOND_SCALE_MS,
  });

  const formattedScore = formatScoreResult(scoreResult);
  const formattedElapsed = formatSeconds(elapsedMs / 1000, deltaMs);
  const formattedDeviation = formatTimeDeviation(deltaMs);
  const feedbackText = getPerfectSecondFeedback(rawError, deltaMs);
  const summaryText =
    deltaMs === 0
      ? `Thời gian ${formattedElapsed} · ${formattedDeviation}`
      : `Thời gian ${formattedElapsed} · ${formattedDeviation}.`;
  const rawErrorDescription = `Sai số thô: ${formatMilliseconds(rawError)} / 10.000 ms`;

  return Object.freeze({
    elapsedMs,
    deltaMs,
    rawError,
    scale: PERFECT_SECOND_SCALE_MS,
    targetMs: PERFECT_SECOND_TARGET_MS,
    direction,
    scoreResult,
    formattedScore,
    formattedElapsed,
    formattedDeviation,
    feedbackText,
    summaryText,
    rawErrorDescription,
  });
}

/**
 * Validates game-specific timing metadata stored on a `GameResult`.
 * Returns `null` when metadata is missing, malformed, or mathematically inconsistent.
 */
export function extractPerfectSecondMetadata(
  result: GameResult,
): PerfectSecondMetadata | null {
  if (!isGameResult(result)) {
    return null;
  }
  if (
    result.gameId !== PERFECT_SECOND_GAME_ID ||
    result.unit !== PERFECT_SECOND_UNIT ||
    result.scale !== PERFECT_SECOND_SCALE_MS
  ) {
    return null;
  }

  const meta = result.meta;
  if (!isPlainRecord(meta)) {
    return null;
  }

  const elapsedMs = meta.elapsedMs;
  const deltaMs = meta.deltaMs;
  const targetMs = meta.targetMs;

  if (
    typeof elapsedMs !== 'number' ||
    !Number.isFinite(elapsedMs) ||
    elapsedMs < 0 ||
    typeof deltaMs !== 'number' ||
    !Number.isFinite(deltaMs) ||
    typeof targetMs !== 'number' ||
    !Number.isFinite(targetMs) ||
    targetMs !== PERFECT_SECOND_TARGET_MS
  ) {
    return null;
  }

  const expectedDelta = normalizeZero(elapsedMs - targetMs);
  const isZeroExpected = expectedDelta === 0;
  const isZeroDelta = deltaMs === 0;
  const isZeroRawError = result.rawError === 0;

  // Reject any contradictory zero / perfect-score claims without epsilon tolerance.
  if (
    isZeroExpected !== isZeroDelta ||
    isZeroExpected !== isZeroRawError ||
    result.isPerfect !== isZeroExpected
  ) {
    return null;
  }

  if (!isZeroExpected) {
    if (Math.sign(expectedDelta) !== Math.sign(deltaMs)) {
      return null;
    }

    // Allow only tiny IEEE-754 cancellation noise (~few ULPs around 10,000 ms)
    // for legitimate fractional inputs while rejecting contradictory deltas.
    const ulpTolerance =
      Number.EPSILON * Math.max(1, elapsedMs, targetMs) * 8;
    if (Math.abs(expectedDelta - deltaMs) > ulpTolerance) {
      return null;
    }
    if (Math.abs(deltaMs) !== result.rawError) {
      return null;
    }
  }

  return Object.freeze({
    elapsedMs: normalizeZero(elapsedMs),
    deltaMs: normalizeZero(deltaMs),
    targetMs: PERFECT_SECOND_TARGET_MS,
  });
}

/**
 * Filters a compatible group's history (newest-first) down to the latest valid
 * completed Perfect Second attempts with verified timing metadata.
 */
export function extractValidRecentAttempts(
  history: readonly GameResult[],
  limit = PERFECT_SECOND_MAX_RECENT_ATTEMPTS,
): readonly PerfectSecondAttemptRecord[] {
  if (!Array.isArray(history) || limit <= 0) {
    return [];
  }

  const valid: PerfectSecondAttemptRecord[] = [];

  for (const entry of history) {
    if (valid.length >= limit) {
      break;
    }

    const meta = extractPerfectSecondMetadata(entry);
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
        elapsedMs: meta.elapsedMs,
        deltaMs: meta.deltaMs,
        targetMs: meta.targetMs,
        direction: getTimingDirection(meta.deltaMs),
        formattedElapsed: formatSeconds(meta.elapsedMs / 1000, meta.deltaMs),
        formattedDeviation: formatTimeDeviation(meta.deltaMs),
        formattedScore,
      }),
    );
  }

  return Object.freeze(valid);
}

/**
 * Detects a pure early or late habit only when 3 valid recent attempts are present
 * and all 3 share the same non-zero deviation direction.
 */
export function detectPerfectSecondTrend(
  attempts: readonly PerfectSecondAttemptRecord[],
): PerfectSecondTrend | null {
  if (attempts.length < PERFECT_SECOND_MAX_RECENT_ATTEMPTS) {
    return null;
  }

  const sample = attempts.slice(0, PERFECT_SECOND_MAX_RECENT_ATTEMPTS);
  const allEarly = sample.every((attempt) => attempt.deltaMs < 0);
  if (allEarly) {
    return Object.freeze({
      kind: 'all-early',
      message: 'Bạn đã dừng sớm cả 3 lượt gần nhất. Thử chờ thêm một chút nhé!',
    });
  }

  const allLate = sample.every((attempt) => attempt.deltaMs > 0);
  if (allLate) {
    return Object.freeze({
      kind: 'all-late',
      message: 'Bạn đã dừng muộn cả 3 lượt gần nhất. Thử dừng sớm hơn một chút nhé!',
    });
  }

  return null;
}

/**
 * Computes exact millisecond improvement over the previous personal best when valid.
 * Never infers improvement from rounded score percentages.
 */
export function computeRecordImprovementMs(
  result: GameResult,
  previousBest: GameResult | null,
): number | null {
  if (previousBest === null || !isGameResult(result) || !isGameResult(previousBest)) {
    return null;
  }
  if (!areResultsComparable(result, previousBest)) {
    return null;
  }
  if (
    result.unit !== PERFECT_SECOND_UNIT ||
    previousBest.unit !== PERFECT_SECOND_UNIT ||
    result.scale !== previousBest.scale
  ) {
    return null;
  }

  const improvement = previousBest.rawError - result.rawError;
  if (!Number.isFinite(improvement) || improvement <= 0) {
    return null;
  }

  return improvement;
}

const NON_SHAREABLE_HOSTNAMES = new Set([
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '::1',
  '[::1]',
]);

/**
 * Returns the canonical shareable `/vi/perfect-second/` URL only when a public
 * HTTP/HTTPS origin (excluding localhost/loopback) is available.
 */
export function getShareableGameUrl(origin?: string | null): string | null {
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
    return `${url.origin}/vi/perfect-second/`;
  } catch {
    return null;
  }
}

/**
 * Builds truthful Vietnamese challenge share text from a completed Perfect Second result.
 */
export function buildPerfectSecondShareText(
  result: GameResult,
  shareUrl?: string | null,
): string {
  const formattedScore = formatScoreResult(result);
  const meta = extractPerfectSecondMetadata(result);

  let deviationLine: string;
  if (meta !== null) {
    if (meta.deltaMs === 0) {
      deviationLine = 'Tôi đã dừng chính xác 10 giây!';
    } else if (meta.deltaMs < 0) {
      deviationLine = `Tôi chỉ sớm ${formatMilliseconds(Math.abs(meta.deltaMs))}.`;
    } else {
      deviationLine = `Tôi chỉ muộn ${formatMilliseconds(Math.abs(meta.deltaMs))}.`;
    }
  } else if (
    typeof result.rawError === 'number' &&
    Number.isFinite(result.rawError) &&
    result.rawError > 0
  ) {
    deviationLine = `Tôi lệch ${formatMilliseconds(result.rawError)}.`;
  } else {
    deviationLine = 'Chưa xác minh được độ lệch thời gian.';
  }

  const lines = [
    `Tôi vừa đạt ${formattedScore} trong thử thách Đếm 10 giây!`,
    deviationLine,
    'Bạn có thể làm tốt hơn không?',
    'Almost100',
  ];

  if (typeof shareUrl === 'string' && shareUrl.trim().length > 0) {
    lines.push(shareUrl.trim());
  }

  return lines.join('\n');
}
