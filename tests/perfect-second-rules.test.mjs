import test from 'node:test';
import assert from 'node:assert/strict';
import { createGameResult } from '../src/core/results/index.ts';
import {
  PERFECT_SECOND_DEFINITION,
  buildPerfectSecondShareText,
  computeRecordImprovementMs,
  detectPerfectSecondTrend,
  evaluatePerfectSecondTiming,
  extractPerfectSecondMetadata,
  extractValidRecentAttempts,
  getPerfectSecondFeedback,
  getShareableGameUrl,
} from '../src/games/perfect-second/index.ts';

function makeValidResult(elapsedMs, playedAt = '2026-12-22T12:00:00.000Z', inputType = 'mouse') {
  const deltaMs = elapsedMs - 10000;
  return createGameResult({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType,
    rawError: Math.abs(deltaMs),
    scale: 10000,
    unit: 'ms',
    playedAt,
    summaryText: `Elapsed ${elapsedMs}`,
    meta: {
      elapsedMs,
      deltaMs,
      targetMs: 10000,
    },
  });
}

test('PS-RULES-01: definition metadata matches PRD and migration spec', () => {
  assert.equal(PERFECT_SECOND_DEFINITION.id, 'perfect-second');
  assert.equal(PERFECT_SECOND_DEFINITION.legacyIndex, 2);
  assert.equal(PERFECT_SECOND_DEFINITION.title, 'Đếm 10 giây');
  assert.equal(PERFECT_SECOND_DEFINITION.initialState, 'READY');
  assert.equal(PERFECT_SECOND_DEFINITION.unit, 'ms');
  assert.equal(PERFECT_SECOND_DEFINITION.difficulty, 'standard');
  assert.equal(PERFECT_SECOND_DEFINITION.scoringVersion, 1);
  assert.equal(PERFECT_SECOND_DEFINITION.rulesVersion, 1);
  assert.equal(PERFECT_SECOND_DEFINITION.implementationStatus, 'migrated');
});

test('PS-RULES-02: all required score examples evaluate and format accurately', () => {
  const cases = [
    [7000, '70,00%', 'early'],
    [9000, '90,00%', 'early'],
    [9500, '95,00%', 'early'],
    [9900, '99,00%', 'early'],
    [9963, '99,63%', 'early'],
    [9990, '99,90%', 'early'],
    [9999, '99,99%', 'early'],
    [9999.9, '99,99%', 'early'],
    [10000, '100,00%', 'exact'],
    [10000.1, '99,99%', 'late'],
    [10001, '99,99%', 'late'],
    [10037, '99,63%', 'late'],
    [10100, '99,00%', 'late'],
    [20000, '0,00%', 'late'],
    [25000, '0,00%', 'late'],
  ];

  for (const [elapsedMs, expectedScore, expectedDirection] of cases) {
    const evalRes = evaluatePerfectSecondTiming(1000, 1000 + elapsedMs);
    assert.equal(evalRes.elapsedMs, elapsedMs);
    assert.equal(evalRes.formattedScore, expectedScore);
    assert.equal(evalRes.direction, expectedDirection);
    assert.equal(evalRes.scoreResult.isPerfect, elapsedMs === 10000);
  }
});

test('PS-RULES-03: exact zero error awards 100,00% and perfect metadata', () => {
  const res = evaluatePerfectSecondTiming(2500.5, 12500.5);
  assert.equal(res.elapsedMs, 10000);
  assert.equal(res.deltaMs, 0);
  assert.equal(res.rawError, 0);
  assert.equal(res.scoreResult.isPerfect, true);
  assert.equal(res.scoreResult.score, 100);
  assert.equal(res.formattedScore, '100,00%');
  assert.equal(res.formattedElapsed, '10,000 s');
  assert.equal(res.formattedDeviation, 'Chính xác 10 giây.');
});

