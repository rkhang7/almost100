import assert from 'node:assert/strict';
import test from 'node:test';
import { GameEngine } from '../src/core/engine/index.ts';
import {
  areResultsCanonicallyEqual,
  comparePreviousAttempt,
  createGameResult,
  selectPreviousValidAttempt,
} from '../src/core/results/index.ts';
import { formatPercentagePoints } from '../src/core/scoring/index.ts';
import {
  LocalStorageAdapter,
  MemoryStorageAdapter,
} from '../src/core/storage/index.ts';
import {
  FIND_CENTER_DEFINITION,
  detectFindCenterTrend,
  formatAxisDeviation,
  formatFindCenterComparison,
  getFindCenterCorrectionHint,
  getFindCenterFeedback,
  getFindCenterMoveInstruction,
} from '../src/games/find-center/index.ts';
import {
  PERFECT_CIRCLE_DEFINITION,
  detectPerfectCircleTrend,
  formatPerfectCircleComparison,
  getPerfectCircleAdvice,
  getPerfectCircleFeedback,
} from '../src/games/perfect-circle/index.ts';
import {
  PERFECT_SECOND_DEFINITION,
  detectPerfectSecondExtendedTrend,
  formatPerfectSecondComparison,
  getPerfectSecondFeedback,
} from '../src/games/perfect-second/index.ts';

function makeCircleResult({
  rawError = 10,
  scale = 250,
  rmsError = rawError / 0.8,
  closureGap = 0,
  rulesVersion = 1,
  scoringVersion = 1,
  difficulty = 'standard',
  inputType = 'mouse',
  unit = 'grid-unit',
  playedAt = '2026-12-24T10:00:00.000Z',
  seed,
} = {}) {
  const effectiveRms = rawError === 0 ? 0 : rmsError;
  const effectiveGap = rawError === 0 ? 0 : closureGap;
  const computedRaw =
    rawError === 0 ? 0 : 0.8 * effectiveRms + 0.2 * effectiveGap;
  return createGameResult({
    gameId: 'perfect-circle',
    rulesVersion,
    scoringVersion,
    difficulty,
    inputType,
    rawError: computedRaw,
    scale,
    unit,
    playedAt,
    seed,
    summaryText: 'Circle test',
    meta: {
      radius: scale,
      rmsError: effectiveRms,
      closureGap: effectiveGap,
      maxDeviation: effectiveRms,
      signedMaxDeviation: effectiveRms,
      occupiedBins: 300,
      sampleCount: 120,
      netAngleDegrees: 360,
      totalAngularMovementDegrees: 360,
    },
  });
}

function makeCenterResult({
  centerX = 500,
  centerY = 500,
  selectedX = 500,
  selectedY = 500,
  radius = 250,
  inputType = 'mouse',
  playedAt = '2026-12-24T10:00:00.000Z',
  seed,
} = {}) {
  const dx = selectedX - centerX;
  const dy = selectedY - centerY;
  const rawError = dx === 0 && dy === 0 ? 0 : Math.hypot(dx, dy);
  return createGameResult({
    gameId: 'find-center',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType,
    rawError,
    scale: radius,
    unit: 'grid-unit',
    playedAt,
    seed,
    summaryText: 'Center test',
    meta: { centerX, centerY, selectedX, selectedY, radius, dx, dy },
  });
}

function makeSecondResult({
  elapsedMs = 10000,
  inputType = 'mouse',
  playedAt = '2026-12-24T10:00:00.000Z',
  rulesVersion = 1,
} = {}) {
  const deltaMs = elapsedMs - 10000 === 0 ? 0 : elapsedMs - 10000;
  const rawError = deltaMs === 0 ? 0 : Math.abs(deltaMs);
  return createGameResult({
    gameId: 'perfect-second',
    rulesVersion,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType,
    rawError,
    scale: 10000,
    unit: 'ms',
    playedAt,
    summaryText: 'Second test',
    meta: { elapsedMs, deltaMs, targetMs: 10000 },
  });
}

function toCircleAttempt(result) {
  return {
    result,
    meta: result.meta,
    formattedScore: `${result.score}`,
    formattedRms: `${result.meta.rmsError}`,
    formattedClosureGap: `${result.meta.closureGap}`,
    relativeRmsPercent: '0%',
  };
}

