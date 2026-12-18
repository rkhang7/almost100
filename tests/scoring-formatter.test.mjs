import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateScore,
  formatScore,
  formatPercentError,
  formatMilliseconds,
  formatSeconds,
  formatTimeDeviation,
  formatSignedUnit,
  formatScoreResult,
} from '../src/core/scoring/index.ts';

test('FMT-01: formatScore formats exact perfect score with rawError 0 as 100,00%', () => {
  assert.equal(formatScore(100, 0), '100,00%');
});

test('FMT-02: formatScore supports includePercent: false', () => {
  assert.equal(formatScore(100, 0, { includePercent: false }), '100,00');
  assert.equal(formatScore(98.12, 1.88, { includePercent: false }), '98,12');
  assert.equal(formatScore(0, 100, { includePercent: false }), '0,00');
});

test('FMT-03: formatScore prevents 100,00% for tiny positive rawError', () => {
  assert.equal(formatScore(100, 0.000001), '99,99%');
  assert.equal(formatScore(99.999, 0.00001), '99,99%');
  assert.equal(formatScore(99.995, 0.00005), '99,99%');
});

test('FMT-04: formatScore prevents 100,00% for Number.MIN_VALUE rawError', () => {
  assert.equal(formatScore(100, Number.MIN_VALUE), '99,99%');
});

test('FMT-05: formatScore preserves legacy rounding guard when rawError is omitted', () => {
  assert.equal(formatScore(100), '100,00%');
  assert.equal(formatScore(99.995), '99,99%');
  assert.equal(formatScore(99.999), '99,99%');
  assert.equal(formatScore(98.123), '98,12%');
});

test('FMT-06: formatScore normalizes negative zero', () => {
  assert.equal(formatScore(-0, -0), '100,00%');
  assert.equal(formatScore(-0, 1), '0,00%');
  assert.equal(formatScore(-0), '0,00%');
});

test('FMT-07: formatScore rejects NaN and +/-Infinity with fallback', () => {
  assert.equal(formatScore(NaN), '—');
  assert.equal(formatScore(NaN, 0), '—');
  assert.equal(formatScore(99, NaN), '—');
  assert.equal(formatScore(Infinity), '—');
  assert.equal(formatScore(-Infinity), '—');
  assert.equal(formatScore(99, Infinity), '—');
  assert.equal(formatScore(99, -Infinity), '—');
});

test('FMT-08: formatScore rejects scores outside [0, 100] and negative rawError', () => {
  assert.equal(formatScore(-0.0001), '—');
  assert.equal(formatScore(-Number.MIN_VALUE), '—');
  assert.equal(formatScore(100.0001), '—');
  assert.equal(formatScore(101, 0), '—');
  assert.equal(formatScore(99, -1), '—');
});

test('FMT-09: formatScore rejects null, undefined, and invalid primitive types', () => {
  assert.equal(formatScore(null), '—');
  assert.equal(formatScore(undefined), '—');
  assert.equal(formatScore('100'), '—');
  assert.equal(formatScore(true), '—');
  assert.equal(formatScore(95, '0'), '—');
  assert.equal(formatScore(95, null), '—');
});

test('FMT-10: formatPercentError formats zero, sub-threshold, and normal values in vi-VN', () => {
  assert.equal(formatPercentError(0), '0,00%');
  assert.equal(formatPercentError(-0), '0,00%');
  assert.equal(formatPercentError(0.001), '< 0,01%');
  assert.equal(formatPercentError(0.009), '< 0,01%');
  assert.equal(formatPercentError(0.01), '0,01%');
  assert.equal(formatPercentError(1.234), '1,23%');
  assert.equal(formatPercentError(1.235), '1,24%');
});

test('FMT-11: formatPercentError rejects invalid inputs', () => {
  assert.equal(formatPercentError(NaN), '—');
  assert.equal(formatPercentError(Infinity), '—');
  assert.equal(formatPercentError(-Infinity), '—');
  assert.equal(formatPercentError(-1), '—');
  assert.equal(formatPercentError(null), '—');
  assert.equal(formatPercentError(undefined), '—');
  assert.equal(formatPercentError('0.5'), '—');
});

