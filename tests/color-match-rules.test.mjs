import assert from 'node:assert/strict';
import test from 'node:test';
import { formatScore } from '../src/core/scoring/index.ts';
import { comparePreviousAttempt, createGameResult } from '../src/core/results/index.ts';
import {
  COLOR_MATCH_DEFINITION,
  COLOR_MATCH_SCALE,
  evaluateColorMatch,
  generateColorMatchChallenge,
  getReadableTextColor,
  rgbToCss,
  rgbToHex,
  areRgbEqual,
} from '../src/games/color-match/index.ts';

test('G09: exact RGB equality gives 100.00% and isPerfect=true', () => {
  const res = evaluateColorMatch({ r: 120, g: 45, b: 200 }, { r: 120, g: 45, b: 200 });
  assert.equal(res.rawError, 0);
  assert.equal(res.score, 100);
  assert.equal(res.isPerfect, true);
  assert.equal(formatScore(res.score), '100,00%');
  assert.equal(res.targetHex, '#782DC8');
  assert.equal(res.selectedHex, '#782DC8');
  for (const ch of res.channelDiffs) {
    assert.equal(ch.delta, 0);
    assert.match(ch.correctionText, /chính xác/);
  }
});

test('G09: black vs white produces exactly 0.00%', () => {
  const res = evaluateColorMatch({ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 });
  assert.ok(Math.abs(res.rawError - COLOR_MATCH_SCALE) < 1e-12);
  assert.equal(res.score, 0);
  assert.equal(res.isPerfect, false);
  assert.equal(formatScore(res.score), '0,00%');
});

test('G09: one channel off by 1 is never 100%, two channels off by 1 displays 99,68%', () => {
  const oneOff = evaluateColorMatch({ r: 100, g: 100, b: 100 }, { r: 101, g: 100, b: 100 });
  assert.equal(oneOff.rawError, 1);
  assert.equal(oneOff.isPerfect, false);
  assert.ok(oneOff.score < 100);

  const twoOff = evaluateColorMatch({ r: 100, g: 100, b: 100 }, { r: 101, g: 99, b: 100 });
  assert.ok(Math.abs(twoOff.rawError - Math.SQRT2) < 1e-12);
  assert.equal(twoOff.isPerfect, false);
  assert.equal(formatScore(twoOff.score), '99,68%');
});

test('G09: channel correction direction wording is exact', () => {
  const res = evaluateColorMatch({ r: 100, g: 100, b: 100 }, { r: 99, g: 103, b: 100 });
  assert.equal(res.channelDiffs[0].correctionText, 'Tăng đỏ 1 đơn vị.');
  assert.equal(res.channelDiffs[1].correctionText, 'Giảm xanh lá 3 đơn vị.');
  assert.equal(res.channelDiffs[2].correctionText, 'Kênh xanh dương đã chính xác.');
});

test('G09: rejects NaN, Infinity, non-integers, and out-of-range RGB values', () => {
  const valid = { r: 10, g: 20, b: 30 };
  const badColors = [
    { r: NaN, g: 20, b: 30 },
    { r: Infinity, g: 20, b: 30 },
    { r: -1, g: 20, b: 30 },
    { r: 256, g: 20, b: 30 },
    { r: 10.5, g: 20, b: 30 },
    { r: 10, g: 20, b: 300 },
  ];
  for (const bad of badColors) {
    assert.throws(() => evaluateColorMatch(valid, bad));
    assert.throws(() => evaluateColorMatch(bad, valid));
  }
});

test('G09: deterministic seeded generation ensures initial !== target and valid integers', () => {
  const a = generateColorMatchChallenge('seed-color-1');
  const b = generateColorMatchChallenge('seed-color-1');
  assert.deepEqual(a, b);
  for (let i = 0; i < 50; i += 1) {
    const ch = generateColorMatchChallenge(`seed-${i}`);
    assert.equal(areRgbEqual(ch.target, ch.initial), false);
    assert.match(rgbToHex(ch.target), /^#[0-9A-F]{6}$/);
    assert.match(rgbToCss(ch.target), /^rgb\(\d+, \d+, \d+\)$/);
  }
  assert.equal(getReadableTextColor({ r: 0, g: 0, b: 0 }), '#ffffff');
  assert.equal(getReadableTextColor({ r: 255, g: 255, b: 255 }), '#231a42');
});

test('G09: compatible record comparison tracks improvement accurately', () => {
  const prev = createGameResult({
    gameId: COLOR_MATCH_DEFINITION.id,
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: COLOR_MATCH_DEFINITION.difficulty,
    inputType: 'mouse',
    rawError: 10,
    scale: COLOR_MATCH_SCALE,
    unit: COLOR_MATCH_DEFINITION.unit,
    playedAt: '2026-12-25T00:00:00.000Z',
    summaryText: 'Test 1',
  });
  const curr = createGameResult({
    gameId: COLOR_MATCH_DEFINITION.id,
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: COLOR_MATCH_DEFINITION.difficulty,
    inputType: 'mouse',
    rawError: 2,
    scale: COLOR_MATCH_SCALE,
    unit: COLOR_MATCH_DEFINITION.unit,
    playedAt: '2026-12-25T00:01:00.000Z',
    summaryText: 'Test 2',
  });
  const cmp = comparePreviousAttempt(curr, prev);
  assert.equal(cmp.state, 'IMPROVED');
  assert.equal(cmp.rawErrorDelta, 8);
});
