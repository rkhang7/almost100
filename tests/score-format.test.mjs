import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  formatScore,
  formatPercentError,
  formatMilliseconds,
  formatSeconds,
  formatTimeDeviation,
  formatSignedUnit,
} = require('../public/score-format.js');

test('FORMAT-01: Zero error displays 0,00%', () => {
  assert.equal(formatPercentError(0), '0,00%');
});

test('FORMAT-02: Positive extremely small error displays < 0,01%', () => {
  assert.equal(formatPercentError(0.00001), '< 0,01%');
});

test('FORMAT-03: Error 0.001% displays < 0,01%', () => {
  assert.equal(formatPercentError(0.001), '< 0,01%');
});

test('FORMAT-04: Error 0.00999% displays < 0,01%', () => {
  assert.equal(formatPercentError(0.00999), '< 0,01%');
});

test('FORMAT-05: Error 0.01% displays 0,01%', () => {
  assert.equal(formatPercentError(0.01), '0,01%');
});

test('FORMAT-06: Error 0.1% displays 0,10%', () => {
  assert.equal(formatPercentError(0.1), '0,10%');
});

test('FORMAT-07: Normal decimal rounding formats 1.234% as 1,23%', () => {
  assert.equal(formatPercentError(1.234), '1,23%');
  assert.equal(formatPercentError(1.235), '1,24%');
});

test('FORMAT-08: Score 100 when raw error = 0', () => {
  assert.equal(formatScore(100, 0), '100,00%');
  assert.equal(formatScore(100, 0, { includePercent: false }), '100,00');
});

test('FORMAT-09: Positive raw error never displays 100%', () => {
  assert.equal(formatScore(100, 0.000001), '99,99%');
  assert.equal(formatScore(99.999, 0.00001), '99,99%');
});

test('FORMAT-10: Score 99.99% formats accurately', () => {
  assert.equal(formatScore(99.99, 0.0001), '99,99%');
});

test('FORMAT-11: Score 0% formats accurately', () => {
  assert.equal(formatScore(0, 1), '0,00%');
  assert.equal(formatScore(0, 2), '0,00%');
});

test('FORMAT-12: NaN handling returns safe fallback', () => {
  assert.equal(formatScore(NaN, 0), '—');
  assert.equal(formatScore(99, NaN), '—');
  assert.equal(formatPercentError(NaN), '—');
  assert.equal(formatMilliseconds(NaN), '—');
  assert.equal(formatSeconds(NaN, 0), '—');
  assert.equal(formatSeconds(10, NaN), '—');
  assert.equal(formatTimeDeviation(NaN), '—');
  assert.equal(formatSignedUnit(NaN), '—');
});

test('FORMAT-13: Infinity handling returns safe fallback', () => {
  assert.equal(formatScore(Infinity, 0), '—');
  assert.equal(formatScore(-Infinity, 0), '—');
  assert.equal(formatScore(99, Infinity), '—');
  assert.equal(formatPercentError(Infinity), '—');
  assert.equal(formatMilliseconds(Infinity), '—');
  assert.equal(formatSeconds(Infinity, 0), '—');
  assert.equal(formatTimeDeviation(Infinity), '—');
  assert.equal(formatSignedUnit(-Infinity), '—');
});

test('FORMAT-14: Negative zero handling never shows minus sign', () => {
  assert.equal(formatScore(-0, -0), '100,00%');
  assert.equal(formatScore(-0, 1), '0,00%');
  assert.equal(formatPercentError(-0), '0,00%');
  assert.equal(formatMilliseconds(-0), '0 ms');
  assert.equal(formatSeconds(-0, 0), '0,000 s');
  assert.equal(formatSignedUnit(-0), '0');
});

test('FORMAT-15: Milliseconds formatting handles zero, sub-resolution, and integers', () => {
  assert.equal(formatMilliseconds(0), '0 ms');
  assert.equal(formatMilliseconds(0.005), '< 0,01 ms');
  assert.equal(formatMilliseconds(0.01), '0,01 ms');
  assert.equal(formatMilliseconds(37), '37 ms');
  assert.equal(formatMilliseconds(1500), '1.500 ms');
});

