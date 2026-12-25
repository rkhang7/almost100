import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateScore, formatScoreResult } from '../src/core/scoring/index.ts';
import {
  addRational,
  cmpRational,
  evaluateSplitInHalfCut,
  generateSplitInHalfChallenge,
  isStrictlyConvexPolygon,
} from '../src/games/split-in-half/index.ts';

const RECT = [
  { x: 200, y: 200 },
  { x: 800, y: 200 },
  { x: 800, y: 700 },
  { x: 200, y: 700 },
];

test('G04-01: exact vertical split of rectangle yields 50/50 and 100.00%', () => {
  const res = evaluateSplitInHalfCut(RECT, { x: 500, y: 100 }, { x: 500, y: 800 });
  assert.equal(res.valid, true);
  assert.equal(res.isExactEqual, true);
  assert.equal(res.rawError, 0);
  const score = calculateScore({ rawError: res.rawError, scale: res.scale });
  assert.equal(formatScoreResult(score), '100,00%');
});

test('G04-02: exact horizontal split of rectangle yields 50/50 and 100.00%', () => {
  const res = evaluateSplitInHalfCut(RECT, { x: 100, y: 450 }, { x: 900, y: 450 });
  assert.equal(res.valid, true);
  assert.equal(res.isExactEqual, true);
  assert.equal(res.rawError, 0);
});

test('G04-03: unequal split 49.8% vs 50.2% produces 99.60%', () => {
  // Total width = 600. 49.8% of 600 = 298.8 -> x = 498.8
  const res = evaluateSplitInHalfCut(RECT, { x: 498.8, y: 100 }, { x: 498.8, y: 800 });
  assert.equal(res.valid, true);
  assert.equal(res.isExactEqual, false);
  const score = calculateScore({ rawError: res.rawError, scale: res.scale });
  assert.equal(formatScoreResult(score), '99,60%');
});

test('G04-04: diagonal cut through rectangle vertices yields exact 50/50 and conserves area', () => {
  const res = evaluateSplitInHalfCut(RECT, { x: 200, y: 200 }, { x: 800, y: 700 });
  assert.equal(res.valid, true);
  assert.equal(res.isExactEqual, true);
  assert.equal(cmpRational(addRational(res.areaA, res.areaB), res.totalArea), 0);
});

test('G04-05: triangle and irregular convex polygon cuts conserve total area', () => {
  const tri = [
    { x: 500, y: 150 },
    { x: 800, y: 750 },
    { x: 200, y: 750 },
  ];
  const resTri = evaluateSplitInHalfCut(tri, { x: 500, y: 150 }, { x: 500, y: 750 });
  assert.equal(resTri.valid, true);
  assert.equal(resTri.isExactEqual, true);

  const irreg = [
    { x: 300, y: 200 },
    { x: 700, y: 240 },
    { x: 820, y: 520 },
    { x: 600, y: 780 },
    { x: 240, y: 650 },
  ];
  const resIrreg = evaluateSplitInHalfCut(irreg, { x: 200, y: 500 }, { x: 900, y: 450 });
  assert.equal(resIrreg.valid, true);
  assert.equal(cmpRational(addRational(resIrreg.areaA, resIrreg.areaB), resIrreg.totalArea), 0);
});

test('G04-06: rejects identical points, outside cut, tangent cut, and invalid polygon', () => {
  assert.equal(
    evaluateSplitInHalfCut(RECT, { x: 500, y: 500 }, { x: 500, y: 500 }).reason,
    'IDENTICAL_POINTS',
  );
  assert.equal(
    evaluateSplitInHalfCut(RECT, { x: 50, y: 50 }, { x: 50, y: 900 }).reason,
    'TANGENT_CUT',
  );
  assert.equal(
    evaluateSplitInHalfCut(RECT, { x: 200, y: 200 }, { x: 800, y: 200 }).reason,
    'TANGENT_CUT',
  );
  assert.equal(
    evaluateSplitInHalfCut([{ x: 0, y: 0 }, { x: 10, y: 10 }], { x: 0, y: 0 }, { x: 5, y: 5 }).reason,
    'INVALID_POLYGON',
  );
});

test('G04-07: tiny nonzero error never becomes 100.00%', () => {
  const res = evaluateSplitInHalfCut(RECT, { x: 500.0001, y: 100 }, { x: 500.0001, y: 800 });
  assert.equal(res.valid, true);
  assert.equal(res.isExactEqual, false);
  assert.ok(res.rawError > 0);
  const score = calculateScore({ rawError: res.rawError, scale: res.scale });
  assert.notEqual(formatScoreResult(score), '100,00%');
});

test('G04-08: deterministic seeded generation produces valid convex integer polygons', () => {
  const c1 = generateSplitInHalfChallenge('seed-g04-123');
  const c2 = generateSplitInHalfChallenge('seed-g04-123');
  assert.deepEqual(c1, c2);
  assert.equal(isStrictlyConvexPolygon(c1.vertices), true);
  for (const v of c1.vertices) {
    assert.equal(Number.isInteger(v.x), true);
    assert.equal(Number.isInteger(v.y), true);
  }
});