test('PS-RULES-04: tiny positive errors never receive 100% and use approximate seconds formatting', () => {
  const earlyTiny = evaluatePerfectSecondTiming(0, 9999.9);
  assert.equal(earlyTiny.scoreResult.isPerfect, false);
  assert.equal(earlyTiny.formattedScore, '99,99%');
  assert.equal(earlyTiny.formattedElapsed, '≈ 10,000 s');
  assert.equal(earlyTiny.formattedDeviation, 'Sớm 0,1 ms');

  const lateUltraTiny = evaluatePerfectSecondTiming(0, 10000.001);
  assert.equal(lateUltraTiny.scoreResult.isPerfect, false);
  assert.equal(lateUltraTiny.formattedScore, '99,99%');
  assert.equal(lateUltraTiny.formattedElapsed, '≈ 10,000 s');
  assert.equal(lateUltraTiny.formattedDeviation, 'Muộn < 0,01 ms');
});

test('PS-RULES-05: early and late deviations preserve signed delta and direction', () => {
  const early = evaluatePerfectSecondTiming(500, 10463);
  assert.equal(early.elapsedMs, 9963);
  assert.equal(early.deltaMs, -37);
  assert.equal(early.rawError, 37);
  assert.equal(early.direction, 'early');
  assert.equal(early.formattedDeviation, 'Sớm 37 ms');

  const late = evaluatePerfectSecondTiming(500, 10537);
  assert.equal(late.elapsedMs, 10037);
  assert.equal(late.deltaMs, 37);
  assert.equal(late.rawError, 37);
  assert.equal(late.direction, 'late');
  assert.equal(late.formattedDeviation, 'Muộn 37 ms');
});

test('PS-RULES-06: rejects invalid timestamps and negative elapsed duration', () => {
  assert.throws(() => evaluatePerfectSecondTiming(Number.NaN, 10000), TypeError);
  assert.throws(() => evaluatePerfectSecondTiming(1000, Number.POSITIVE_INFINITY), TypeError);
  assert.throws(() => evaluatePerfectSecondTiming('1000', 11000), TypeError);
  assert.throws(() => evaluatePerfectSecondTiming(5000, 4999.9), RangeError);
  assert.throws(() => evaluatePerfectSecondTiming(-Number.MAX_VALUE, Number.MAX_VALUE), RangeError);
});

test('PS-RULES-07: feedback covers all thresholds without contradicting measured time', () => {
  assert.equal(getPerfectSecondFeedback(0, 0), 'Hoàn hảo tuyệt đối!');
  assert.equal(getPerfectSecondFeedback(0.5, -0.5), 'Chỉ thiếu chưa đầy 1 mili giây!');
  assert.equal(getPerfectSecondFeedback(0.99, 0.99), 'Chỉ thiếu chưa đầy 1 mili giây!');
  assert.equal(getPerfectSecondFeedback(1, -1), 'Gần đến mức khó tin!');
  assert.equal(getPerfectSecondFeedback(9.9, 9.9), 'Gần đến mức khó tin!');
  assert.equal(getPerfectSecondFeedback(10, -10), 'Suýt nữa thì hoàn hảo!');
  assert.equal(getPerfectSecondFeedback(37, 37), 'Suýt nữa thì hoàn hảo!');
  assert.equal(getPerfectSecondFeedback(50, -50), 'Bạn gần chạm 100% rồi đấy!');
  assert.equal(getPerfectSecondFeedback(99.9, 99.9), 'Bạn gần chạm 100% rồi đấy!');
  assert.equal(getPerfectSecondFeedback(100, -100), 'Cảm nhận thời gian khá tốt!');
  assert.equal(getPerfectSecondFeedback(299, 299), 'Cảm nhận thời gian khá tốt!');
  assert.equal(getPerfectSecondFeedback(300, -300), 'Thử điều chỉnh một chút nữa!');
  assert.equal(getPerfectSecondFeedback(999, 999), 'Thử điều chỉnh một chút nữa!');
  assert.equal(getPerfectSecondFeedback(1000, -1000), 'Bạn dừng hơi sớm. Thử đếm chậm lại một chút nhé!');
  assert.equal(getPerfectSecondFeedback(15000, 15000), 'Bạn dừng hơi muộn. Thử dừng sớm hơn một nhịp nhé!');
});

