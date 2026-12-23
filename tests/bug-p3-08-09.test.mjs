import test from 'node:test';
import assert from 'node:assert/strict';
import { createGameResult } from '../src/core/results/index.ts';
import {
  buildPerfectSecondShareText,
  evaluatePerfectSecondTiming,
  extractPerfectSecondMetadata,
  extractValidRecentAttempts,
} from '../src/games/perfect-second/index.ts';

function makeResult({
  rawError,
  elapsedMs,
  deltaMs,
  targetMs = 10000,
  includeMeta = true,
}) {
  const input = {
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError,
    scale: 10000,
    unit: 'ms',
    playedAt: '2026-12-22T12:00:00.000Z',
    summaryText: 'Regression test result',
  };

  if (includeMeta) {
    input.meta = {
      elapsedMs,
      deltaMs,
      targetMs,
    };
  }

  return createGameResult(input);
}

test('BUG-P3-08-01: rejects reproduced contradictory zero-error metadata (10000.0000005 with deltaMs=0, rawError=0)', () => {
  const contradictory = makeResult({
    rawError: 0,
    elapsedMs: 10000.0000005,
    deltaMs: 0,
    targetMs: 10000,
  });

  assert.equal(extractPerfectSecondMetadata(contradictory), null);
  assert.equal(extractValidRecentAttempts([contradictory]).length, 0);
});

test('BUG-P3-08-02: rejects tiny sub-ULP non-zero elapsedMs paired with zero deltaMs or zero rawError', () => {
  const slightlyOver = makeResult({
    rawError: 0,
    elapsedMs: 10000 + 1e-9,
    deltaMs: 0,
  });
  const slightlyUnder = makeResult({
    rawError: 0,
    elapsedMs: 10000 - 1e-9,
    deltaMs: 0,
  });
  const exactElapsedNonZeroDelta = makeResult({
    rawError: 1e-7,
    elapsedMs: 10000,
    deltaMs: 1e-7,
  });

  assert.equal(extractPerfectSecondMetadata(slightlyOver), null);
  assert.equal(extractPerfectSecondMetadata(slightlyUnder), null);
  assert.equal(extractPerfectSecondMetadata(exactElapsedNonZeroDelta), null);
});

test('BUG-P3-08-03: rejects non-zero deltaMs that disagrees with elapsedMs - targetMs or rawError within old 1e-6 epsilon', () => {
  const mismatchedDelta = makeResult({
    rawError: 0.0000001,
    elapsedMs: 10000.0000005,
    deltaMs: 0.0000001,
  });
  const mismatchedRawError = makeResult({
    rawError: 0.0000004,
    elapsedMs: 10000.0000005,
    deltaMs: 0.0000005,
  });
  const wrongSign = makeResult({
    rawError: 0.0000005,
    elapsedMs: 10000.0000005,
    deltaMs: -0.0000005,
  });

  assert.equal(extractPerfectSecondMetadata(mismatchedDelta), null);
  assert.equal(extractPerfectSecondMetadata(mismatchedRawError), null);
  assert.equal(extractPerfectSecondMetadata(wrongSign), null);
});

test('BUG-P3-08-04: preserves legitimate fractional milliseconds and exact 10000 ms', () => {
  const exactEval = evaluatePerfectSecondTiming(250, 10250);
  const exactResult = createGameResult({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: exactEval.rawError,
    scale: exactEval.scale,
    unit: 'ms',
    playedAt: '2026-12-22T12:00:00.000Z',
    summaryText: exactEval.summaryText,
    meta: {
      elapsedMs: exactEval.elapsedMs,
      deltaMs: exactEval.deltaMs,
      targetMs: exactEval.targetMs,
    },
  });
  const exactMeta = extractPerfectSecondMetadata(exactResult);
  assert.deepEqual(exactMeta, {
    elapsedMs: 10000,
    deltaMs: 0,
    targetMs: 10000,
  });

  const fracEval = evaluatePerfectSecondTiming(1000.125, 11000.275);
  const fracResult = createGameResult({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'touch',
    rawError: fracEval.rawError,
    scale: fracEval.scale,
    unit: 'ms',
    playedAt: '2026-12-22T12:00:00.000Z',
    summaryText: fracEval.summaryText,
    meta: {
      elapsedMs: fracEval.elapsedMs,
      deltaMs: fracEval.deltaMs,
      targetMs: fracEval.targetMs,
    },
  });
  const fracMeta = extractPerfectSecondMetadata(fracResult);
  assert.ok(fracMeta !== null);
  assert.equal(fracMeta.elapsedMs, fracEval.elapsedMs);
  assert.equal(fracMeta.deltaMs, fracEval.deltaMs);

  const literalFrac = makeResult({
    rawError: 0.1,
    elapsedMs: 10000.1,
    deltaMs: 0.1,
  });
  assert.deepEqual(extractPerfectSecondMetadata(literalFrac), {
    elapsedMs: 10000.1,
    deltaMs: 0.1,
    targetMs: 10000,
  });
});