function toCenterAttempt(result) {
  return {
    result,
    meta: result.meta,
    direction: 'exact',
    axisLabels: formatAxisDeviation(result.meta.dx, result.meta.dy),
    formattedError: `${result.rawError}`,
    formattedScore: `${result.score}`,
  };
}

function toSecondAttempt(result) {
  return {
    result,
    elapsedMs: result.meta.elapsedMs,
    deltaMs: result.meta.deltaMs,
    targetMs: 10000,
    direction:
      result.meta.deltaMs === 0
        ? 'exact'
        : result.meta.deltaMs < 0
          ? 'early'
          : 'late',
    formattedElapsed: `${result.meta.elapsedMs}`,
    formattedDeviation: `${result.meta.deltaMs}`,
    formattedScore: `${result.score}`,
  };
}

test('COMPARE-01: no previous attempt returns NO_PREVIOUS and omits message', () => {
  const current = makeSecondResult({ elapsedMs: 10037 });
  assert.equal(selectPreviousValidAttempt(current, []), null);
  const cmp = comparePreviousAttempt(current, null);
  assert.equal(cmp.state, 'NO_PREVIOUS');
  assert.equal(cmp.previous, null);
  assert.equal(formatPerfectSecondComparison(cmp), null);
  assert.equal(formatPerfectCircleComparison(cmp), null);
  assert.equal(formatFindCenterComparison(cmp), null);
});

test('COMPARE-02: current result is never compared against itself', () => {
  const current = makeSecondResult({ elapsedMs: 10037 });
  assert.equal(selectPreviousValidAttempt(current, [current]), null);

  // Cloned copy when alreadyPersisted === true must also be excluded
  const cloned = createGameResult(current);
  assert.equal(
    selectPreviousValidAttempt(current, [cloned], { alreadyPersisted: true }),
    null,
  );
});

test('COMPARE-03: identical score in different records selects the other record', () => {
  const older = makeSecondResult({
    elapsedMs: 9980,
    playedAt: '2026-12-24T10:00:00.000Z',
  });
  const newer = makeSecondResult({
    elapsedMs: 10020,
    playedAt: '2026-12-24T10:01:00.000Z',
  });
  assert.equal(older.score, newer.score);
  const prev = selectPreviousValidAttempt(newer, [newer, older], {
    alreadyPersisted: true,
  });
  assert.equal(prev, older);
  const cmp = comparePreviousAttempt(newer, prev);
  assert.equal(cmp.state, 'UNCHANGED');
  assert.equal(cmp.exactTie, true);
});

test('COMPARE-04: same timestamp different records stay distinct in both persistence modes', () => {
  const ts = '2026-12-24T10:00:00.000Z';
  const older = makeSecondResult({ elapsedMs: 10050, playedAt: ts });
  const newer = makeSecondResult({ elapsedMs: 10010, playedAt: ts });

  // Already persisted (newest first: [newerClone, olderClone])
  const prevPersisted = selectPreviousValidAttempt(
    newer,
    [createGameResult(newer), createGameResult(older)],
    { alreadyPersisted: true },
  );
  assert.ok(areResultsCanonicallyEqual(prevPersisted, older));

  // Identical score AND identical timestamp across two distinct attempts
  const dupA = makeSecondResult({ elapsedMs: 10037, playedAt: ts });
  const dupB = makeSecondResult({ elapsedMs: 10037, playedAt: ts });
  const prevDupPersisted = selectPreviousValidAttempt(
    dupB,
    [createGameResult(dupB), createGameResult(dupA)],
    { alreadyPersisted: true },
  );
  assert.ok(prevDupPersisted !== null);

  // Unpersisted mode preserves an existing identical record
  const prevDupUnpersisted = selectPreviousValidAttempt(
    dupB,
    [createGameResult(dupA)],
    { alreadyPersisted: false },
  );
  assert.ok(prevDupUnpersisted !== null);
});

