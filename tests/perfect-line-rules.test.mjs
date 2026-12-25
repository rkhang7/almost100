import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateScore, formatScoreResult } from '../src/core/scoring/index.ts';
import {
  evaluatePerfectLineStroke,
  generatePerfectLineChallenge,
  PERFECT_LINE_RESAMPLE_COUNT,
} from '../src/games/perfect-line/index.ts';

function makeLine(a, b, count = 11) {
  const pts = [];
  for (let i = 0; i < count; i += 1) {
    const t = i / (count - 1);
    pts.push({
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
    });
  }
  return pts;
}

test('G05-01: perfect horizontal, vertical, and diagonal lines yield 100.00%', () => {
  const cases = [
    [{ x: 200, y: 500 }, { x: 700, y: 500 }],
    [{ x: 500, y: 200 }, { x: 500, y: 700 }],
    [{ x: 200, y: 200 }, { x: 600, y: 600 }],
  ];
  for (const [a, b] of cases) {
    const res = evaluatePerfectLineStroke(makeLine(a, b, 11), a, b);
    assert.equal(res.valid, true);
    assert.equal(res.isExactPerfect, true);
    assert.equal(res.rawError, 0);
    assert.equal(res.resampledPoints.length, PERFECT_LINE_RESAMPLE_COUNT);
    assert.equal(
      formatScoreResult(calculateScore({ rawError: res.rawError, scale: res.scale })),
      '100,00%',
    );
  }
});

test('G05-02: reference E = 5, AB = 500 produces 99.00%', () => {
  const score = calculateScore({ rawError: 5, scale: 500 });
  assert.equal(formatScoreResult(score), '99,00%');
});

test('G05-03: rejects empty stroke, too few samples, wrong start/end, and excessive backtracking', () => {
  const a = { x: 200, y: 500 };
  const b = { x: 700, y: 500 };
  assert.equal(evaluatePerfectLineStroke([], a, b).reason, 'EMPTY_STROKE');
  assert.equal(evaluatePerfectLineStroke(makeLine(a, b, 5), a, b).reason, 'TOO_FEW_SAMPLES');
  assert.equal(
    evaluatePerfectLineStroke(makeLine({ x: 250, y: 500 }, b, 10), a, b).reason,
    'WRONG_START',
  );
  assert.equal(
    evaluatePerfectLineStroke(makeLine(a, { x: 650, y: 500 }, 10), a, b).reason,
    'WRONG_END',
  );

  // Backtrack > 5% of 500 (= 25)
  const backtracked = [
    { x: 200, y: 500 },
    { x: 250, y: 500 },
    { x: 300, y: 500 },
    { x: 350, y: 500 },
    { x: 310, y: 500 }, // -40 units > 25
    { x: 400, y: 500 },
    { x: 500, y: 500 },
    { x: 600, y: 500 },
    { x: 700, y: 500 },
  ];
  assert.equal(evaluatePerfectLineStroke(backtracked, a, b).reason, 'EXCESSIVE_BACKTRACK');
});

test('G05-04: repeated points are deduplicated before sample count check', () => {
  const a = { x: 200, y: 500 };
  const b = { x: 700, y: 500 };
  const repeated = Array.from({ length: 20 }, () => ({ x: 200, y: 500 }));
  assert.equal(evaluatePerfectLineStroke(repeated, a, b).reason, 'TOO_FEW_SAMPLES');
});

test('G05-05: tiny deviation between endpoints prevents 100.00% via exact cross-product check', () => {
  const a = { x: 200, y: 500 };
  const b = { x: 700, y: 500 };
  const pts = makeLine(a, b, 11);
  pts[5] = { x: 450, y: 500.0001 };
  const res = evaluatePerfectLineStroke(pts, a, b);
  assert.equal(res.valid, true);
  assert.equal(res.isExactPerfect, false);
  assert.ok(res.rawError > 0);
  assert.notEqual(
    formatScoreResult(calculateScore({ rawError: res.rawError, scale: res.scale })),
    '100,00%',
  );
});

test('G05-06: deterministic challenge stays padded away from board edges', () => {
  const c1 = generatePerfectLineChallenge('line-seed-42');
  const c2 = generatePerfectLineChallenge('line-seed-42');
  assert.deepEqual(c1, c2);
  assert.ok(c1.a.x >= 130 && c1.a.x <= 870);
  assert.ok(c1.b.y >= 130 && c1.b.y <= 870);
  assert.ok(c1.length >= 400);
});
