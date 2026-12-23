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
import {
  formatCircleUnits,
  formatClosureGapMessage,
  formatWorstDeviationMessage,
  getPerfectCircleAdvice,
  getPerfectCircleFeedback,
} from './feedback.ts';
import {
  PERFECT_CIRCLE_CENTER,
  PERFECT_CIRCLE_MAX_NET_ANGLE_DEG,
  PERFECT_CIRCLE_MAX_RADIUS,
  PERFECT_CIRCLE_MAX_SAMPLES,
  PERFECT_CIRCLE_MAX_TOTAL_MOVEMENT_DEG,
  PERFECT_CIRCLE_MIN_DISTINCT_POINTS,
  PERFECT_CIRCLE_MIN_NET_ANGLE_DEG,
  PERFECT_CIRCLE_MIN_RADIUS,
  computeDistance,
  normalizeZero,
  type StrokePoint,
} from './geometry.ts';
import {
  computeAngularBinsAndRms,
  type AngularBinSample,
} from './sampling.ts';
import {
  validatePerfectCircleStroke,
  type InvalidStrokeReason,
} from './validation.ts';

export const PERFECT_CIRCLE_GAME_ID = 'perfect-circle';
export const PERFECT_CIRCLE_UNIT = 'grid-unit';
export const PERFECT_CIRCLE_MAX_RECENT_ATTEMPTS = 3;

export const RMS_WEIGHT = 0.8;
export const CLOSURE_WEIGHT = 0.2;

export interface PerfectCircleMetadata {
  readonly radius: number;
  readonly rmsError: number;
  readonly closureGap: number;
  readonly maxDeviation: number;
  readonly signedMaxDeviation: number;
  readonly occupiedBins: number;
  readonly sampleCount: number;
  readonly netAngleDegrees: number;
  readonly totalAngularMovementDegrees: number;
}

export interface PerfectCircleScoreBreakdown {
  readonly radius: number;
  readonly rmsError: number;
  readonly closureGap: number;
  readonly rawError: number;
  readonly scoreResult: ScoreResult;
  readonly formattedScore: string;
}

export interface PerfectCircleEvaluation {
  readonly points: readonly StrokePoint[];
  readonly radius: number;
  readonly rmsError: number;
  readonly closureGap: number;
  readonly rawError: number;
  readonly scale: number;
  readonly occupiedBins: number;
  readonly sampleCount: number;
  readonly distinctPointCount: number;
  readonly netAngleDegrees: number;
  readonly totalAngularMovementDegrees: number;
  readonly orientation: 'clockwise' | 'counterclockwise';
  readonly worstDeviation: AngularBinSample | null;
  readonly maxDeviation: number;
  readonly signedMaxDeviation: number;
  readonly relativeRmsErrorPercent: number;
  readonly relativeClosureGapPercent: number;
  readonly isExactPerfect: boolean;
  readonly scoreResult: ScoreResult;
  readonly formattedScore: string;
  readonly feedbackText: string;
  readonly adviceText: string | null;
  readonly worstDeviationText: string | null;
  readonly closureGapText: string | null;
  readonly summaryText: string;
  readonly meta: PerfectCircleMetadata;
}

export type PerfectCircleStrokeOutcome =
  | { readonly valid: true; readonly evaluation: PerfectCircleEvaluation }
  | { readonly valid: false; readonly reason: InvalidStrokeReason };