test('FMT-12: formatMilliseconds formats thresholds and Vietnamese decimals/grouping', () => {
  assert.equal(formatMilliseconds(0), '0 ms');
  assert.equal(formatMilliseconds(-0), '0 ms');
  assert.equal(formatMilliseconds(0.001), '< 0,01 ms');
  assert.equal(formatMilliseconds(0.009), '< 0,01 ms');
  assert.equal(formatMilliseconds(0.01), '0,01 ms');
  assert.equal(formatMilliseconds(1), '1 ms');
  assert.equal(formatMilliseconds(37), '37 ms');
  assert.equal(formatMilliseconds(37.125), '37,13 ms');
  assert.equal(formatMilliseconds(1500), '1.500 ms');
});

test('FMT-13: formatMilliseconds rejects invalid inputs', () => {
  assert.equal(formatMilliseconds(-1), '—');
  assert.equal(formatMilliseconds(-Number.MIN_VALUE), '—');
  assert.equal(formatMilliseconds(NaN), '—');
  assert.equal(formatMilliseconds(Infinity), '—');
  assert.equal(formatMilliseconds(-Infinity), '—');
  assert.equal(formatMilliseconds(null), '—');
  assert.equal(formatMilliseconds(undefined), '—');
  assert.equal(formatMilliseconds('37'), '—');
});

test('FMT-14: formatSeconds formats 3 decimal places with comma separator', () => {
  assert.equal(formatSeconds(0), '0,000 s');
  assert.equal(formatSeconds(-0, 0), '0,000 s');
  assert.equal(formatSeconds(9.963), '9,963 s');
  assert.equal(formatSeconds(10), '10,000 s');
  assert.equal(formatSeconds(10, 0), '10,000 s');
  assert.equal(formatSeconds(10.037, 37), '10,037 s');
});

test('FMT-15: formatSeconds prefixes approximate marker when non-zero error rounds to 10,000 s', () => {
  assert.equal(formatSeconds(10.0004, 0.4), '≈ 10,000 s');
  assert.equal(formatSeconds(9.9999, -0.1), '≈ 10,000 s');
  assert.equal(formatSeconds(10, Number.MIN_VALUE), '≈ 10,000 s');
  assert.equal(formatSeconds(10.001, 1), '10,001 s');
});

test('FMT-16: formatSeconds rejects invalid inputs', () => {
  assert.equal(formatSeconds(-0.1), '—');
  assert.equal(formatSeconds(NaN, 0), '—');
  assert.equal(formatSeconds(10, NaN), '—');
  assert.equal(formatSeconds(Infinity), '—');
  assert.equal(formatSeconds(10, Infinity), '—');
  assert.equal(formatSeconds(10, -Infinity), '—');
  assert.equal(formatSeconds(null), '—');
  assert.equal(formatSeconds('10'), '—');
});

test('FMT-17: formatTimeDeviation formats exact, early, and late deviations', () => {
  assert.equal(formatTimeDeviation(0), 'Chính xác 10 giây.');
  assert.equal(formatTimeDeviation(-0), 'Chính xác 10 giây.');
  assert.equal(formatTimeDeviation(-37), 'Sớm 37 ms');
  assert.equal(formatTimeDeviation(37), 'Muộn 37 ms');
  assert.equal(formatTimeDeviation(-0.001), 'Sớm < 0,01 ms');
  assert.equal(formatTimeDeviation(0.001), 'Muộn < 0,01 ms');
  assert.equal(formatTimeDeviation(-37.125), 'Sớm 37,13 ms');
  assert.equal(formatTimeDeviation(37.125), 'Muộn 37,13 ms');
});