test('COMPARE-05: cancelled round entries are excluded from selection', () => {
  const valid = makeSecondResult({
    elapsedMs: 10050,
    playedAt: '2026-12-24T10:00:00.000Z',
  });
  const cancelled = {
    ...makeSecondResult({
      elapsedMs: 10010,
      playedAt: '2026-12-24T10:01:00.000Z',
    }),
    status: 'cancelled',
  };
  const current = makeSecondResult({
    elapsedMs: 10020,
    playedAt: '2026-12-24T10:02:00.000Z',
  });
  assert.equal(
    selectPreviousValidAttempt(current, [current, cancelled, valid]),
    valid,
  );
});

test('COMPARE-06: invalid/corrupted round entries are excluded from selection', () => {
  const valid = makeSecondResult({
    elapsedMs: 10040,
    playedAt: '2026-12-24T10:00:00.000Z',
  });
  const malformed = {
    gameId: 'perfect-second',
    rawError: Number.NaN,
    status: 'completed',
  };
  const current = makeSecondResult({
    elapsedMs: 10020,
    playedAt: '2026-12-24T10:02:00.000Z',
  });
  assert.equal(
    selectPreviousValidAttempt(current, [current, malformed, null, undefined, valid]),
    valid,
  );
});

test('COMPARE-07: incompatible scoring versions are NOT_COMPARABLE and excluded', () => {
  const current = makeSecondResult({ elapsedMs: 10010 });
  const badScoring = { ...makeSecondResult({ elapsedMs: 10050 }), scoringVersion: 2 };
  assert.equal(selectPreviousValidAttempt(current, [current, badScoring]), null);
  assert.equal(comparePreviousAttempt(current, badScoring).state, 'NOT_COMPARABLE');
});

test('COMPARE-08: incompatible rules versions are NOT_COMPARABLE and excluded', () => {
  const v2 = makeSecondResult({ elapsedMs: 10010, rulesVersion: 2 });
  const v1 = makeSecondResult({ elapsedMs: 10050, rulesVersion: 1 });
  assert.equal(selectPreviousValidAttempt(v2, [v2, v1]), null);
  assert.equal(comparePreviousAttempt(v2, v1).state, 'NOT_COMPARABLE');
});

test('COMPARE-09: incompatible input groups and units are excluded', () => {
  const mouse = makeSecondResult({ elapsedMs: 10010, inputType: 'mouse' });
  const touch = makeSecondResult({ elapsedMs: 10050, inputType: 'touch' });
  const circle = makeCircleResult({ rawError: 10, scale: 250 });
  assert.equal(selectPreviousValidAttempt(mouse, [mouse, touch, circle]), null);
  assert.equal(comparePreviousAttempt(mouse, touch).state, 'NOT_COMPARABLE');
  assert.equal(comparePreviousAttempt(mouse, circle).state, 'NOT_COMPARABLE');
});

test('COMPARE-10: legacy records are isolated from modern comparison', () => {
  const legacyRecord = { g: 2, n: 99.12, t: 1735000000000 };
  const current = makeSecondResult({ elapsedMs: 10037 });
  assert.equal(selectPreviousValidAttempt(current, [current, legacyRecord]), null);
  assert.equal(comparePreviousAttempt(current, legacyRecord).state, 'NOT_COMPARABLE');
});

test('COMPARE-11: G01 improved reports percentage points accurately', () => {
  // Previous: 96.20% (rawError = 9.5, R = 250)
  // Current:  98.75% (rawError = 3.125, R = 250)
  const prev = makeCircleResult({ rmsError: 9.5 / 0.8, scale: 250 });
  const curr = makeCircleResult({ rmsError: 3.125 / 0.8, scale: 250 });
  assert.equal(prev.score, 96.2);
  assert.equal(curr.score, 98.75);
  const msg = formatPerfectCircleComparison(comparePreviousAttempt(curr, prev));
  assert.ok(msg !== null);
  assert.equal(msg.state, 'IMPROVED');
  assert.equal(msg.symbol, '▲');
  assert.equal(msg.text, 'Tăng 2,55 điểm phần trăm so với lượt trước.');
});