test('FORMAT-16: Seconds formatting uses 3 decimal digits with comma separator', () => {
  assert.equal(formatSeconds(10, 0), '10,000 s');
  assert.equal(formatSeconds(10.037, 37), '10,037 s');
  assert.equal(formatSeconds(9.963, -37), '9,963 s');
});

test('FORMAT-17: Vietnamese decimal separator uses comma across formatters', () => {
  assert.match(formatScore(96.84, 0.0316), /^\d{1,3},\d{2}%$/);
  assert.match(formatPercentError(2.5), /^\d+,\d{2}%$/);
  assert.match(formatSeconds(10.125, 125), /^\d+,\d{3} s$/);
  assert.match(formatMilliseconds(12.34), /^\d+,\d{2} ms$/);
});

test('FORMAT-18: Rounding boundary near 100% never rounds up to 100,00%', () => {
  assert.equal(formatScore(99.995, 0.00005), '99,99%');
  assert.equal(formatScore(99.999), '99,99%');
  assert.equal(formatScore(99.995), '99,99%');
  assert.equal(formatScore(100), '100,00%');
});

test('FORMAT-19: Invalid negative error handling returns safe fallback', () => {
  assert.equal(formatPercentError(-0.01), '—');
  assert.equal(formatMilliseconds(-1), '—');
  assert.equal(formatScore(99, -0.01), '—');
  assert.equal(formatSeconds(-0.1, 0), '—');
});

test('FORMAT-20: Positive error below displayed time resolution avoids exact 10,000 s illusion', () => {
  assert.equal(formatSeconds(10.0000004, 0.0004), '≈ 10,000 s');
  assert.equal(formatSeconds(9.9999, -0.1), '≈ 10,000 s');
  assert.equal(formatTimeDeviation(0.004), 'Muộn < 0,01 ms');
  assert.equal(formatTimeDeviation(-0.004), 'Sớm < 0,01 ms');
  assert.equal(formatTimeDeviation(0), 'Chính xác 10 giây.');
});

test('FORMAT-21: Out-of-range negative score returns fallback', () => {
  assert.equal(formatScore(-1), '—');
});

test('FORMAT-22: Out-of-range score above 100 returns fallback', () => {
  assert.equal(formatScore(101), '—');
});

test('FORMAT-23: Negative score with rawError 0 returns fallback', () => {
  assert.equal(formatScore(-1, 0), '—');
});

test('FORMAT-24: Score above 100 with rawError 0 returns fallback', () => {
  assert.equal(formatScore(101, 0), '—');
});

test('FORMAT-25: -Number.MIN_VALUE score returns fallback', () => {
  assert.equal(formatScore(-Number.MIN_VALUE), '—');
});

test('FORMAT-26: Number.MAX_VALUE score returns fallback', () => {
  assert.equal(formatScore(Number.MAX_VALUE), '—');
});

test('FORMAT-27: String score is rejected without coercion', () => {
  assert.equal(formatScore('100'), '—');
});

test('FORMAT-28: Null score returns fallback', () => {
  assert.equal(formatScore(null), '—');
});

test('FORMAT-29: Score 100 with Number.MIN_VALUE error caps at 99,99%', () => {
  assert.equal(formatScore(100, Number.MIN_VALUE), '99,99%');
});

test('FORMAT-30: Score 100 with rawError 0 displays 100,00%', () => {
  assert.equal(formatScore(100, 0), '100,00%');
});

test('FORMAT-31: Score 100 with negative rawError returns fallback', () => {
  assert.equal(formatScore(100, -1), '—');
});

test('FORMAT-32: Out-of-range score with includePercent false returns fallback', () => {
  assert.equal(formatScore(101, 0, { includePercent: false }), '—');
});