test('FMT-18: formatTimeDeviation rejects invalid inputs', () => {
  assert.equal(formatTimeDeviation(NaN), '—');
  assert.equal(formatTimeDeviation(Infinity), '—');
  assert.equal(formatTimeDeviation(-Infinity), '—');
  assert.equal(formatTimeDeviation(null), '—');
  assert.equal(formatTimeDeviation(undefined), '—');
  assert.equal(formatTimeDeviation('0'), '—');
});

test('FMT-19: formatSignedUnit handles positive, negative, zero, negative zero, and rounding', () => {
  assert.equal(formatSignedUnit(0), '0');
  assert.equal(formatSignedUnit(-0), '0');
  assert.equal(formatSignedUnit(42), '42');
  assert.equal(formatSignedUnit(-42), '-42');
  assert.equal(formatSignedUnit(1234), '1.234');
  assert.equal(formatSignedUnit(-1234), '-1.234');
  assert.equal(formatSignedUnit(12.4), '12');
  assert.equal(formatSignedUnit(12.6), '13');
  assert.equal(formatSignedUnit(-12.6), '-13');
});

test('FMT-20: formatSignedUnit rejects invalid inputs', () => {
  assert.equal(formatSignedUnit(NaN), '—');
  assert.equal(formatSignedUnit(Infinity), '—');
  assert.equal(formatSignedUnit(-Infinity), '—');
  assert.equal(formatSignedUnit(null), '—');
  assert.equal(formatSignedUnit(undefined), '—');
  assert.equal(formatSignedUnit('42'), '—');
});

test('FMT-21: formatScoreResult formats valid perfect ScoreResult', () => {
  const result = {
    rawError: 0,
    scale: 10000,
    normalizedError: 0,
    score: 100,
    isPerfect: true,
  };
  assert.equal(formatScoreResult(result), '100,00%');
  assert.equal(formatScoreResult(result, { includePercent: false }), '100,00');
});

test('FMT-22: formatScoreResult formats valid imperfect and zero-score ScoreResult', () => {
  const imperfect = {
    rawError: 37,
    scale: 10000,
    normalizedError: 0.0037,
    score: 99.63,
    isPerfect: false,
  };
  const zeroScore = {
    rawError: 500,
    scale: 250,
    normalizedError: 2,
    score: 0,
    isPerfect: false,
  };
  assert.equal(formatScoreResult(imperfect), '99,63%');
  assert.equal(formatScoreResult(zeroScore), '0,00%');
});

test('FMT-23: formatScoreResult accepts numeric underflow when isPerfect is false', () => {
  const underflowed = {
    rawError: Number.MIN_VALUE,
    scale: 10000,
    normalizedError: 0,
    score: 99.99,
    isPerfect: false,
  };
  assert.equal(formatScoreResult(underflowed), '99,99%');
});

test('FMT-24: formatScoreResult rejects positive rawError claiming isPerfect: true', () => {
  const contradictory = {
    rawError: 0.001,
    scale: 10000,
    normalizedError: 1e-7,
    score: 99.99,
    isPerfect: true,
  };
  assert.equal(formatScoreResult(contradictory), '—');
});

test('FMT-25: formatScoreResult rejects positive rawError with score 100 even when normalizedError is 0', () => {
  const contradictoryUnderflow = {
    rawError: Number.MIN_VALUE,
    scale: 10000,
    normalizedError: 0,
    score: 100,
    isPerfect: false,
  };
  const contradictoryPerfect = {
    rawError: Number.MIN_VALUE,
    scale: 10000,
    normalizedError: 0,
    score: 100,
    isPerfect: true,
  };
  assert.equal(formatScoreResult(contradictoryUnderflow), '—');
  assert.equal(formatScoreResult(contradictoryPerfect), '—');
});

test('FMT-26: formatScoreResult rejects rawError === 0 with isPerfect: false or score !== 100', () => {
  assert.equal(
    formatScoreResult({
      rawError: 0,
      scale: 100,
      normalizedError: 0,
      score: 100,
      isPerfect: false,
    }),
    '—'
  );
  assert.equal(
    formatScoreResult({
      rawError: 0,
      scale: 100,
      normalizedError: 0,
      score: 99.99,
      isPerfect: true,
    }),
    '—'
  );
});