test('COMPARE-12: G01 regressed reports percentage-point decrease accurately', () => {
  const prev = makeCircleResult({ rmsError: 9.5 / 0.8, scale: 250 }); // 96.20%
  const curr = makeCircleResult({ rmsError: 10.3 / 0.8, scale: 250 }); // 95.88%
  const msg = formatPerfectCircleComparison(comparePreviousAttempt(curr, prev));
  assert.ok(msg !== null);
  assert.equal(msg.state, 'REGRESSED');
  assert.equal(msg.symbol, '▼');
  assert.equal(msg.text, 'Giảm 0,32 điểm phần trăm so với lượt trước.');
});

test('COMPARE-13: G01 equal raw accuracy reports exact tie', () => {
  const prev = makeCircleResult({ rmsError: 5, scale: 250 });
  const curr = makeCircleResult({ rmsError: 5, scale: 250 });
  const msg = formatPerfectCircleComparison(comparePreviousAttempt(curr, prev));
  assert.ok(msg !== null);
  assert.equal(msg.state, 'UNCHANGED');
  assert.equal(msg.symbol, '=');
  assert.equal(msg.text, 'Độ chính xác bằng lượt trước.');
});

test('COMPARE-14: G01 same displayed score (99,99%) with different raw error does NOT claim tie', () => {
  const prev = makeCircleResult({ rmsError: 0.025, scale: 250 }); // raw=0.02 -> 99.992 -> clamped 99.99
  const curr = makeCircleResult({ rmsError: 0.0125, scale: 250 }); // raw=0.01 -> 99.996 -> clamped 99.99
  assert.equal(prev.score, 99.99);
  assert.equal(curr.score, 99.99);
  const cmp = comparePreviousAttempt(curr, prev);
  assert.equal(cmp.state, 'IMPROVED');
  assert.equal(cmp.displayedScoreTied, true);
  assert.equal(cmp.exactTie, false);
  const msg = formatPerfectCircleComparison(cmp);
  assert.ok(msg !== null);
  assert.equal(msg.state, 'IMPROVED');
  assert.equal(msg.text.includes('bằng lượt trước'), false);
  assert.equal(msg.text, 'Độ chính xác nhỉnh hơn lượt trước.');
});

test('COMPARE-15: G02 different radius compares in percentage points without raw distance claim', () => {
  const prev = makeCenterResult({ selectedX: 520, selectedY: 500, radius: 200 }); // 90.00%
  const curr = makeCenterResult({ selectedX: 520, selectedY: 500, radius: 300 }); // 93.333...%
  const cmp = comparePreviousAttempt(curr, prev);
  assert.equal(cmp.sameScale, false);
  assert.equal(cmp.rawErrorDelta, null);
  const msg = formatFindCenterComparison(cmp);
  assert.ok(msg !== null);
  assert.equal(msg.state, 'IMPROVED');
  assert.equal(msg.text.includes('điểm phần trăm'), true);
  assert.equal(msg.text.includes('đơn vị'), false);
  assert.equal(msg.text.includes('giảm '), false);
});

test('COMPARE-16: G02 same radius reports exact distance improvement', () => {
  const prev = makeCenterResult({ selectedX: 505, selectedY: 500, radius: 250 });
  const curr = makeCenterResult({ selectedX: 503, selectedY: 500, radius: 250 });
  const msg = formatFindCenterComparison(comparePreviousAttempt(curr, prev));
  assert.ok(msg !== null);
  assert.equal(msg.state, 'IMPROVED');
  assert.equal(msg.text, 'Bạn đã gần tâm hơn 2 đơn vị.');
});

test('COMPARE-17: G02 previous normalizedError > 1 never prints > 100% reduction', () => {
  const prev = makeCenterResult({
    centerX: 250,
    centerY: 500,
    selectedX: 750,
    selectedY: 500,
    radius: 220, // normalizedError ≈ 2.27
  });
  const curr = makeCenterResult({
    centerX: 500,
    centerY: 500,
    selectedX: 501,
    selectedY: 500,
    radius: 300, // score ≈ 99.67%
  });
  const cmp = comparePreviousAttempt(curr, prev);
  assert.equal(cmp.previousErrorExceededScale, true);
  const msg = formatFindCenterComparison(cmp);
  assert.ok(msg !== null);
  assert.equal(msg.state, 'IMPROVED');
  assert.equal(msg.text.includes('186'), false);
  assert.equal(msg.text.includes('226'), false);
  assert.equal(msg.text.includes('điểm phần trăm'), true);
  assert.equal(msg.text.includes('100,'), false);
});

