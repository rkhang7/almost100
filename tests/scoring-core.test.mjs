import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateScore } from '../src/core/scoring/index.ts';
import { score } from '../src/lib/score.ts';

test('CORE-01: rawError = 0, scale = 10000 yields score 100 and isPerfect = true', () => {
  const result = calculateScore({ rawError: 0, scale: 10000 });
  assert.equal(result.rawError, 0);
  assert.equal(result.scale, 10000);
  assert.equal(result.normalizedError, 0);
  assert.equal(result.score, 100);
  assert.equal(result.isPerfect, true);
});

test('CORE-02: rawError = -0 normalizes to positive zero and isPerfect = true', () => {
  const result = calculateScore({ rawError: -0, scale: 10000 });
  assert.ok(Object.is(result.rawError, 0));
  assert.ok(Object.is(result.normalizedError, 0));
  assert.equal(result.score, 100);
  assert.equal(result.isPerfect, true);
});

test('CORE-03: rawError = 37, scale = 10000 yields score approximately 99.63', () => {
  const result = calculateScore({ rawError: 37, scale: 10000 });
  assert.ok(Math.abs(result.score - 99.63) < 1e-12);
  assert.equal(result.isPerfect, false);
});

test('CORE-04: rawError = 0.1, scale = 10000 yields score = 99.99 and isPerfect = false', () => {
  const result = calculateScore({ rawError: 0.1, scale: 10000 });
  assert.equal(result.score, 99.99);
  assert.equal(result.isPerfect, false);
});

test('CORE-05: rawError = Number.MIN_VALUE, scale = 10000 (underflow) yields score <= 99.99 and isPerfect = false', () => {
  const result = calculateScore({ rawError: Number.MIN_VALUE, scale: 10000 });
  assert.equal(result.normalizedError, 0);
  assert.ok(result.score <= 99.99);
  assert.equal(result.score, 99.99);
  assert.equal(result.isPerfect, false);
});

test('CORE-06: rawError = scale yields score = 0', () => {
  const result = calculateScore({ rawError: 250, scale: 250 });
  assert.equal(result.normalizedError, 1);
  assert.equal(result.score, 0);
  assert.equal(result.isPerfect, false);
});

test('CORE-07: rawError > scale yields score = 0', () => {
  const result = calculateScore({ rawError: 500, scale: 250 });
  assert.equal(result.normalizedError, 2);
  assert.equal(result.score, 0);
  assert.equal(result.isPerfect, false);
});

test('CORE-08: rawError = 5, scale = 250 yields score = 98', () => {
  const result = calculateScore({ rawError: 5, scale: 250 });
  assert.equal(result.normalizedError, 0.02);
  assert.equal(result.score, 98);
  assert.equal(result.isPerfect, false);
});

test('CORE-09: rawError = 12, scale = 250 yields score approximately 95.2', () => {
  const result = calculateScore({ rawError: 12, scale: 250 });
  assert.ok(Math.abs(result.score - 95.2) < 1e-12);
  assert.equal(result.isPerfect, false);
});

test('CORE-10: different scales with same normalizedError produce same score', () => {
  const a = calculateScore({ rawError: 2, scale: 200 });
  const b = calculateScore({ rawError: 4, scale: 400 });
  assert.equal(a.normalizedError, b.normalizedError);
  assert.equal(a.score, b.score);
  assert.equal(a.score, 99);
});

test('CORE-11: same rawError with different scales produce different normalizedError and score', () => {
  const a = calculateScore({ rawError: 2, scale: 200 });
  const b = calculateScore({ rawError: 2, scale: 400 });
  assert.equal(a.rawError, b.rawError);
  assert.notEqual(a.normalizedError, b.normalizedError);
  assert.ok(b.normalizedError < a.normalizedError);
  assert.ok(b.score > a.score);
});

test('CORE-12: rawError precision is preserved without rounding', () => {
  const preciseRawError = 1.2345678901234567;
  const result = calculateScore({ rawError: preciseRawError, scale: 1000 });
  assert.equal(result.rawError, preciseRawError);
});

test('CORE-13: normalizedError precision is preserved without rounding', () => {
  const result = calculateScore({ rawError: 1, scale: 3 });
  assert.equal(result.normalizedError, 1 / 3);
});

test('CORE-14: reject negative rawError with RangeError', () => {
  assert.throws(() => calculateScore({ rawError: -1, scale: 100 }), RangeError);
  assert.throws(() => calculateScore({ rawError: -1e-15, scale: 100 }), RangeError);
});

test('CORE-15: reject zero scale with RangeError', () => {
  assert.throws(() => calculateScore({ rawError: 0, scale: 0 }), RangeError);
  assert.throws(() => calculateScore({ rawError: 1, scale: -0 }), RangeError);
});

test('CORE-16: reject negative scale with RangeError', () => {
  assert.throws(() => calculateScore({ rawError: 0, scale: -100 }), RangeError);
});

