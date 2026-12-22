import { isGameResult } from './GameResult.ts';
import type {
  GameResult,
  RecordComparison,
  RecordDecision,
  RecordGroup,
} from './result.types.ts';

interface Binary64Parts {
  readonly mantissa: bigint;
  readonly exponent: number;
}

const FLOAT64_FRACTION_MASK = (1n << 52n) - 1n;
const FLOAT64_IMPLICIT_BIT = 1n << 52n;

/**
 * Decomposes a strictly positive finite IEEE 754 binary64 number into an exact
 * integer mantissa and base-2 exponent such that `value === Number(mantissa) * 2**exponent`.
 */
function decomposePositiveFloat64(value: number): Binary64Parts {
  const buffer = new ArrayBuffer(8);
  const view = new DataView(buffer);
  view.setFloat64(0, value, false);
  const bits = view.getBigUint64(0, false);

  const biasedExponent = Number((bits >> 52n) & 0x7ffn);
  const fraction = bits & FLOAT64_FRACTION_MASK;

  if (biasedExponent === 0) {
    return {
      mantissa: fraction,
      exponent: -1074,
    };
  }

  return {
    mantissa: FLOAT64_IMPLICIT_BIT | fraction,
    exponent: biasedExponent - 1075,
  };
}

/**
 * Compares `numA / denA` against `numB / denB` for strictly positive finite binary64
 * numbers using exact BigInt cross-multiplication on decomposed mantissas and exponents.
 * Avoids floating-point overflow, underflow, and rounding collisions.
 *
 * Returns `-1` if `numA / denA < numB / denB`, `1` if `>`, and `0` if exact equality.
 */
function compareExactPositiveRatios(
  numA: number,
  denA: number,
  numB: number,
  denB: number,
): -1 | 0 | 1 {
  const aNum = decomposePositiveFloat64(numA);
  const aDen = decomposePositiveFloat64(denA);
  const bNum = decomposePositiveFloat64(numB);
  const bDen = decomposePositiveFloat64(denB);

  const lhsMantissa = aNum.mantissa * bDen.mantissa;
  const lhsExponent = aNum.exponent + bDen.exponent;

  const rhsMantissa = bNum.mantissa * aDen.mantissa;
  const rhsExponent = bNum.exponent + aDen.exponent;

  let lhs = lhsMantissa;
  let rhs = rhsMantissa;

  if (lhsExponent > rhsExponent) {
    lhs <<= BigInt(lhsExponent - rhsExponent);
  } else if (rhsExponent > lhsExponent) {
    rhs <<= BigInt(rhsExponent - lhsExponent);
  }

  if (lhs < rhs) {
    return -1;
  }
  if (lhs > rhs) {
    return 1;
  }
  return 0;
}

/**
 * Asserts at runtime that a value is a valid `GameResult`.
 */
function assertValidGameResult(value: unknown, label: string): asserts value is GameResult {
  if (!isGameResult(value)) {
    throw new TypeError(`${label} must be a valid completed GameResult`);
  }
}

/**
 * Extracts the record compatibility group key from a validated `GameResult`.
 */
export function getRecordGroup(result: GameResult): RecordGroup {
  assertValidGameResult(result, 'result');
  return {
    gameId: result.gameId,
    rulesVersion: result.rulesVersion,
    scoringVersion: result.scoringVersion,
    difficulty: result.difficulty,
    inputType: result.inputType,
    unit: result.unit,
  };
}

/**
 * Determines whether two valid `GameResult` records belong to the same
 * compatibility group (`gameId`, `rulesVersion`, `scoringVersion`, `difficulty`,
 * `inputType`, `unit`). Different timestamps, seeds, and scales remain comparable.
 */
export function areResultsComparable(a: GameResult, b: GameResult): boolean {
  assertValidGameResult(a, 'a');
  assertValidGameResult(b, 'b');

  return (
    a.gameId === b.gameId &&
    a.rulesVersion === b.rulesVersion &&
    a.scoringVersion === b.scoringVersion &&
    a.difficulty === b.difficulty &&
    a.inputType === b.inputType &&
    a.unit === b.unit
  );
}

/**
 * Compares `candidate` against `current`.
 *
 * Comparison direction:
 * - `'better'` means `candidate` achieved a strictly better performance than `current`.
 * - `'worse'` means `candidate` achieved a strictly worse performance than `current`.
 * - `'equal'` means both achieved identical performance.
 * - `'incompatible'` means the two results do not share a compatible `RecordGroup`.
 */
export function compareGameResults(
  candidate: GameResult,
  current: GameResult,
): RecordComparison {
  assertValidGameResult(candidate, 'candidate');
  assertValidGameResult(current, 'current');

  if (!areResultsComparable(candidate, current)) {
    return 'incompatible';
  }

  if (candidate.isPerfect && current.isPerfect) {
    return 'equal';
  }
  if (candidate.isPerfect) {
    return 'better';
  }
  if (current.isPerfect) {
    return 'worse';
  }

  if (candidate.scale === current.scale) {
    if (candidate.rawError < current.rawError) {
      return 'better';
    }
    if (candidate.rawError > current.rawError) {
      return 'worse';
    }
    return 'equal';
  }

  if (candidate.normalizedError < current.normalizedError) {
    return 'better';
  }
  if (candidate.normalizedError > current.normalizedError) {
    return 'worse';
  }

  // Fallback for floating-point underflow or rounding collisions across differing scales.
  const exactOrder = compareExactPositiveRatios(
    candidate.rawError,
    candidate.scale,
    current.rawError,
    current.scale,
  );
  if (exactOrder < 0) {
    return 'better';
  }
  if (exactOrder > 0) {
    return 'worse';
  }
  return 'equal';
}

/**
 * Evaluates whether `candidate` sets or improves the personal best compared to `currentBest`.
 * Equal performances and incompatible results retain `currentBest` without replacing it.
 */
export function evaluateRecord(
  candidate: GameResult,
  currentBest: GameResult | null,
): RecordDecision {
  assertValidGameResult(candidate, 'candidate');

  if (currentBest === null) {
    return {
      isNewRecord: true,
      reason: 'first-record',
      best: candidate,
    };
  }

  assertValidGameResult(currentBest, 'currentBest');

  const comparison = compareGameResults(candidate, currentBest);
  switch (comparison) {
    case 'better':
      return {
        isNewRecord: true,
        reason: 'improved',
        best: candidate,
      };
    case 'equal':
      return {
        isNewRecord: false,
        reason: 'equal',
        best: currentBest,
      };
    case 'worse':
      return {
        isNewRecord: false,
        reason: 'worse',
        best: currentBest,
      };
    case 'incompatible':
      return {
        isNewRecord: false,
        reason: 'incompatible',
        best: currentBest,
      };
  }
}