test('COMPARE-18: G02 both scores clamped to zero uses truthful non-numeric wording', () => {
  const prev = makeCenterResult({
    centerX: 250,
    centerY: 500,
    selectedX: 800,
    selectedY: 500,
    radius: 220, // 0%, norm = 2.5
  });
  const curr = makeCenterResult({
    centerX: 250,
    centerY: 500,
    selectedX: 600,
    selectedY: 500,
    radius: 220, // 0%, norm = 1.59
  });
  const cmp = comparePreviousAttempt(curr, prev);
  assert.equal(cmp.bothClampedToZero, true);
  assert.equal(cmp.state, 'IMPROVED');
  const msg = formatFindCenterComparison(cmp);
  assert.ok(msg !== null);
  assert.equal(msg.text, 'Bạn đã gần tâm hơn so với lượt trước.');
  assert.equal(/\d/.test(msg.text), false);

  const worse = formatFindCenterComparison(comparePreviousAttempt(prev, curr));
  assert.ok(worse !== null);
  assert.equal(worse.state, 'REGRESSED');
  assert.equal(worse.text, 'Bạn chọn xa tâm hơn so với lượt trước.');
});

test('COMPARE-19: G02 move instruction is consistent across all 8 directions plus single axes', () => {
  assert.equal(getFindCenterMoveInstruction(1, 0), 'Dịch sang trái 1 đơn vị.');
  assert.equal(getFindCenterMoveInstruction(-2, 0), 'Dịch sang phải 2 đơn vị.');
  assert.equal(getFindCenterMoveInstruction(0, 3), 'Dịch lên trên 3 đơn vị.');
  assert.equal(getFindCenterMoveInstruction(0, -4), 'Dịch xuống dưới 4 đơn vị.');
  assert.equal(
    getFindCenterMoveInstruction(1, 3),
    'Dịch sang trái 1 đơn vị và lên trên 3 đơn vị.',
  );
  assert.equal(
    getFindCenterMoveInstruction(-1, 3),
    'Dịch sang phải 1 đơn vị và lên trên 3 đơn vị.',
  );
  assert.equal(
    getFindCenterMoveInstruction(2, -5),
    'Dịch sang trái 2 đơn vị và xuống dưới 5 đơn vị.',
  );
  assert.equal(
    getFindCenterMoveInstruction(-2, -5),
    'Dịch sang phải 2 đơn vị và xuống dưới 5 đơn vị.',
  );

  // Consistent with getFindCenterCorrectionHint frame of reference
  assert.equal(
    getFindCenterCorrectionHint(1, 3),
    'Tâm thật nằm phía trên bên trái điểm bạn chọn.',
  );
});

test('COMPARE-20: G02 exact center omits all corrective directions', () => {
  assert.equal(getFindCenterMoveInstruction(0, 0), null);
  assert.equal(getFindCenterCorrectionHint(0, 0), null);
});

test('COMPARE-21: G03 early-to-late switch that reduces |error| is IMPROVED', () => {
  const prev = makeSecondResult({ elapsedMs: 9950 }); // error 50 ms
  const curr = makeSecondResult({ elapsedMs: 10010 }); // error 10 ms
  const msg = formatPerfectSecondComparison(comparePreviousAttempt(curr, prev));
  assert.ok(msg !== null);
  assert.equal(msg.state, 'IMPROVED');
  assert.equal(msg.symbol, '▲');
  assert.equal(msg.text, 'Bạn chính xác hơn lượt trước 40 ms.');
});

test('COMPARE-22: G03 early-to-late switch that increases |error| is REGRESSED', () => {
  const prev = makeSecondResult({ elapsedMs: 9980 }); // error 20 ms
  const curr = makeSecondResult({ elapsedMs: 10045 }); // error 45 ms
  const msg = formatPerfectSecondComparison(comparePreviousAttempt(curr, prev));
  assert.ok(msg !== null);
  assert.equal(msg.state, 'REGRESSED');
  assert.equal(msg.symbol, '▼');
  assert.equal(msg.text, 'Chệch hơn lượt trước 25 ms.');
});