test('FMT-27: formatScoreResult rejects non-perfect score === 100', () => {
  assert.equal(
    formatScoreResult({
      rawError: 1,
      scale: 100,
      normalizedError: 0.01,
      score: 100,
      isPerfect: false,
    }),
    '—'
  );
});

test('FMT-28: formatScoreResult rejects null, undefined, arrays, and primitives', () => {
  assert.equal(formatScoreResult(null), '—');
  assert.equal(formatScoreResult(undefined), '—');
  assert.equal(formatScoreResult([]), '—');
  assert.equal(formatScoreResult('100'), '—');
  assert.equal(formatScoreResult(100), '—');
});

test('FMT-29: formatScoreResult rejects missing or non-finite fields', () => {
  assert.equal(formatScoreResult({}), '—');
  assert.equal(
    formatScoreResult({ rawError: NaN, scale: 100, normalizedError: 0, score: 100, isPerfect: true }),
    '—'
  );
  assert.equal(
    formatScoreResult({ rawError: 0, scale: 0, normalizedError: 0, score: 100, isPerfect: true }),
    '—'
  );
  assert.equal(
    formatScoreResult({ rawError: 0, scale: -10, normalizedError: 0, score: 100, isPerfect: true }),
    '—'
  );
  assert.equal(
    formatScoreResult({ rawError: 0, scale: 100, normalizedError: Infinity, score: 100, isPerfect: true }),
    '—'
  );
  assert.equal(
    formatScoreResult({ rawError: 0, scale: 100, normalizedError: 0, score: 100, isPerfect: 'true' }),
    '—'
  );
});

test('FMT-30: formatScoreResult rejects out-of-range score or negative fields', () => {
  assert.equal(
    formatScoreResult({ rawError: -1, scale: 100, normalizedError: 0, score: 99, isPerfect: false }),
    '—'
  );
  assert.equal(
    formatScoreResult({ rawError: 1, scale: 100, normalizedError: -0.01, score: 99, isPerfect: false }),
    '—'
  );
  assert.equal(
    formatScoreResult({ rawError: 1, scale: 100, normalizedError: 0.01, score: 101, isPerfect: false }),
    '—'
  );
  assert.equal(
    formatScoreResult({ rawError: 1, scale: 100, normalizedError: 0.01, score: -1, isPerfect: false }),
    '—'
  );
});

test('FMT-31: formatScoreResult does not mutate frozen ScoreResult input', () => {
  const result = Object.freeze({
    rawError: -0,
    scale: 10000,
    normalizedError: -0,
    score: 100,
    isPerfect: true,
  });
  assert.equal(formatScoreResult(result), '100,00%');
  assert.ok(Object.is(result.rawError, -0));
  assert.ok(Object.is(result.normalizedError, -0));
});

test('FMT-32: integration with calculateScore for perfect and normal scores', () => {
  const perfect = calculateScore({ rawError: 0, scale: 10000 });
  const timer = calculateScore({ rawError: 37, scale: 10000 });
  const slider = calculateScore({ rawError: 5, scale: 250 });
  const maxed = calculateScore({ rawError: 500, scale: 250 });

  assert.equal(formatScoreResult(perfect), '100,00%');
  assert.equal(formatScoreResult(timer), '99,63%');
  assert.equal(formatScoreResult(slider), '98,00%');
  assert.equal(formatScoreResult(maxed), '0,00%');
});

test('FMT-33: integration with calculateScore guarantees Number.MIN_VALUE underflow never displays 100,00%', () => {
  const underflow = calculateScore({ rawError: Number.MIN_VALUE, scale: 10000 });
  assert.equal(underflow.normalizedError, 0);
  assert.equal(underflow.isPerfect, false);
  assert.equal(formatScoreResult(underflow), '99,99%');
  assert.equal(formatScoreResult(underflow, { includePercent: false }), '99,99');
});