export interface PerfectCircleAttemptRecord {
  readonly result: GameResult;
  readonly meta: PerfectCircleMetadata;
  readonly formattedScore: string;
  readonly formattedRms: string;
  readonly formattedClosureGap: string;
  readonly relativeRmsPercent: string;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Pure scoring component implementing the PRD G01 formula:
 *   E = 0.8 * D + 0.2 * C
 *   S = R
 * Delegated exclusively through `calculateScore()`.
 */
export function computePerfectCircleScore(
  rmsError: number,
  closureGap: number,
  radius: number,
): PerfectCircleScoreBreakdown {
  if (
    typeof rmsError !== 'number' ||
    !Number.isFinite(rmsError) ||
    rmsError < 0
  ) {
    throw new RangeError('rmsError must be a finite number >= 0');
  }
  if (
    typeof closureGap !== 'number' ||
    !Number.isFinite(closureGap) ||
    closureGap < 0
  ) {
    throw new RangeError('closureGap must be a finite number >= 0');
  }
  if (typeof radius !== 'number' || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError('radius must be a finite number > 0');
  }

  const normalizedRms = normalizeZero(rmsError);
  const normalizedGap = normalizeZero(closureGap);
  const rawError =
    normalizedRms === 0 && normalizedGap === 0
      ? 0
      : RMS_WEIGHT * normalizedRms + CLOSURE_WEIGHT * normalizedGap;

  const scoreResult = calculateScore({ rawError, scale: radius });
  return Object.freeze({
    radius,
    rmsError: normalizedRms,
    closureGap: normalizedGap,
    rawError,
    scoreResult,
    formattedScore: formatScoreResult(scoreResult),
  });
}

/**
 * Evaluates a complete raw pointer stroke for G01 — Perfect Circle.
 * Preserves full floating-point precision, performs deterministic validation,
 * 360-bin angular sampling, exact squared-radius perfect protection, and
 * delegates scoring solely to `calculateScore()`.
 */
export function evaluatePerfectCircleStroke(
  rawPoints: readonly StrokePoint[],
  center: StrokePoint = PERFECT_CIRCLE_CENTER,
): PerfectCircleStrokeOutcome {
  const validation = validatePerfectCircleStroke(rawPoints, center);
  if (!validation.valid) {
    return validation;
  }

  const {
    points,
    distinctPointCount,
    radius,
    netAngleDegrees,
    totalAngularMovementDegrees,
    orientation,
  } = validation;

  const first = points[0];
  const last = points[points.length - 1];
  const exactClosure = first.x === last.x && first.y === last.y;
  const closureGap = exactClosure ? 0 : computeDistance(first, last);

  const binning = computeAngularBinsAndRms(points, radius, center);
  const isExactPerfect = binning.allSamplesExactRadius && exactClosure;

  const rmsError = isExactPerfect ? 0 : binning.rmsError;
  const effectiveGap = isExactPerfect ? 0 : closureGap;
  const worstDeviation = isExactPerfect ? null : binning.worstDeviation;
  const maxDeviation = worstDeviation ? worstDeviation.absDeviation : 0;
  const signedMaxDeviation = worstDeviation
    ? normalizeZero(worstDeviation.signedDeviation)
    : 0;

  const scoreBreakdown = computePerfectCircleScore(
    rmsError,
    effectiveGap,
    radius,
  );
  const { scoreResult, formattedScore, rawError } = scoreBreakdown;

  const relativeRmsErrorPercent = (rmsError / radius) * 100;
  const relativeClosureGapPercent = (effectiveGap / radius) * 100;

  const feedbackText = getPerfectCircleFeedback({
    isPerfect: isExactPerfect,
    score: scoreResult.score,
    rmsError,
    closureGap: effectiveGap,
  });
  const adviceText = getPerfectCircleAdvice({
    isPerfect: isExactPerfect,
    rmsError,
    closureGap: effectiveGap,
    worstDeviation,
  });
  const worstDeviationText = formatWorstDeviationMessage(worstDeviation);
  const closureGapText = formatClosureGapMessage(effectiveGap);

  const summaryText = feedbackText;

  const meta: PerfectCircleMetadata = Object.freeze({
    radius,
    rmsError,
    closureGap: effectiveGap,
    maxDeviation,
    signedMaxDeviation,
    occupiedBins: binning.occupiedBinCount,
    sampleCount: points.length,
    netAngleDegrees: normalizeZero(netAngleDegrees),
    totalAngularMovementDegrees: normalizeZero(totalAngularMovementDegrees),
  });

  return Object.freeze({
    valid: true,
    evaluation: Object.freeze({
      points,
      radius,
      rmsError,
      closureGap: effectiveGap,
      rawError,
      scale: radius,
      occupiedBins: binning.occupiedBinCount,
      sampleCount: points.length,
      distinctPointCount,
      netAngleDegrees: meta.netAngleDegrees,
      totalAngularMovementDegrees: meta.totalAngularMovementDegrees,
      orientation,
      worstDeviation,
      maxDeviation,
      signedMaxDeviation,
      relativeRmsErrorPercent,
      relativeClosureGapPercent,
      isExactPerfect,
      scoreResult,
      formattedScore,
      feedbackText,
      adviceText,
      worstDeviationText,
      closureGapText,
      summaryText,
      meta,
    }),
  });
}

/**
 * Validates and extracts geometric summary metadata from a persisted `GameResult`.
 * Rejects missing, malformed, or mathematically inconsistent records cleanly.
 */
export function extractPerfectCircleMetadata(
  result: GameResult,
): PerfectCircleMetadata | null {
  if (!isGameResult(result)) {
    return null;
  }
  if (
    result.gameId !== PERFECT_CIRCLE_GAME_ID ||
    result.unit !== PERFECT_CIRCLE_UNIT
  ) {
    return null;
  }

  const meta = result.meta;
  if (!isPlainRecord(meta)) {
    return null;
  }

  const {
    radius,
    rmsError,
    closureGap,
    maxDeviation,
    signedMaxDeviation,
    occupiedBins,
    sampleCount,
    netAngleDegrees,
    totalAngularMovementDegrees,
  } = meta;

  if (
    typeof radius !== 'number' ||
    !Number.isFinite(radius) ||
    typeof rmsError !== 'number' ||
    !Number.isFinite(rmsError) ||
    typeof closureGap !== 'number' ||
    !Number.isFinite(closureGap) ||
    typeof maxDeviation !== 'number' ||
    !Number.isFinite(maxDeviation) ||
    typeof signedMaxDeviation !== 'number' ||
    !Number.isFinite(signedMaxDeviation) ||
    typeof occupiedBins !== 'number' ||
    !Number.isSafeInteger(occupiedBins) ||
    typeof sampleCount !== 'number' ||
    !Number.isSafeInteger(sampleCount) ||
    typeof netAngleDegrees !== 'number' ||
    !Number.isFinite(netAngleDegrees) ||
    typeof totalAngularMovementDegrees !== 'number' ||
    !Number.isFinite(totalAngularMovementDegrees)
  ) {
    return null;
  }

  if (
    radius < PERFECT_CIRCLE_MIN_RADIUS ||
    radius > PERFECT_CIRCLE_MAX_RADIUS ||
    Math.abs(result.scale - radius) > 0
  ) {
    return null;
  }
  if (rmsError < 0 || closureGap < 0 || maxDeviation < 0) {
    return null;
  }
  if (Math.abs(Math.abs(signedMaxDeviation) - maxDeviation) > Number.EPSILON * Math.max(1, maxDeviation) * 8) {
    return null;
  }
  if (occupiedBins < 1 || occupiedBins > 360) {
    return null;
  }
  if (
    sampleCount < PERFECT_CIRCLE_MIN_DISTINCT_POINTS ||
    sampleCount > PERFECT_CIRCLE_MAX_SAMPLES
  ) {
    return null;
  }
  const absNet = Math.abs(netAngleDegrees);
  if (
    absNet < PERFECT_CIRCLE_MIN_NET_ANGLE_DEG - 1e-6 ||
    absNet > PERFECT_CIRCLE_MAX_NET_ANGLE_DEG + 1e-6
  ) {
    return null;
  }
  if (
    totalAngularMovementDegrees < absNet - 1e-6 ||
    totalAngularMovementDegrees > PERFECT_CIRCLE_MAX_TOTAL_MOVEMENT_DEG + 1e-6
  ) {
    return null;
  }

  const isZeroComponents = rmsError === 0 && closureGap === 0 && maxDeviation === 0;
  if (
    isZeroComponents !== (result.rawError === 0) ||
    result.isPerfect !== isZeroComponents
  ) {
    return null;
  }

  if (!isZeroComponents) {
    const expectedRaw = RMS_WEIGHT * rmsError + CLOSURE_WEIGHT * closureGap;
    const tol = Number.EPSILON * Math.max(1, expectedRaw) * 8;
    if (Math.abs(expectedRaw - result.rawError) > tol) {
      return null;
    }
  }

  return Object.freeze({
    radius,
    rmsError: normalizeZero(rmsError),
    closureGap: normalizeZero(closureGap),
    maxDeviation: normalizeZero(maxDeviation),
    signedMaxDeviation: normalizeZero(signedMaxDeviation),
    occupiedBins,
    sampleCount,
    netAngleDegrees: normalizeZero(netAngleDegrees),
    totalAngularMovementDegrees: normalizeZero(totalAngularMovementDegrees),
  });
}

/**
 * Extracts up to 3 most recent compatible attempts with verified metadata.
 */
export function extractValidRecentCircleAttempts(
  history: readonly GameResult[],
  limit = PERFECT_CIRCLE_MAX_RECENT_ATTEMPTS,
): readonly PerfectCircleAttemptRecord[] {
  if (!Array.isArray(history) || limit <= 0) {
    return [];
  }

  const valid: PerfectCircleAttemptRecord[] = [];
  for (const entry of history) {
    if (valid.length >= limit) {
      break;
    }
    const meta = extractPerfectCircleMetadata(entry);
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
        formattedScore,
        formattedRms: `${formatCircleUnits(meta.rmsError)} đơn vị`,
        formattedClosureGap: `${formatCircleUnits(meta.closureGap)} đơn vị`,
        relativeRmsPercent: formatPercentError((meta.rmsError / meta.radius) * 100),
      }),
    );
  }
  return Object.freeze(valid);
}