test('COMPARE-23: G03 equal absolute deviation (early vs late) is UNCHANGED', () => {
  const prev = makeSecondResult({ elapsedMs: 9980 });
  const curr = makeSecondResult({ elapsedMs: 10020 });
  const msg = formatPerfectSecondComparison(comparePreviousAttempt(curr, prev));
  assert.ok(msg !== null);
  assert.equal(msg.state, 'UNCHANGED');
  assert.equal(msg.symbol, '=');
  assert.equal(msg.text, 'Độ chính xác bằng lượt trước.');
});

test('COMPARE-24: G03 perfect after non-perfect reports exact improvement', () => {
  const prev = makeSecondResult({ elapsedMs: 10037 });
  const curr = makeSecondResult({ elapsedMs: 10000 });
  const msg = formatPerfectSecondComparison(comparePreviousAttempt(curr, prev));
  assert.ok(msg !== null);
  assert.equal(msg.state, 'IMPROVED');
  assert.equal(msg.text, 'Bạn chính xác hơn lượt trước 37 ms.');
});

test('COMPARE-25: G03 tiny positive improvement formats as dưới 0,01 ms without +0,00', () => {
  const prev = makeSecondResult({ elapsedMs: 10000.006 });
  const curr = makeSecondResult({ elapsedMs: 10000.002 });
  const msg = formatPerfectSecondComparison(comparePreviousAttempt(curr, prev));
  assert.ok(msg !== null);
  assert.equal(msg.state, 'IMPROVED');
  assert.equal(msg.text, 'Chính xác hơn dưới 0,01 ms.');
  assert.equal(msg.text.includes('0,00'), false);
});

test('COMPARE-26: no negative zero, +0,00, -0,00, NaN, or Infinity in outputs', () => {
  assert.equal(Object.is(formatPercentagePoints(-0), '0,00'), true);
  assert.equal(formatPercentagePoints(0.004), '< 0,01');
  const prev = makeCircleResult({ rmsError: 10, scale: 250 });
  const curr = makeCircleResult({ rmsError: 9.999, scale: 250 });
  const cmp = comparePreviousAttempt(curr, prev);
  assert.equal(Object.is(cmp.rawErrorDelta, -0), false);
  assert.equal(Object.is(cmp.normalizedErrorDelta, -0), false);
  assert.equal(Object.is(cmp.scorePointsDelta, -0), false);
  const msg = formatPerfectCircleComparison(cmp);
  assert.ok(msg !== null);
  assert.equal(msg.text.includes('−0'), false);
  assert.equal(msg.text.includes('-0'), false);
  assert.equal(msg.text.includes('NaN'), false);
  assert.equal(msg.text.includes('Infinity'), false);
});

test('COMPARE-27: exact 100% invariant preserved — positive error never ties perfect', () => {
  const perfect = makeSecondResult({ elapsedMs: 10000 });
  const tinyErr = makeSecondResult({ elapsedMs: 10000.0001 });
  assert.equal(perfect.isPerfect, true);
  assert.equal(tinyErr.isPerfect, false);
  const cmp = comparePreviousAttempt(tinyErr, perfect);
  assert.equal(cmp.state, 'REGRESSED');
  assert.equal(cmp.exactTie, false);
});

test('COMPARE-28: invalid numerical data returns NOT_COMPARABLE safely without throwing', () => {
  const valid = makeSecondResult({ elapsedMs: 10020 });
  assert.equal(comparePreviousAttempt(null, valid).state, 'NOT_COMPARABLE');
  assert.equal(
    comparePreviousAttempt({ ...valid, rawError: Number.NaN }, valid).state,
    'NOT_COMPARABLE',
  );
  assert.equal(
    comparePreviousAttempt(valid, { ...valid, scale: Number.POSITIVE_INFINITY })
      .state,
    'NOT_COMPARABLE',
  );
  assert.equal(getFindCenterMoveInstruction(Number.NaN, 1), null);
  assert.equal(getFindCenterMoveInstruction(1, Number.POSITIVE_INFINITY), null);
  assert.equal(formatPercentagePoints(Number.NaN), '—');
  assert.equal(formatPercentagePoints(-1), '—');
});