test('PS-RULES-08: feedback rejects invalid rawError or deltaMs', () => {
  assert.throws(() => getPerfectSecondFeedback(-1, -1), RangeError);
  assert.throws(() => getPerfectSecondFeedback(Number.NaN, 0), RangeError);
  assert.throws(() => getPerfectSecondFeedback(10, Number.POSITIVE_INFINITY), RangeError);
});

test('PS-RULES-09: recent attempts extracts up to 3 valid newest-first records', () => {
  const history = [
    makeValidResult(10015, '2026-12-22T12:04:00.000Z'),
    makeValidResult(9980, '2026-12-22T12:03:00.000Z'),
    makeValidResult(10037, '2026-12-22T12:02:00.000Z'),
    makeValidResult(9900, '2026-12-22T12:01:00.000Z'),
  ];

  const recent = extractValidRecentAttempts(history);
  assert.equal(recent.length, 3);
  assert.equal(recent[0].elapsedMs, 10015);
  assert.equal(recent[0].formattedDeviation, 'Muộn 15 ms');
  assert.equal(recent[1].elapsedMs, 9980);
  assert.equal(recent[1].formattedDeviation, 'Sớm 20 ms');
  assert.equal(recent[2].elapsedMs, 10037);
  assert.equal(recent[2].formattedScore, '99,63%');
});

test('PS-RULES-10: filters out invalid timing metadata and unrelated games safely', () => {
  const missingMeta = createGameResult({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 20,
    scale: 10000,
    unit: 'ms',
    playedAt: '2026-12-22T12:05:00.000Z',
    summaryText: 'Legacy/no meta',
  });
  const wrongTarget = createGameResult({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 20,
    scale: 10000,
    unit: 'ms',
    playedAt: '2026-12-22T12:04:00.000Z',
    summaryText: 'Wrong target',
    meta: { elapsedMs: 5020, deltaMs: 20, targetMs: 5000 },
  });
  const inconsistentDelta = createGameResult({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 20,
    scale: 10000,
    unit: 'ms',
    playedAt: '2026-12-22T12:03:00.000Z',
    summaryText: 'Inconsistent',
    meta: { elapsedMs: 10020, deltaMs: -999, targetMs: 10000 },
  });
  const badTypes = createGameResult({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 20,
    scale: 10000,
    unit: 'ms',
    playedAt: '2026-12-22T12:02:00.000Z',
    summaryText: 'Bad types',
    meta: { elapsedMs: '10020', deltaMs: '20', targetMs: 10000 },
  });
  const unrelated = createGameResult({
    gameId: 'find-center',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 20,
    scale: 10000,
    unit: 'ms',
    playedAt: '2026-12-22T12:01:00.000Z',
    summaryText: 'Other game',
    meta: { elapsedMs: 10020, deltaMs: 20, targetMs: 10000 },
  });
  const valid = makeValidResult(9963, '2026-12-22T12:00:00.000Z');

  assert.equal(extractPerfectSecondMetadata(missingMeta), null);
  assert.equal(extractPerfectSecondMetadata(wrongTarget), null);
  assert.equal(extractPerfectSecondMetadata(inconsistentDelta), null);
  assert.equal(extractPerfectSecondMetadata(badTypes), null);
  assert.equal(extractPerfectSecondMetadata(unrelated), null);

  const recent = extractValidRecentAttempts([
    missingMeta,
    wrongTarget,
    inconsistentDelta,
    badTypes,
    unrelated,
    valid,
  ]);
  assert.equal(recent.length, 1);
  assert.equal(recent[0].elapsedMs, 9963);
});