test('BUG-P3-08-05: preserves valid JSON round-trip results including fractional ms', () => {
  const evalRes = evaluatePerfectSecondTiming(123.456, 10123.987);
  const original = createGameResult({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'keyboard',
    rawError: evalRes.rawError,
    scale: evalRes.scale,
    unit: 'ms',
    playedAt: '2026-12-22T12:00:00.000Z',
    summaryText: evalRes.summaryText,
    meta: {
      elapsedMs: evalRes.elapsedMs,
      deltaMs: evalRes.deltaMs,
      targetMs: evalRes.targetMs,
    },
  });

  const roundTripped = JSON.parse(JSON.stringify(original));
  const extracted = extractPerfectSecondMetadata(roundTripped);
  assert.ok(extracted !== null);
  assert.equal(extracted.elapsedMs, original.meta.elapsedMs);
  assert.equal(extracted.deltaMs, original.meta.deltaMs);
  assert.equal(extracted.targetMs, 10000);
});

test('BUG-P3-09-01: buildPerfectSecondShareText uses neutral deviation wording when metadata is missing', () => {
  const noMeta = makeResult({
    rawError: 37,
    includeMeta: false,
  });

  const shareText = buildPerfectSecondShareText(noMeta);
  assert.equal(
    shareText,
    [
      'Tôi vừa đạt 99,63% trong thử thách Đếm 10 giây!',
      'Tôi lệch 37 ms.',
      'Bạn có thể làm tốt hơn không?',
      'Almost100',
    ].join('\n'),
  );
  assert.equal(shareText.includes('sớm'), false);
  assert.equal(shareText.includes('muộn'), false);
});

test('BUG-P3-09-02: buildPerfectSecondShareText uses neutral wording when metadata is invalid or contradictory', () => {
  const badMeta = makeResult({
    rawError: 37,
    elapsedMs: 10037,
    deltaMs: 999,
  });

  const shareText = buildPerfectSecondShareText(badMeta);
  assert.equal(shareText.includes('Tôi lệch 37 ms.'), true);
  assert.equal(shareText.includes('muộn'), false);
  assert.equal(shareText.includes('sớm'), false);
});

test('BUG-P3-09-03: buildPerfectSecondShareText never claims verified perfect timing from contradictory zero-error metadata', () => {
  const contradictoryPerfect = makeResult({
    rawError: 0,
    elapsedMs: 10000.0000005,
    deltaMs: 0,
  });

  const shareText = buildPerfectSecondShareText(contradictoryPerfect);
  assert.equal(shareText.includes('Tôi đã dừng chính xác 10 giây!'), false);
  assert.equal(shareText.includes('Chưa xác minh được độ lệch thời gian.'), true);
  assert.equal(shareText.includes('sớm'), false);
  assert.equal(shareText.includes('muộn'), false);
});

test('BUG-P3-09-04: buildPerfectSecondShareText handles missing metadata with zero rawError without claiming verified timing', () => {
  const unverifiedZero = makeResult({
    rawError: 0,
    includeMeta: false,
  });

  const shareText = buildPerfectSecondShareText(unverifiedZero);
  assert.equal(shareText.includes('Tôi đã dừng chính xác 10 giây!'), false);
  assert.equal(shareText.includes('Chưa xác minh được độ lệch thời gian.'), true);
});

test('BUG-P3-09-05: buildPerfectSecondShareText preserves early, late, and verified exact 10s messages when valid metadata exists', () => {
  const early = makeResult({ rawError: 37, elapsedMs: 9963, deltaMs: -37 });
  const late = makeResult({ rawError: 37, elapsedMs: 10037, deltaMs: 37 });
  const exact = makeResult({ rawError: 0, elapsedMs: 10000, deltaMs: 0 });

  assert.equal(buildPerfectSecondShareText(early).includes('Tôi chỉ sớm 37 ms.'), true);
  assert.equal(buildPerfectSecondShareText(late).includes('Tôi chỉ muộn 37 ms.'), true);
  assert.equal(buildPerfectSecondShareText(exact).includes('Tôi đã dừng chính xác 10 giây!'), true);
});