test('COMPARE-29: GameEngine preserves exact previousAttempt even when history truncates at 20', () => {
  let tick = 0;
  const clock = {
    now: () => tick,
    isoNow: () => new Date(Date.UTC(2026, 11, 24, 10, 0, tick)).toISOString(),
  };
  const storage = new MemoryStorageAdapter();
  const engine = new GameEngine({
    definition: PERFECT_SECOND_DEFINITION,
    storage,
    clock,
  });

  let lastRaw = 0;
  for (let i = 1; i <= 25; i += 1) {
    engine.prepare();
    engine.start();
    lastRaw = i * 5;
    tick += 10;
    const outcome = engine.complete({
      rawError: lastRaw,
      scale: 10000,
      unit: 'ms',
      inputType: 'mouse',
      summaryText: `Attempt ${i}`,
      meta: { elapsedMs: 10000 + lastRaw, deltaMs: lastRaw, targetMs: 10000 },
    });
    assert.equal(outcome.accepted, true);
    if (i === 1) {
      assert.equal(outcome.snapshot.previousAttempt, null);
    } else {
      assert.equal(outcome.snapshot.previousAttempt?.rawError, (i - 1) * 5);
    }
  }
  assert.equal(engine.getHistory('mouse').length, 20);
  assert.equal(engine.getSnapshot().previousAttempt?.rawError, 24 * 5);
});

test('COMPARE-30: storage unavailable falls back to memory while keeping comparison accurate', () => {
  const throwingStorage = {
    getItem: () => {
      throw new Error('SecurityError');
    },
    setItem: () => {
      throw new Error('SecurityError');
    },
    removeItem: () => {
      throw new Error('SecurityError');
    },
  };
  const storage = new LocalStorageAdapter({ storage: throwingStorage });
  assert.equal(storage.getStorageStatus().mode, 'memory');

  let tick = 100;
  const engine = new GameEngine({
    definition: PERFECT_SECOND_DEFINITION,
    storage,
    clock: {
      now: () => tick,
      isoNow: () => new Date(Date.UTC(2026, 11, 24, 11, 0, tick)).toISOString(),
    },
  });

  engine.start();
  const r1 = engine.complete({
    rawError: 50,
    scale: 10000,
    unit: 'ms',
    inputType: 'mouse',
    summaryText: 'R1',
    meta: { elapsedMs: 9950, deltaMs: -50, targetMs: 10000 },
  });
  assert.equal(r1.accepted, true);
  assert.equal(r1.snapshot.previousAttempt, null);

  tick = 200;
  engine.prepare();
  engine.start();
  const r2 = engine.complete({
    rawError: 10,
    scale: 10000,
    unit: 'ms',
    inputType: 'mouse',
    summaryText: 'R2',
    meta: { elapsedMs: 10010, deltaMs: 10, targetMs: 10000 },
  });
  assert.equal(r2.accepted, true);
  assert.equal(r2.snapshot.previousAttempt?.rawError, 50);
  const msg = formatPerfectSecondComparison(
    comparePreviousAttempt(r2.snapshot.session.result, r2.snapshot.previousAttempt),
  );
  assert.equal(msg?.text, 'Bạn chính xác hơn lượt trước 40 ms.');
});

