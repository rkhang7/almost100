import { calculateScore } from '../scoring/index.ts';
import {
  INPUT_TYPES,
  type GameResult,
  type GameResultInput,
  type GameResultMeta,
  type GameResultSeed,
  type InputType,
} from './result.types.ts';

const SUPPORTED_SCORING_VERSION = 1;
const CANONICAL_UTC_ISO_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const INPUT_TYPE_SET: ReadonlySet<string> = new Set(INPUT_TYPES);

/**
 * Checks whether a value is a plain object (`Object.prototype` or `null` prototype).
 */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Validates non-empty, already-trimmed string identifiers (`gameId`, `difficulty`, `unit`).
 */
function validateIdentifier(value: unknown, fieldName: string): string {
  if (typeof value !== 'string') {
    throw new TypeError(`${fieldName} must be a string`);
  }
  if (value.length === 0 || value.trim() !== value) {
    throw new RangeError(`${fieldName} must be a non-empty trimmed string`);
  }
  return value;
}

/**
 * Validates positive safe integer version numbers (`>= 1`).
 */
function validatePositiveSafeInteger(value: unknown, fieldName: string): number {
  if (typeof value !== 'number') {
    throw new TypeError(`${fieldName} must be a number`);
  }
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new RangeError(`${fieldName} must be a positive safe integer`);
  }
  return value;
}

/**
 * Validates `scoringVersion` and ensures it matches an implemented scoring calculator version.
 */
function validateScoringVersion(value: unknown): number {
  const version = validatePositiveSafeInteger(value, 'scoringVersion');
  if (version !== SUPPORTED_SCORING_VERSION) {
    throw new RangeError(`Unsupported scoringVersion: ${version}`);
  }
  return version;
}

/**
 * Validates `inputType` against the supported `INPUT_TYPES` union.
 */
function validateInputType(value: unknown): InputType {
  if (typeof value !== 'string') {
    throw new TypeError('inputType must be a string');
  }
  if (!INPUT_TYPE_SET.has(value)) {
    throw new RangeError(`Unsupported inputType: ${value}`);
  }
  return value as InputType;
}

/**
 * Validates `playedAt` as a canonical UTC ISO 8601 timestamp matching `Date.prototype.toISOString()`.
 */
function validatePlayedAt(value: unknown): string {
  if (typeof value !== 'string') {
    throw new TypeError('playedAt must be a string');
  }
  if (!CANONICAL_UTC_ISO_PATTERN.test(value)) {
    throw new RangeError('playedAt must be a canonical UTC ISO 8601 timestamp');
  }
  const timestampMs = Date.parse(value);
  if (!Number.isFinite(timestampMs) || new Date(timestampMs).toISOString() !== value) {
    throw new RangeError('playedAt must represent a valid calendar UTC timestamp');
  }
  return value;
}

/**
 * Validates optional `seed` (`string` must be non-empty trimmed; `number` must be finite).
 */
function validateSeed(value: unknown): GameResultSeed | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value === 'string') {
    if (value.length === 0 || value.trim() !== value) {
      throw new RangeError('seed string must be non-empty and trimmed');
    }
    return value;
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new RangeError('seed number must be finite');
    }
    return value === 0 ? 0 : value;
  }
  throw new TypeError('seed must be a string, finite number, or undefined');
}

/**
 * Validates `summaryText` as a string.
 */
function validateSummaryText(value: unknown): string {
  if (typeof value !== 'string') {
    throw new TypeError('summaryText must be a string');
  }
  return value;
}

/**
 * Recursively validates and deep-clones JSON-compatible metadata values,
 * rejecting cyclic graphs, non-finite numbers, and unsupported JS types.
 */
function cloneJsonValue(value: unknown, ancestors: Set<object>): unknown {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new RangeError('meta numbers must be finite');
    }
    return value === 0 ? 0 : value;
  }
  if (Array.isArray(value)) {
    if (ancestors.has(value)) {
      throw new TypeError('meta must not contain cyclic references');
    }
    ancestors.add(value);
    try {
      const cloned: unknown[] = [];
      for (let i = 0; i < value.length; i += 1) {
        if (!Object.prototype.hasOwnProperty.call(value, i)) {
          throw new TypeError('meta arrays must not be sparse');
        }
        cloned.push(cloneJsonValue(value[i], ancestors));
      }
      return cloned;
    } finally {
      ancestors.delete(value);
    }
  }
  if (isPlainObject(value)) {
    if (ancestors.has(value)) {
      throw new TypeError('meta must not contain cyclic references');
    }
    ancestors.add(value);
    try {
      const cloned: Record<string, unknown> = {};
      for (const key of Object.keys(value)) {
        Object.defineProperty(cloned, key, {
          value: cloneJsonValue(value[key], ancestors),
          writable: true,
          enumerable: true,
          configurable: true,
        });
      }
      return cloned;
    } finally {
      ancestors.delete(value);
    }
  }
  throw new TypeError('meta must contain only JSON-compatible plain values');
}

