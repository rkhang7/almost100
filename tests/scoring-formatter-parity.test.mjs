import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import {
  formatScore,
  formatPercentError,
  formatMilliseconds,
  formatSeconds,
  formatTimeDeviation,
  formatSignedUnit,
} from '../src/core/scoring/index.ts';

const require = createRequire(import.meta.url);
const legacy = require('../public/score-format.js');

test('PARITY-01: formatScore matches legacy for exact 100 and rawError = 0', () => {
  assert.equal(formatScore(100, 0), legacy.formatScore(100, 0));
});

test('PARITY-02: formatScore matches legacy for includePercent: false', () => {
  assert.equal(
    formatScore(100, 0, { includePercent: false }),
    legacy.formatScore(100, 0, { includePercent: false })
  );
  assert.equal(
    formatScore(98.12, 1.88, { includePercent: false }),
    legacy.formatScore(98.12, 1.88, { includePercent: false })
  );
});

test('PARITY-03: formatScore matches legacy for tiny positive rawError capping at 99,99%', () => {
  const inputs = [
    [100, 0.000001],
    [99.999, 0.00001],
    [99.995, 0.00005],
    [100, Number.MIN_VALUE],
  ];
  for (const [scoreValue, rawError] of inputs) {
    assert.equal(formatScore(scoreValue, rawError), legacy.formatScore(scoreValue, rawError));
  }
});

test('PARITY-04: formatScore matches legacy when rawError is omitted', () => {
  const inputs = [0, -0, 0.005, 50.125, 98.12, 99.99, 99.995, 99.999, 100];
  for (const scoreValue of inputs) {
    assert.equal(formatScore(scoreValue), legacy.formatScore(scoreValue));
  }
});

test('PARITY-05: formatScore matches legacy for negative zero combinations', () => {
  assert.equal(formatScore(-0, -0), legacy.formatScore(-0, -0));
  assert.equal(formatScore(-0, 1), legacy.formatScore(-0, 1));
  assert.equal(formatScore(0, -0), legacy.formatScore(0, -0));
});

test('PARITY-06: formatScore matches legacy for out-of-range scores', () => {
  const inputs = [
    [-1, undefined],
    [-1, 0],
    [-Number.MIN_VALUE, undefined],
    [100.001, undefined],
    [101, 0],
    [Number.MAX_VALUE, undefined],
  ];
  for (const [scoreValue, rawError] of inputs) {
    assert.equal(formatScore(scoreValue, rawError), legacy.formatScore(scoreValue, rawError));
  }
});

test('PARITY-07: formatScore matches legacy for invalid score and rawError types/values', () => {
  const inputs = [
    [NaN, 0],
    [99, NaN],
    [Infinity, 0],
    [-Infinity, 0],
    [99, Infinity],
    [99, -Infinity],
    [99, -0.01],
    ['100', 0],
    [null, 0],
    [undefined, 0],
    [99, '0'],
    [99, null],
  ];
  for (const [scoreValue, rawError] of inputs) {
    assert.equal(formatScore(scoreValue, rawError), legacy.formatScore(scoreValue, rawError));
  }
});

test('PARITY-08: formatScore matches legacy for options null/undefined/includePercent: true', () => {
  assert.equal(formatScore(95.5, 4.5, undefined), legacy.formatScore(95.5, 4.5, undefined));
  assert.equal(formatScore(95.5, 4.5, null), legacy.formatScore(95.5, 4.5, null));
  assert.equal(
    formatScore(95.5, 4.5, { includePercent: true }),
    legacy.formatScore(95.5, 4.5, { includePercent: true })
  );
});

test('PARITY-09: formatPercentError matches legacy for zero and negative zero', () => {
  assert.equal(formatPercentError(0), legacy.formatPercentError(0));
  assert.equal(formatPercentError(-0), legacy.formatPercentError(-0));
});

test('PARITY-10: formatPercentError matches legacy for tiny positive values below 0.01', () => {
  const inputs = [Number.MIN_VALUE, 0.00001, 0.001, 0.009, 0.00999];
  for (const value of inputs) {
    assert.equal(formatPercentError(value), legacy.formatPercentError(value));
  }
});

test('PARITY-11: formatPercentError matches legacy for boundary and rounded values', () => {
  const inputs = [0.01, 0.1, 1.234, 1.235, 12.345, 99.99, 100, 150];
  for (const value of inputs) {
    assert.equal(formatPercentError(value), legacy.formatPercentError(value));
  }
});

test('PARITY-12: formatPercentError matches legacy for invalid values', () => {
  const inputs = [-0.001, -1, NaN, Infinity, -Infinity, null, undefined, '1', {}];
  for (const value of inputs) {
    assert.equal(formatPercentError(value), legacy.formatPercentError(value));
  }
});

test('PARITY-13: formatMilliseconds matches legacy for zero and negative zero', () => {
  assert.equal(formatMilliseconds(0), legacy.formatMilliseconds(0));
  assert.equal(formatMilliseconds(-0), legacy.formatMilliseconds(-0));
});

test('PARITY-14: formatMilliseconds matches legacy for sub-0.01 thresholds', () => {
  const inputs = [Number.MIN_VALUE, 0.001, 0.005, 0.009, 0.00999];
  for (const value of inputs) {
    assert.equal(formatMilliseconds(value), legacy.formatMilliseconds(value));
  }
});

test('PARITY-15: formatMilliseconds matches legacy for integer, decimal, and thousands values', () => {
  const inputs = [0.01, 0.1, 1, 37, 37.1, 37.125, 100, 1500, 12345.678];
  for (const value of inputs) {
    assert.equal(formatMilliseconds(value), legacy.formatMilliseconds(value));
  }
});