test('PS-RULES-11: trend detection identifies all-early and all-late across 3 attempts', () => {
  const earlyAttempts = extractValidRecentAttempts([
    makeValidResult(9900),
    makeValidResult(9850),
    makeValidResult(9963),
  ]);
  assert.deepEqual(detectPerfectSecondTrend(earlyAttempts), {
    kind: 'all-early',
    message: 'Bạn đã dừng sớm cả 3 lượt gần nhất. Thử chờ thêm một chút nhé!',
  });

  const lateAttempts = extractValidRecentAttempts([
    makeValidResult(10037),
    makeValidResult(10250),
    makeValidResult(10100),
  ]);
  assert.deepEqual(detectPerfectSecondTrend(lateAttempts), {
    kind: 'all-late',
    message: 'Bạn đã dừng muộn cả 3 lượt gần nhất. Thử dừng sớm hơn một chút nhé!',
  });
});

test('PS-RULES-12: trend returns null for fewer than 3, mixed, or perfect attempts', () => {
  const twoEarly = extractValidRecentAttempts([
    makeValidResult(9900),
    makeValidResult(9800),
  ]);
  assert.equal(detectPerfectSecondTrend(twoEarly), null);

  const mixed = extractValidRecentAttempts([
    makeValidResult(9900),
    makeValidResult(10050),
    makeValidResult(9800),
  ]);
  assert.equal(detectPerfectSecondTrend(mixed), null);

  const withPerfect = extractValidRecentAttempts([
    makeValidResult(10000),
    makeValidResult(9950),
    makeValidResult(9900),
  ]);
  assert.equal(detectPerfectSecondTrend(withPerfect), null);
});

test('PS-RULES-13: computes exact millisecond improvement including sub-0.01% ties', () => {
  const prev = makeValidResult(10000.8);
  const better = makeValidResult(10000.2);
  const equal = makeValidResult(10000.8);
  const worse = makeValidResult(10005);

  const improvement = computeRecordImprovementMs(better, prev);
  assert.ok(improvement !== null);
  assert.ok(Math.abs(improvement - 0.6) < 1e-9);
  assert.equal(computeRecordImprovementMs(equal, prev), null);
  assert.equal(computeRecordImprovementMs(worse, prev), null);
  assert.equal(computeRecordImprovementMs(better, null), null);
});

test('PS-RULES-14: shareable URL excludes localhost/loopback and accepts public HTTP(S) origins', () => {
  assert.equal(getShareableGameUrl(null), null);
  assert.equal(getShareableGameUrl(''), null);
  assert.equal(getShareableGameUrl('http://localhost:3100'), null);
  assert.equal(getShareableGameUrl('http://127.0.0.1:3100'), null);
  assert.equal(getShareableGameUrl('file:///C:/out/vi/perfect-second/index.html'), null);
  assert.equal(
    getShareableGameUrl('https://almost100.example'),
    'https://almost100.example/vi/perfect-second/',
  );
});

test('PS-RULES-15: share text formats actual result without fabricated achievements', () => {
  const late = makeValidResult(10037);
  assert.equal(
    buildPerfectSecondShareText(late),
    [
      'Tôi vừa đạt 99,63% trong thử thách Đếm 10 giây!',
      'Tôi chỉ muộn 37 ms.',
      'Bạn có thể làm tốt hơn không?',
      'Almost100',
    ].join('\n'),
  );

  const early = makeValidResult(9963);
  assert.equal(
    buildPerfectSecondShareText(early, 'https://almost100.example/vi/perfect-second/'),
    [
      'Tôi vừa đạt 99,63% trong thử thách Đếm 10 giây!',
      'Tôi chỉ sớm 37 ms.',
      'Bạn có thể làm tốt hơn không?',
      'Almost100',
      'https://almost100.example/vi/perfect-second/',
    ].join('\n'),
  );

  const exact = makeValidResult(10000);
  assert.equal(
    buildPerfectSecondShareText(exact),
    [
      'Tôi vừa đạt 100,00% trong thử thách Đếm 10 giây!',
      'Tôi đã dừng chính xác 10 giây!',
      'Bạn có thể làm tốt hơn không?',
      'Almost100',
    ].join('\n'),
  );
});