test('TREND-01..09: trend detectors enforce history depth, ties, direction habits, and metadata safety', () => {
  // Insufficient history (< 3)
  assert.equal(detectPerfectSecondExtendedTrend([]), null);
  assert.equal(
    detectPerfectSecondExtendedTrend([
      toSecondAttempt(makeSecondResult({ elapsedMs: 9900 })),
      toSecondAttempt(makeSecondResult({ elapsedMs: 9950 })),
    ]),
    null,
  );

  // Three consecutive early / late
  assert.equal(
    detectPerfectSecondExtendedTrend([
      toSecondAttempt(makeSecondResult({ elapsedMs: 9900 })),
      toSecondAttempt(makeSecondResult({ elapsedMs: 9920 })),
      toSecondAttempt(makeSecondResult({ elapsedMs: 9940 })),
    ])?.kind,
    'all-early',
  );
  assert.equal(
    detectPerfectSecondExtendedTrend([
      toSecondAttempt(makeSecondResult({ elapsedMs: 10040 })),
      toSecondAttempt(makeSecondResult({ elapsedMs: 10020 })),
      toSecondAttempt(makeSecondResult({ elapsedMs: 10080 })),
    ])?.kind,
    'all-late',
  );

  // Mixed timing directions -> no directional trend; 3 improvements across 4 attempts -> improving-streak
  assert.equal(
    detectPerfectSecondExtendedTrend([
      toSecondAttempt(makeSecondResult({ elapsedMs: 10010 })), // 10
      toSecondAttempt(makeSecondResult({ elapsedMs: 9980 })), // 20
      toSecondAttempt(makeSecondResult({ elapsedMs: 10040 })), // 40
      toSecondAttempt(makeSecondResult({ elapsedMs: 9930 })), // 70
    ])?.kind,
    'improving-streak',
  );

  // Tie breaks improvement streak
  assert.equal(
    detectPerfectSecondExtendedTrend([
      toSecondAttempt(makeSecondResult({ elapsedMs: 10010 })),
      toSecondAttempt(makeSecondResult({ elapsedMs: 9990 })), // tie!
      toSecondAttempt(makeSecondResult({ elapsedMs: 10040 })),
      toSecondAttempt(makeSecondResult({ elapsedMs: 9930 })),
    ]),
    null,
  );

  // G02 directional habits
  assert.equal(
    detectFindCenterTrend([
      toCenterAttempt(makeCenterResult({ selectedX: 495, selectedY: 500 })),
      toCenterAttempt(makeCenterResult({ selectedX: 490, selectedY: 502 })),
      toCenterAttempt(makeCenterResult({ selectedX: 498, selectedY: 497 })),
    ])?.kind,
    'all-left',
  );
  assert.equal(
    detectFindCenterTrend([
      toCenterAttempt(makeCenterResult({ selectedX: 500, selectedY: 510 })),
      toCenterAttempt(makeCenterResult({ selectedX: 500, selectedY: 505 })),
      toCenterAttempt(makeCenterResult({ selectedX: 500, selectedY: 502 })),
    ])?.kind,
    'all-down',
  );
  assert.equal(
    detectFindCenterTrend([
      toCenterAttempt(makeCenterResult({ selectedX: 500, selectedY: 495 })),
      toCenterAttempt(makeCenterResult({ selectedX: 500, selectedY: 490 })),
      toCenterAttempt(makeCenterResult({ selectedX: 500, selectedY: 485 })),
    ])?.kind,
    'all-up',
  );

  // G01 4-attempt strict improving streak & closure-gap habit
  assert.equal(
    detectPerfectCircleTrend([
      toCircleAttempt(makeCircleResult({ rmsError: 2 })),
      toCircleAttempt(makeCircleResult({ rmsError: 5 })),
      toCircleAttempt(makeCircleResult({ rmsError: 9 })),
      toCircleAttempt(makeCircleResult({ rmsError: 15 })),
    ])?.kind,
    'improving-streak',
  );
  assert.equal(
    detectPerfectCircleTrend([
      toCircleAttempt(makeCircleResult({ rmsError: 2, closureGap: 40 })),
      toCircleAttempt(makeCircleResult({ rmsError: 1, closureGap: 30 })),
      toCircleAttempt(makeCircleResult({ rmsError: 3, closureGap: 50 })),
    ])?.kind,
    'closure-gap-dominant',
  );

  // Perfect result suppresses inappropriate advice
  assert.equal(
    getPerfectCircleAdvice({
      isPerfect: true,
      rmsError: 0,
      closureGap: 0,
      worstDeviation: null,
    }),
    null,
  );
  assert.equal(getPerfectCircleFeedback({ isPerfect: true, score: 100, rmsError: 0, closureGap: 0 }), 'Vòng tròn hoàn hảo tuyệt đối!');
  assert.equal(getFindCenterFeedback(0, 250), 'Bạn đã tìm đúng tâm tuyệt đối!');
  assert.equal(getPerfectSecondFeedback(0, 0), 'Hoàn hảo tuyệt đối!');
});
