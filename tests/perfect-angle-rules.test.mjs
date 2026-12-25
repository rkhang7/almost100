import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateScore, formatScoreResult } from '../src/core/scoring/index.ts';
import {
  computeSmallerAngleDeg,
  evaluatePerfectAnglePoint,
  evaluatePerfectAngleSelection,
  generatePerfectAngleChallenge,
  PERFECT_ANGLE_SCALE_TENTHS,
} from '../src/games/perfect-angle/index.ts';

test('G06-01: exact target angle produces rawError 0 and 100.00%', () => {
  const res = evaluatePerfectAngleSelection(90, 0, 90);
  assert.equal(res.valid, true);
  assert.equal(res.rawError, 0);
  assert.equal(res.isExactPerfect, true);
  assert.equal(
    formatScoreResult(calculateScore({ rawError: res.rawError, scale: res.scale })),
    '100,00%',
  );
});

test('G06-02: reference target 90.0° vs selected 87.3° produces 27 tenths and 98.50%', () => {
  const res = evaluatePerfectAngleSelection(90, 0, 87.3);
  assert.equal(res.valid, true);
  assert.equal(res.targetTenths, 900);
  assert.equal(res.selectedTenths, 873);
  assert.equal(res.rawError, 27);
  assert.equal(res.scale, PERFECT_ANGLE_SCALE_TENTHS);
  assert.equal(res.isTooSmall, true);
  assert.equal(
    formatScoreResult(calculateScore({ rawError: res.rawError, scale: res.scale })),
    '98,50%',
  );
});

test('G06-03: 0.1-degree deviation is non-perfect', () => {
  const res = evaluatePerfectAngleSelection(45, 0, 45.1);
  assert.equal(res.valid, true);
  assert.equal(res.rawError, 1);
  assert.equal(res.isTooLarge, true);
  assert.equal(res.isExactPerfect, false);
});

test('G06-04: handles 0°/360° wraparound using smaller angle', () => {
  assert.equal(computeSmallerAngleDeg(350, 10), 20);
  assert.equal(computeSmallerAngleDeg(10, 350), 20);
  const res = evaluatePerfectAngleSelection(20, 350, 10);
  assert.equal(res.valid, true);
  assert.equal(res.rawError, 0);
});

test('G06-05: rejects selection at the vertex', () => {
  const res = evaluatePerfectAnglePoint(60, 0, 500, 500, 502, 501);
  assert.equal(res.valid, false);
  assert.equal(res.reason, 'AT_VERTEX');
});

test('G06-06: deterministic seeded generation keeps target in [15, 165]', () => {
  const c1 = generatePerfectAngleChallenge('angle-seed-99');
  const c2 = generatePerfectAngleChallenge('angle-seed-99');
  assert.deepEqual(c1, c2);
  for (let i = 0; i < 100; i += 1) {
    const c = generatePerfectAngleChallenge(`s-${i}`);
    assert.ok(c.targetDegrees >= 15 && c.targetDegrees <= 165);
    assert.equal(Number.isInteger(c.targetDegrees), true);
  }
});