test('FMT-34: Vietnamese decimal separator is comma across all decimal formatters', () => {
  assert.equal(formatScore(98.12, 1.88), '98,12%');
  assert.equal(formatPercentError(2.5), '2,50%');
  assert.equal(formatMilliseconds(12.34), '12,34 ms');
  assert.equal(formatSeconds(10.125, 125), '10,125 s');
});

test('FMT-35: formatScoreResult handles negative zero score and rawError', () => {
  const negZeroZeroScore = {
    rawError: 100,
    scale: 100,
    normalizedError: 1,
    score: -0,
    isPerfect: false,
  };
  assert.equal(formatScoreResult(negZeroZeroScore), '0,00%');
});

test('FMT-36: formatScore handles options null safely without throwing', () => {
  assert.equal(formatScore(95.5, 4.5, null), '95,50%');
  assert.equal(formatScoreResult(calculateScore({ rawError: 4.5, scale: 100 }), null), '95,50%');
});

test('FMT-37: formatScoreResult rejects perfect result with normalizedError 0.1', () => {
  assert.equal(
    formatScoreResult({
      rawError: 0,
      scale: 100,
      normalizedError: 0.1,
      score: 100,
      isPerfect: true,
    }),
    '—'
  );
});

test('FMT-38: formatScoreResult rejects perfect result with normalizedError 1', () => {
  assert.equal(
    formatScoreResult({
      rawError: 0,
      scale: 100,
      normalizedError: 1,
      score: 100,
      isPerfect: true,
    }),
    '—'
  );
});

test('FMT-39: formatScoreResult rejects perfect result with normalizedError Number.MIN_VALUE', () => {
  assert.equal(
    formatScoreResult({
      rawError: 0,
      scale: 100,
      normalizedError: Number.MIN_VALUE,
      score: 100,
      isPerfect: true,
    }),
    '—'
  );
});

test('FMT-40: formatScoreResult accepts valid perfect result with normalizedError 0', () => {
  assert.equal(
    formatScoreResult({
      rawError: 0,
      scale: 100,
      normalizedError: 0,
      score: 100,
      isPerfect: true,
    }),
    '100,00%'
  );
});

test('FMT-41: formatScoreResult accepts valid perfect result with negative zero rawError and normalizedError', () => {
  assert.equal(
    formatScoreResult({
      rawError: -0,
      scale: 100,
      normalizedError: -0,
      score: 100,
      isPerfect: true,
    }),
    '100,00%'
  );
});

test('FMT-42: calculateScore underflow with Number.MIN_VALUE / Number.MAX_VALUE remains valid imperfect 99,99%', () => {
  const result = calculateScore({
    rawError: Number.MIN_VALUE,
    scale: Number.MAX_VALUE,
  });
  assert.ok(result.rawError > 0);
  assert.equal(result.normalizedError, 0);
  assert.equal(result.isPerfect, false);
  assert.equal(result.score, 99.99);
  assert.equal(formatScoreResult(result), '99,99%');
});

test('FMT-43: formatScoreResult rejects malformed perfect result even with includePercent: false', () => {
  assert.equal(
    formatScoreResult(
      {
        rawError: 0,
        scale: 100,
        normalizedError: 0.1,
        score: 100,
        isPerfect: true,
      },
      { includePercent: false }
    ),
    '—'
  );
});

test('FMT-44: formatScoreResult does not mutate frozen malformed ScoreResult', () => {
  const malformed = Object.freeze({
    rawError: 0,
    scale: 100,
    normalizedError: 0.1,
    score: 100,
    isPerfect: true,
  });
  assert.equal(formatScoreResult(malformed), '—');
  assert.equal(malformed.rawError, 0);
  assert.equal(malformed.scale, 100);
  assert.equal(malformed.normalizedError, 0.1);
  assert.equal(malformed.score, 100);
  assert.equal(malformed.isPerfect, true);
});
