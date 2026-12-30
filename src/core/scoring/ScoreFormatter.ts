import type { ScoreFormatOptions, ScoreResult } from './scoring.types.ts';

const INVALID_FALLBACK = '—';

const scoreFmtVi = new Intl.NumberFormat('vi-VN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const scoreFmtEn = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const msFmtVi = new Intl.NumberFormat('vi-VN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
const msFmtEn = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const secFmtVi = new Intl.NumberFormat('vi-VN', {
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
});
const secFmtEn = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
});

const intFmtVi = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 0,
});
const intFmtEn = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
});

export type FormatLocale = 'vi' | 'en';

function getScoreFmt(locale: FormatLocale = 'vi') {
  return locale === 'en' ? scoreFmtEn : scoreFmtVi;
}
function getMsFmt(locale: FormatLocale = 'vi') {
  return locale === 'en' ? msFmtEn : msFmtVi;
}
function getSecFmt(locale: FormatLocale = 'vi') {
  return locale === 'en' ? secFmtEn : secFmtVi;
}
function getIntFmt(locale: FormatLocale = 'vi') {
  return locale === 'en' ? intFmtEn : intFmtVi;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

/**
 * Formats a score value in [0, 100] using vi-VN conventions (2 decimal places).
 * When `rawError` is supplied, only `rawError === 0` can display 100,00%;
 * any positive `rawError` caps the displayed score at 99,99%.
 */
export function formatScore(
  scoreValue: number,
  rawError?: number,
  options?: ScoreFormatOptions & { readonly locale?: FormatLocale }
): string {
  const includePercent = options?.includePercent !== false;
  const locale = options?.locale ?? 'vi';

  if (!isFiniteNumber(scoreValue) || scoreValue < 0 || scoreValue > 100) {
    return INVALID_FALLBACK;
  }

  if (rawError !== undefined && (!isFiniteNumber(rawError) || rawError < 0)) {
    return INVALID_FALLBACK;
  }

  let normalizedScore = normalizeZero(scoreValue);

  if (rawError !== undefined) {
    normalizedScore = rawError === 0 ? 100 : Math.min(99.99, normalizedScore);
  } else if (normalizedScore < 100 && normalizedScore >= 99.995) {
    normalizedScore = 99.99;
  }

  normalizedScore = normalizeZero(normalizedScore);
  return getScoreFmt(locale).format(normalizedScore) + (includePercent ? '%' : '');
}

/**
 * Formats a non-negative percentage error using vi-VN or en-US conventions.
 */
export function formatPercentError(percentValue: number, locale: FormatLocale = 'vi'): string {
  if (!isFiniteNumber(percentValue) || percentValue < 0) {
    return INVALID_FALLBACK;
  }
  if (percentValue === 0) {
    return locale === 'en' ? '0.00%' : '0,00%';
  }
  if (percentValue < 0.01) {
    return locale === 'en' ? '< 0.01%' : '< 0,01%';
  }
  return getScoreFmt(locale).format(percentValue) + '%';
}

/**
 * Formats a non-negative percentage-point magnitude using vi-VN or en-US conventions.
 * Tiny positive values (< 0.01) return `'< 0,01'` / `'< 0.01'` instead of rounding down to 0.
 */
export function formatPercentagePoints(pointsValue: number, locale: FormatLocale = 'vi'): string {
  if (!isFiniteNumber(pointsValue) || pointsValue < 0) {
    return INVALID_FALLBACK;
  }
  const normalized = normalizeZero(pointsValue);
  if (normalized === 0) {
    return locale === 'en' ? '0.00' : '0,00';
  }
  if (normalized < 0.01) {
    return locale === 'en' ? '< 0.01' : '< 0,01';
  }
  return getScoreFmt(locale).format(normalized);
}

/**
 * Formats a non-negative millisecond duration/error using vi-VN or en-US conventions.
 */
export function formatMilliseconds(msValue: number, locale: FormatLocale = 'vi'): string {
  if (!isFiniteNumber(msValue) || msValue < 0) {
    return INVALID_FALLBACK;
  }
  if (msValue === 0) {
    return '0 ms';
  }
  if (msValue < 0.01) {
    return locale === 'en' ? '< 0.01 ms' : '< 0,01 ms';
  }
  return getMsFmt(locale).format(msValue) + ' ms';
}

/**
 * Formats a non-negative seconds value to 3 decimal places using vi-VN or en-US conventions.
 * Prefixes `≈ ` when a non-zero `rawErrorMs` rounds to `10,000` / `10.000`.
 */
export function formatSeconds(
  secondsValue: number,
  rawErrorMs?: number,
  locale: FormatLocale = 'vi'
): string {
  if (!isFiniteNumber(secondsValue) || secondsValue < 0) {
    return INVALID_FALLBACK;
  }
  if (rawErrorMs !== undefined && !isFiniteNumber(rawErrorMs)) {
    return INVALID_FALLBACK;
  }

  const seconds = normalizeZero(secondsValue);
  const formatted = getSecFmt(locale).format(seconds);
  const exactTen = locale === 'en' ? '10.000' : '10,000';

  if (rawErrorMs !== undefined && rawErrorMs !== 0 && formatted === exactTen) {
    return '≈ ' + formatted + ' s';
  }

  return formatted + ' s';
}

/**
 * Formats signed timing deviation in milliseconds for the 10-second game.
 */
export function formatTimeDeviation(deltaMs: number, locale: FormatLocale = 'vi'): string {
  if (!isFiniteNumber(deltaMs)) {
    return INVALID_FALLBACK;
  }
  if (deltaMs === 0) {
    return locale === 'en' ? 'Exactly 10 seconds.' : 'Chính xác 10 giây.';
  }
  if (locale === 'en') {
    return (deltaMs < 0 ? 'Early ' : 'Late ') + formatMilliseconds(Math.abs(deltaMs), 'en');
  }
  return (deltaMs < 0 ? 'Sớm ' : 'Muộn ') + formatMilliseconds(Math.abs(deltaMs), 'vi');
}

/**
 * Formats a signed integer-rounded unit count using vi-VN or en-US conventions.
 */
export function formatSignedUnit(value: number, locale: FormatLocale = 'vi'): string {
  if (!isFiniteNumber(value)) {
    return INVALID_FALLBACK;
  }
  return getIntFmt(locale).format(normalizeZero(value));
}

/**
 * Formats a `ScoreResult` object after validating its invariants at runtime.
 * Rejects malformed or contradictory perfect-score states with `'—'`.
 */
export function formatScoreResult(
  result: ScoreResult,
  options?: ScoreFormatOptions & { readonly locale?: FormatLocale }
): string {
  if (result === null || typeof result !== 'object' || Array.isArray(result)) {
    return INVALID_FALLBACK;
  }

  const { rawError, scale, normalizedError, score, isPerfect } = result;

  if (
    !isFiniteNumber(rawError) ||
    rawError < 0 ||
    !isFiniteNumber(scale) ||
    scale <= 0 ||
    !isFiniteNumber(normalizedError) ||
    normalizedError < 0 ||
    !isFiniteNumber(score) ||
    score < 0 ||
    score > 100 ||
    typeof isPerfect !== 'boolean'
  ) {
    return INVALID_FALLBACK;
  }

  const isZeroRawError = rawError === 0;
  if (isPerfect !== isZeroRawError) {
    return INVALID_FALLBACK;
  }
  if (isPerfect && score !== 100) {
    return INVALID_FALLBACK;
  }
  if (isPerfect && normalizedError !== 0) {
    return INVALID_FALLBACK;
  }
  if (!isPerfect && score === 100) {
    return INVALID_FALLBACK;
  }

  return formatScore(score, rawError, options);
}