test('PARITY-16: formatMilliseconds matches legacy for invalid values', () => {
  const inputs = [-Number.MIN_VALUE, -1, NaN, Infinity, -Infinity, null, undefined, '37'];
  for (const value of inputs) {
    assert.equal(formatMilliseconds(value), legacy.formatMilliseconds(value));
  }
});

test('PARITY-17: formatSeconds matches legacy for zero and negative zero', () => {
  assert.equal(formatSeconds(0), legacy.formatSeconds(0));
  assert.equal(formatSeconds(-0), legacy.formatSeconds(-0));
  assert.equal(formatSeconds(-0, 0), legacy.formatSeconds(-0, 0));
});

test('PARITY-18: formatSeconds matches legacy for standard time values', () => {
  const inputs = [
    [9.963, -37],
    [10, 0],
    [10, undefined],
    [10.037, 37],
    [12.3456, 2345.6],
  ];
  for (const [sec, rawErrorMs] of inputs) {
    assert.equal(formatSeconds(sec, rawErrorMs), legacy.formatSeconds(sec, rawErrorMs));
  }
});

test('PARITY-19: formatSeconds matches legacy for approximate 10,000 s marker', () => {
  const inputs = [
    [10.0000004, 0.0004],
    [9.9999, -0.1],
    [10, Number.MIN_VALUE],
    [10, -Number.MIN_VALUE],
    [10.0004, 0.4],
  ];
  for (const [sec, rawErrorMs] of inputs) {
    assert.equal(formatSeconds(sec, rawErrorMs), legacy.formatSeconds(sec, rawErrorMs));
  }
});

test('PARITY-20: formatSeconds matches legacy for invalid inputs', () => {
  const inputs = [
    [-0.1, 0],
    [NaN, 0],
    [10, NaN],
    [Infinity, 0],
    [10, Infinity],
    [10, -Infinity],
    [null, 0],
    ['10', 0],
  ];
  for (const [sec, rawErrorMs] of inputs) {
    assert.equal(formatSeconds(sec, rawErrorMs), legacy.formatSeconds(sec, rawErrorMs));
  }
});

test('PARITY-21: formatTimeDeviation matches legacy for zero and negative zero', () => {
  assert.equal(formatTimeDeviation(0), legacy.formatTimeDeviation(0));
  assert.equal(formatTimeDeviation(-0), legacy.formatTimeDeviation(-0));
});

test('PARITY-22: formatTimeDeviation matches legacy for early (negative) deltas', () => {
  const inputs = [-0.001, -0.004, -0.01, -1, -37, -37.125, -1500];
  for (const delta of inputs) {
    assert.equal(formatTimeDeviation(delta), legacy.formatTimeDeviation(delta));
  }
});

test('PARITY-23: formatTimeDeviation matches legacy for late (positive) deltas', () => {
  const inputs = [0.001, 0.004, 0.01, 1, 37, 37.125, 1500];
  for (const delta of inputs) {
    assert.equal(formatTimeDeviation(delta), legacy.formatTimeDeviation(delta));
  }
});

test('PARITY-24: formatTimeDeviation matches legacy for invalid inputs', () => {
  const inputs = [NaN, Infinity, -Infinity, null, undefined, '37', []];
  for (const delta of inputs) {
    assert.equal(formatTimeDeviation(delta), legacy.formatTimeDeviation(delta));
  }
});

test('PARITY-25: formatSignedUnit matches legacy for zero and negative zero', () => {
  assert.equal(formatSignedUnit(0), legacy.formatSignedUnit(0));
  assert.equal(formatSignedUnit(-0), legacy.formatSignedUnit(-0));
});

test('PARITY-26: formatSignedUnit matches legacy for positive and negative integers', () => {
  const inputs = [1, -1, 10, -10, 42, -42, 1000, -1000, 123456, -123456];
  for (const value of inputs) {
    assert.equal(formatSignedUnit(value), legacy.formatSignedUnit(value));
  }
});

test('PARITY-27: formatSignedUnit matches legacy for decimal rounding', () => {
  const inputs = [0.4, -0.4, 0.5, -0.5, 12.4, 12.6, -12.4, -12.6];
  for (const value of inputs) {
    assert.equal(formatSignedUnit(value), legacy.formatSignedUnit(value));
  }
});

test('PARITY-28: formatSignedUnit matches legacy for invalid inputs', () => {
  const inputs = [NaN, Infinity, -Infinity, null, undefined, '42', true];
  for (const value of inputs) {
    assert.equal(formatSignedUnit(value), legacy.formatSignedUnit(value));
  }
});

test('PARITY-29: formatScore matches legacy across comprehensive deterministic matrix', () => {
  const scores = [0, 0.004, 0.005, 50, 98.124, 98.125, 99.99, 99.994, 99.995, 99.999, 100];
  const rawErrors = [undefined, 0, 0.0001, 1, 50];
  const optionsList = [undefined, { includePercent: true }, { includePercent: false }];

  for (const scoreValue of scores) {
    for (const rawError of rawErrors) {
      for (const options of optionsList) {
        assert.equal(
          formatScore(scoreValue, rawError, options),
          legacy.formatScore(scoreValue, rawError, options)
        );
      }
    }
  }
});

test('PARITY-30: formatSeconds matches legacy across comprehensive deterministic matrix', () => {
  const seconds = [0, 0.001, 9.963, 9.9995, 9.9999, 10, 10.0004, 10.001, 10.037];
  const rawErrors = [undefined, -1, -0.001, 0, 0.001, 1];

  for (const sec of seconds) {
    for (const rawErrorMs of rawErrors) {
      assert.equal(formatSeconds(sec, rawErrorMs), legacy.formatSeconds(sec, rawErrorMs));
    }
  }
});