/**
 * Computes a truthful personal-best improvement message.
 * Uses radius-normalized comparison when radii differ.
 */
export function computePerfectCircleRecordImprovement(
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
    result.unit !== PERFECT_CIRCLE_UNIT ||
    previousBest.unit !== PERFECT_CIRCLE_UNIT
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
      return `Sai số giảm ${formatCircleUnits(rawDiff)} đơn vị (cùng bán kính ${formatCircleUnits(result.scale)}).`;
    }
  }

  const normalizedGainPercent =
    (previousBest.normalizedError - result.normalizedError) * 100;
  if (Number.isFinite(normalizedGainPercent) && normalizedGainPercent > 0) {
    return `Độ lệch theo bán kính giảm ${formatPercentError(normalizedGainPercent)}.`;
  }

  return 'Kỷ lục mới tròn hơn!';
}

const NON_SHAREABLE_HOSTNAMES = new Set([
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '::1',
  '[::1]',
]);

export function getShareablePerfectCircleUrl(
  origin?: string | null,
): string | null {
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
    return `${url.origin}/vi/perfect-circle/`;
  } catch {
    return null;
  }
}

export function buildPerfectCircleShareText(
  result: GameResult,
  shareUrl?: string | null,
): string {
  const formattedScore = formatScoreResult(result);
  const lines = [
    `Tôi vừa vẽ một vòng tròn đạt ${formattedScore}!`,
    'Bạn có thể vẽ tròn hơn tôi không?',
    'Almost100',
  ];
  if (typeof shareUrl === 'string' && shareUrl.trim().length > 0) {
    lines.push(shareUrl.trim());
  }
  return lines.join('\n');
}