test('CORE-17: reject NaN rawError with RangeError', () => {
  assert.throws(() => calculateScore({ rawError: Number.NaN, scale: 100 }), RangeError);
});

test('CORE-18: reject NaN scale with RangeError', () => {
  assert.throws(() => calculateScore({ rawError: 1, scale: Number.NaN }), RangeError);
});

test('CORE-19: reject Infinity rawError with RangeError', () => {
  assert.throws(() => calculateScore({ rawError: Number.POSITIVE_INFINITY, scale: 100 }), RangeError);
  assert.throws(() => calculateScore({ rawError: Number.NEGATIVE_INFINITY, scale: 100 }), RangeError);
});

test('CORE-20: reject Infinity scale with RangeError', () => {
  assert.throws(() => calculateScore({ rawError: 1, scale: Number.POSITIVE_INFINITY }), RangeError);
  assert.throws(() => calculateScore({ rawError: 1, scale: Number.NEGATIVE_INFINITY }), RangeError);
});

test('CORE-21: reject missing fields with TypeError', () => {
  // @ts-expect-error testing invalid runtime input
  assert.throws(() => calculateScore({ rawError: 1 }), TypeError);
  // @ts-expect-error testing invalid runtime input
  assert.throws(() => calculateScore({ scale: 100 }), TypeError);
  // @ts-expect-error testing invalid runtime input
  assert.throws(() => calculateScore({}), TypeError);
});

test('CORE-22: reject null or non-object input with TypeError', () => {
  // @ts-expect-error testing invalid runtime input
  assert.throws(() => calculateScore(null), TypeError);
  // @ts-expect-error testing invalid runtime input
  assert.throws(() => calculateScore(undefined), TypeError);
  // @ts-expect-error testing invalid runtime input
  assert.throws(() => calculateScore([0, 100]), TypeError);
});

test('CORE-23: reject string numerical values with TypeError', () => {
  // @ts-expect-error testing invalid runtime input
  assert.throws(() => calculateScore({ rawError: '1', scale: 100 }), TypeError);
  // @ts-expect-error testing invalid runtime input
  assert.throws(() => calculateScore({ rawError: 1, scale: '100' }), TypeError);
});

test('CORE-24: reject normalizedError overflow with RangeError', () => {
  assert.throws(
    () => calculateScore({ rawError: Number.MAX_VALUE, scale: Number.MIN_VALUE }),
    RangeError
  );
});

test('CORE-25: input object must not be mutated', () => {
  const input = Object.freeze({ rawError: -0, scale: 250 });
  const result = calculateScore(input);
  assert.ok(Object.is(input.rawError, -0));
  assert.equal(input.scale, 250);
  assert.ok(Object.is(result.rawError, 0));
});

test('CORE-26: repeated identical inputs produce identical results', () => {
  const input = { rawError: 17.5, scale: 1000 };
  const first = calculateScore(input);
  const second = calculateScore(input);
  assert.deepEqual(first, second);
});

test('CORE-27: score monotonicity when rawError increases and scale remains fixed', () => {
  const scale = 1000;
  const rawErrors = [0, 0.0001, 0.1, 1, 10, 50, 250, 999, 1000, 1500];
  const results = rawErrors.map((rawError) => calculateScore({ rawError, scale }));
  for (let i = 1; i < results.length; i += 1) {
    assert.ok(results[i].score <= results[i - 1].score);
  }
});

test('CORE-28: every valid score is finite and within [0, 100]', () => {
  const samples = [
    { rawError: 0, scale: 1 },
    { rawError: Number.MIN_VALUE, scale: 1 },
    { rawError: 1e-12, scale: 10000 },
    { rawError: 0.5, scale: 100 },
    { rawError: 99.999, scale: 100 },
    { rawError: 100, scale: 100 },
    { rawError: 1e6, scale: 100 },
  ];
  for (const sample of samples) {
    const result = calculateScore(sample);
    assert.ok(Number.isFinite(result.score));
    assert.ok(result.score >= 0 && result.score <= 100);
  }
});

test('CORE-29: existing score() adapter returns the same score as calculateScore()', () => {
  const validPairs = [
    [0, 10000],
    [-0, 10000],
    [0.1, 10000],
    [37, 10000],
    [5, 250],
    [12, 250],
    [1, 1],
    [2, 1],
  ];
  for (const [error, scale] of validPairs) {
    assert.equal(score(error, scale), calculateScore({ rawError: error, scale }).score);
  }
});

test('CORE-30: distinct tiny positive rawErrors cap at 99.99 while preserving rawError and normalizedError', () => {
  const smaller = calculateScore({ rawError: 0.001, scale: 10000 });
  const larger = calculateScore({ rawError: 0.01, scale: 10000 });
  assert.equal(smaller.score, 99.99);
  assert.equal(larger.score, 99.99);
  assert.equal(smaller.isPerfect, false);
  assert.equal(larger.isPerfect, false);
  assert.ok(smaller.rawError < larger.rawError);
  assert.ok(smaller.normalizedError < larger.normalizedError);
});
