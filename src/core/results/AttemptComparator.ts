import { formatScoreResult } from '../scoring/index.ts';
import { isGameResult } from './GameResult.ts';
import { areResultsComparable, compareGameResults } from './RecordComparator.ts';
import type { GameResult } from './result.types.ts';

export type PreviousAttemptComparisonState =
  | 'NO_PREVIOUS'
  | 'IMPROVED'
  | 'REGRESSED'
  | 'UNCHANGED'
  | 'NOT_COMPARABLE';

export interface PreviousAttemptSelectionOptions {
  /**
   * Whether `current` has already been inserted into `history`.
   * Defaults to `true` for callers reading live persisted history after completion.
   * When `false`, identical-looking historical records are preserved as distinct attempts.
   */
  readonly alreadyPersisted?: boolean;
  /**
   * Explicit index of `current` inside `history` when known by the caller.
   */
  readonly currentIndex?: number;
}

export interface PreviousAttemptComparison {
  readonly state: PreviousAttemptComparisonState;
  readonly current: GameResult | null;
  readonly previous: GameResult | null;
  readonly sameScale: boolean;
  /** `previous.rawError - current.rawError` when `sameScale === true` (positive = improved). */
  readonly rawErrorDelta: number | null;
  /** `previous.normalizedError - current.normalizedError` (positive = improved). */
  readonly normalizedErrorDelta: number | null;
  /** `current.score - previous.score` in percentage points (positive = improved). */
  readonly scorePointsDelta: number | null;
  readonly displayedScoreTied: boolean;
  readonly exactTie: boolean;
  readonly bothClampedToZero: boolean;
  readonly previousErrorExceededScale: boolean;
}

export interface ComparisonMessage {
  readonly state: Exclude<PreviousAttemptComparisonState, 'NO_PREVIOUS' | 'NOT_COMPARABLE'>;
  readonly symbol: '▲' | '▼' | '=';
  readonly text: string;
  readonly comparison: PreviousAttemptComparison;
}

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function deepJsonEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) {
    return true;
  }
  if (a === null || b === null || typeof a !== typeof b) {
    return false;
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
      return false;
    }
    for (let i = 0; i < a.length; i += 1) {
      if (!deepJsonEqual(a[i], b[i])) {
        return false;
      }
    }
    return true;
  }
  if (isPlainRecord(a) && isPlainRecord(b)) {
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length) {
      return false;
    }
    for (const key of keysA) {
      if (!Object.prototype.hasOwnProperty.call(b, key)) {
        return false;
      }
      if (!deepJsonEqual(a[key], b[key])) {
        return false;
      }
    }
    return true;
  }
  return false;
}

/**
 * Checks whether two validated `GameResult` records hold identical canonical data
 * (including metadata, seed, timestamp, and scoring fields). Used only to avoid
 * conflating cloned copies of the same persisted record while keeping distinct
 * attempts separate when unpersisted or at different history indices.
 */
export function areResultsCanonicallyEqual(
  a: GameResult | null | undefined,
  b: GameResult | null | undefined,
): boolean {
  if (!a || !b) {
    return false;
  }
  if (a === b) {
    return true;
  }
  if (!isGameResult(a) || !isGameResult(b)) {
    return false;
  }
  return (
    a.gameId === b.gameId &&
    a.rulesVersion === b.rulesVersion &&
    a.scoringVersion === b.scoringVersion &&
    a.difficulty === b.difficulty &&
    a.inputType === b.inputType &&
    a.unit === b.unit &&
    a.rawError === b.rawError &&
    a.scale === b.scale &&
    a.normalizedError === b.normalizedError &&
    a.score === b.score &&
    a.isPerfect === b.isPerfect &&
    a.playedAt === b.playedAt &&
    a.seed === b.seed &&
    a.summaryText === b.summaryText &&
    deepJsonEqual(a.meta, b.meta)
  );
}

/**
 * Selects the immediately preceding valid completed attempt within the same
 * compatible `RecordGroup`. Never returns `current` itself and never throws
 * on malformed history entries.
 *
 * Persistence order matches `StorageAdapter`: newest-first by `playedAt`, and
 * when timestamps collide, newly inserted entries precede older entries.
 */