/**
 * Validates and deep-clones optional `meta` as a JSON-compatible plain object.
 */
function cloneAndValidateMeta(value: unknown): GameResultMeta | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!isPlainObject(value)) {
    throw new TypeError('meta must be a plain object when provided');
  }
  const cloned = cloneJsonValue(value, new Set<object>());
  if (!isPlainObject(cloned)) {
    throw new TypeError('meta must clone to a plain object');
  }
  return cloned;
}

/**
 * Creates a validated, completed `GameResult` from caller input without mutating
 * caller-owned objects or trusting externally supplied calculated score fields.
 */
export function createGameResult(input: GameResultInput): GameResult {
  if (!isPlainObject(input)) {
    throw new TypeError('GameResultInput must be a plain object');
  }

  const rawInput: Record<string, unknown> = input;
  if (Object.hasOwn(rawInput, 'status')) {
    if (typeof rawInput.status !== 'string') {
      throw new TypeError('status must be a string when supplied');
    }
    if (rawInput.status !== 'completed') {
      throw new RangeError('Only completed game rounds can become GameResult records');
    }
  }

  const gameId = validateIdentifier(rawInput.gameId, 'gameId');
  const rulesVersion = validatePositiveSafeInteger(rawInput.rulesVersion, 'rulesVersion');
  const scoringVersion = validateScoringVersion(rawInput.scoringVersion);
  const difficulty = validateIdentifier(rawInput.difficulty, 'difficulty');
  const inputType = validateInputType(rawInput.inputType);
  const unit = validateIdentifier(rawInput.unit, 'unit');
  const playedAt = validatePlayedAt(rawInput.playedAt);
  const seed = validateSeed(rawInput.seed);
  const summaryText = validateSummaryText(rawInput.summaryText);
  const meta = cloneAndValidateMeta(rawInput.meta);

  const scoreResult = calculateScore({
    rawError: input.rawError,
    scale: input.scale,
  });

  const baseResult: GameResult = {
    gameId,
    rulesVersion,
    scoringVersion,
    difficulty,
    inputType,
    rawError: scoreResult.rawError,
    normalizedError: scoreResult.normalizedError,
    scale: scoreResult.scale,
    score: scoreResult.score,
    isPerfect: scoreResult.isPerfect,
    unit,
    playedAt,
    summaryText,
    status: 'completed',
  };

  if (seed !== undefined && meta !== undefined) {
    return { ...baseResult, seed, meta };
  }
  if (seed !== undefined) {
    return { ...baseResult, seed };
  }
  if (meta !== undefined) {
    return { ...baseResult, meta };
  }
  return baseResult;
}

/**
 * Runtime type guard that verifies whether an arbitrary value is a valid,
 * internally consistent completed `GameResult`. Never throws on malformed input.
 */
export function isGameResult(value: unknown): value is GameResult {
  try {
    if (!isPlainObject(value)) {
      return false;
    }

    if (!Object.hasOwn(value, 'status') || value.status !== 'completed') {
      return false;
    }

    validateIdentifier(value.gameId, 'gameId');
    validatePositiveSafeInteger(value.rulesVersion, 'rulesVersion');
    validateScoringVersion(value.scoringVersion);
    validateIdentifier(value.difficulty, 'difficulty');
    validateInputType(value.inputType);
    validateIdentifier(value.unit, 'unit');
    validatePlayedAt(value.playedAt);
    validateSeed(value.seed);
    validateSummaryText(value.summaryText);
    cloneAndValidateMeta(value.meta);

    if (
      typeof value.rawError !== 'number' ||
      typeof value.scale !== 'number' ||
      typeof value.normalizedError !== 'number' ||
      typeof value.score !== 'number' ||
      typeof value.isPerfect !== 'boolean'
    ) {
      return false;
    }

    if (
      !Number.isFinite(value.rawError) ||
      !Number.isFinite(value.scale) ||
      !Number.isFinite(value.normalizedError) ||
      !Number.isFinite(value.score)
    ) {
      return false;
    }

    const expected = calculateScore({
      rawError: value.rawError,
      scale: value.scale,
    });

    if (
      value.rawError !== expected.rawError ||
      value.scale !== expected.scale ||
      value.normalizedError !== expected.normalizedError ||
      value.score !== expected.score ||
      value.isPerfect !== expected.isPerfect
    ) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}