test('PS-RULES-16: extractValidRecentAttempts respects limit and keeps perfect attempts in list', () => {
  const history = [
    makeValidResult(10000, '2026-12-22T12:05:00.000Z'),
    makeValidResult(10025, '2026-12-22T12:04:00.000Z'),
    makeValidResult(9980, '2026-12-22T12:03:00.000Z'),
    makeValidResult(9950, '2026-12-22T12:02:00.000Z'),
  ];

  const top3 = extractValidRecentAttempts(history);
  assert.equal(top3.length, 3);
  assert.equal(top3[0].direction, 'exact');
  assert.equal(top3[0].formattedScore, '100,00%');
  assert.equal(top3[1].direction, 'late');
  assert.equal(top3[2].direction, 'early');
  assert.equal(extractValidRecentAttempts(history, 1).length, 1);
  assert.equal(extractValidRecentAttempts(history, 0).length, 0);
});

test('PS-RULES-17: evaluatePerfectSecondTiming handles zero elapsed time cleanly', () => {
  const evalZero = evaluatePerfectSecondTiming(500, 500);
  assert.equal(Object.is(evalZero.elapsedMs, 0), true);
  assert.equal(evalZero.deltaMs, -10000);
  assert.equal(evalZero.rawError, 10000);
  assert.equal(evalZero.scoreResult.score, 0);
  assert.equal(evalZero.formattedScore, '0,00%');
  assert.equal(evalZero.formattedDeviation, 'Sớm 10.000 ms');
});

test('PS-RULES-18: preserves sub-millisecond floating precision without rounding before scoring', () => {
  const evalTiny = evaluatePerfectSecondTiming(1000, 11000.05);
  assert.ok(Math.abs(evalTiny.elapsedMs - 10000.05) < 1e-9);
  assert.ok(Math.abs(evalTiny.rawError - 0.05) < 1e-9);
  assert.equal(evalTiny.scoreResult.isPerfect, false);
  assert.equal(evalTiny.formattedScore, '99,99%');
  assert.equal(evalTiny.formattedElapsed, '≈ 10,000 s');
});

test('PS-RULES-19: computeRecordImprovementMs rejects incompatible groups or mismatched scales', () => {
  const mousePrev = makeValidResult(10050, '2026-12-22T12:00:00.000Z', 'mouse');
  const keyBetter = makeValidResult(10010, '2026-12-22T12:01:00.000Z', 'keyboard');

  assert.equal(computeRecordImprovementMs(keyBetter, mousePrev), null);

  const differentScale = createGameResult({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 10,
    scale: 5000,
    unit: 'ms',
    playedAt: '2026-12-22T12:01:00.000Z',
    summaryText: 'Different scale',
  });
  assert.equal(computeRecordImprovementMs(differentScale, mousePrev), null);
});

test('PS-RULES-20: getShareableGameUrl preserves valid custom ports and rejects unsafe schemes', () => {
  assert.equal(
    getShareableGameUrl('https://play.almost100.vn:8443'),
    'https://play.almost100.vn:8443/vi/perfect-second/',
  );
  assert.equal(getShareableGameUrl('javascript:alert(1)'), null);
  assert.equal(getShareableGameUrl('ftp://almost100.example'), null);
  assert.equal(getShareableGameUrl('http://[::1]:3100'), null);
});

test('PS-RULES-21: extractPerfectSecondMetadata rejects non-finite or tampered rawError values', () => {
  const valid = makeValidResult(10037);
  const tampered = { ...valid, rawError: 10 };
  assert.equal(extractPerfectSecondMetadata(tampered), null);
});