export function selectPreviousValidAttempt(
  current: GameResult | null | undefined,
  history: readonly unknown[],
  options: PreviousAttemptSelectionOptions = {},
): GameResult | null {
  if (!current || !isGameResult(current) || !Array.isArray(history)) {
    return null;
  }

  const alreadyPersisted = options.alreadyPersisted ?? true;
  const explicitIndex =
    typeof options.currentIndex === 'number' &&
    Number.isInteger(options.currentIndex) &&
    options.currentIndex >= 0
      ? options.currentIndex
      : -1;

  // Build indexed valid compatible candidates so we preserve exact relative order
  // for entries sharing the same timestamp (ES2019+ stable sort).
  const indexed: Array<{
    readonly entry: GameResult;
    readonly originalIndex: number;
    readonly timestampMs: number;
  }> = [];

  for (let i = 0; i < history.length; i += 1) {
    if (i === explicitIndex) {
      continue;
    }
    const candidate = history[i];
    if (candidate === current) {
      continue;
    }
    if (!isGameResult(candidate)) {
      continue;
    }
    if (!areResultsComparable(current, candidate)) {
      continue;
    }
    const timestampMs = Date.parse(candidate.playedAt);
    if (!Number.isFinite(timestampMs)) {
      continue;
    }
    indexed.push({ entry: candidate, originalIndex: i, timestampMs });
  }

  if (indexed.length === 0) {
    return null;
  }

  indexed.sort((a, b) => {
    if (b.timestampMs !== a.timestampMs) {
      return b.timestampMs - a.timestampMs;
    }
    return a.originalIndex - b.originalIndex;
  });

  // If `current` is already persisted in `history` and wasn't excluded by reference
  // or explicit index (e.g. defensive cloning from `StorageAdapter.getHistory()`),
  // exclude the single newest matching clone while leaving any other equal record.
  const exactRefAlreadyExcluded =
    explicitIndex >= 0 || history.some((item) => item === current);

  let skippedMatchingClone = false;
  for (const item of indexed) {
    if (
      alreadyPersisted &&
      !exactRefAlreadyExcluded &&
      !skippedMatchingClone &&
      areResultsCanonicallyEqual(item.entry, current)
    ) {
      skippedMatchingClone = true;
      continue;
    }
    return item.entry;
  }

  return null;
}

function makeNonComparableResult(
  state: 'NO_PREVIOUS' | 'NOT_COMPARABLE',
  current: GameResult | null,
  previous: GameResult | null,
): PreviousAttemptComparison {
  return Object.freeze({
    state,
    current,
    previous,
    sameScale: false,
    rawErrorDelta: null,
    normalizedErrorDelta: null,
    scorePointsDelta: null,
    displayedScoreTied: false,
    exactTie: false,
    bothClampedToZero: false,
    previousErrorExceededScale: false,
  });
}

/**
 * Computes pure, structured numerical comparison metrics between `current`
 * and `previous` without producing presentation strings or parsing formatted text.
 * Never throws on malformed or incompatible inputs.
 */
export function comparePreviousAttempt(
  current: GameResult | null | undefined,
  previous: GameResult | null | undefined,
): PreviousAttemptComparison {
  if (!current || !isGameResult(current)) {
    return makeNonComparableResult('NOT_COMPARABLE', null, null);
  }
  if (previous === null || previous === undefined) {
    return makeNonComparableResult('NO_PREVIOUS', current, null);
  }
  if (!isGameResult(previous)) {
    return makeNonComparableResult('NOT_COMPARABLE', current, null);
  }
  if (!areResultsComparable(current, previous)) {
    return makeNonComparableResult('NOT_COMPARABLE', current, previous);
  }

  const comparison = compareGameResults(current, previous);
  if (comparison === 'incompatible') {
    return makeNonComparableResult('NOT_COMPARABLE', current, previous);
  }

  const sameScale = current.scale === previous.scale;
  const rawErrorDelta = sameScale
    ? normalizeZero(previous.rawError - current.rawError)
    : null;
  const normalizedErrorDelta = normalizeZero(
    previous.normalizedError - current.normalizedError,
  );
  const scorePointsDelta = normalizeZero(current.score - previous.score);
  const displayedCurrent = formatScoreResult(current);
  const displayedPrevious = formatScoreResult(previous);
  const displayedScoreTied =
    displayedCurrent !== '—' &&
    displayedPrevious !== '—' &&
    displayedCurrent === displayedPrevious;

  if (
    (rawErrorDelta !== null && !Number.isFinite(rawErrorDelta)) ||
    !Number.isFinite(normalizedErrorDelta) ||
    !Number.isFinite(scorePointsDelta)
  ) {
    return makeNonComparableResult('NOT_COMPARABLE', current, previous);
  }

  const state: PreviousAttemptComparisonState =
    comparison === 'better'
      ? 'IMPROVED'
      : comparison === 'worse'
        ? 'REGRESSED'
        : 'UNCHANGED';

  return Object.freeze({
    state,
    current,
    previous,
    sameScale,
    rawErrorDelta,
    normalizedErrorDelta,
    scorePointsDelta,
    displayedScoreTied,
    exactTie: comparison === 'equal',
    bothClampedToZero: current.score === 0 && previous.score === 0,
    previousErrorExceededScale: previous.normalizedError > 1,
  });
}
