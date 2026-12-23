import test from 'node:test';
import assert from 'node:assert/strict';
import { createGameResult } from '../src/core/results/index.ts';
import {
  FIND_CENTER_DEFINITION,
  FIND_CENTER_EDGE_MARGIN,
  FIND_CENTER_INITIAL_KEYBOARD_AIM,
  FIND_CENTER_LOGICAL_SIZE,
  FIND_CENTER_MAX_RADIUS,
  FIND_CENTER_MIN_RADIUS,
  buildFindCenterShareText,
  clampLogicalPoint,
  computeFindCenterRecordImprovement,
  computeMagnifierPlacement,
  computeZoomDetailViewport,
  evaluateFindCenterSelection,
  extractFindCenterMetadata,
  extractValidRecentCenterAttempts,
  formatAxisDeviation,
  generateFindCenterChallenge,
  getDeviationDirection,
  getFindCenterFeedback,
  getShareableFindCenterUrl,
  getValidCenterBounds,
  isInsideLogicalBoard,
  isValidCircleChallengeGeometry,
  normalizeChallengeSeed,
  roundLogicalCoordinate,
  selectNextFindCenterChallenge,
} from '../src/games/find-center/index.ts';

function makeValidCenterResult({
  centerX = 500,
  centerY = 500,
  selectedX = 503,
  selectedY = 504,
  radius = 250,
  inputType = 'mouse',
  playedAt = '2026-12-22T12:00:00.000Z',
  seed = 'test-seed',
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
    summaryText: `Error ${rawError}`,
    meta: {
      centerX,
      centerY,
      selectedX,
      selectedY,
      radius,
      dx,
      dy,
    },
  });
}

test('FC-RULES-01: definition metadata matches PRD and game identity spec', () => {
  assert.equal(FIND_CENTER_DEFINITION.id, 'find-center');
  assert.equal(FIND_CENTER_DEFINITION.slug, 'find-center');
  assert.equal(FIND_CENTER_DEFINITION.legacyIndex, 1);
  assert.equal(FIND_CENTER_DEFINITION.title, 'Tìm tâm');
  assert.equal(FIND_CENTER_DEFINITION.difficulty, 'standard');
  assert.equal(FIND_CENTER_DEFINITION.initialState, 'PLAYING');
  assert.equal(FIND_CENTER_DEFINITION.unit, 'grid-unit');
  assert.equal(FIND_CENTER_DEFINITION.scoringVersion, 1);
  assert.equal(FIND_CENTER_DEFINITION.rulesVersion, 1);
  assert.equal(FIND_CENTER_DEFINITION.accentColor, '#b2f5c8');
  assert.deepEqual(FIND_CENTER_DEFINITION.logicalSize, {
    width: 1000,
    height: 1000,
  });
  assert.equal(FIND_CENTER_DEFINITION.implementationStatus, 'migrated');
});

test('FC-RULES-02: deterministic seeded challenge generation reproduces identical geometry', () => {
  const a1 = generateFindCenterChallenge('alpha-4281');
  const a2 = generateFindCenterChallenge('alpha-4281');
  const b1 = generateFindCenterChallenge(4281);
  const b2 = generateFindCenterChallenge(4281);

  assert.deepEqual(a1, a2);
  assert.deepEqual(b1, b2);
  assert.notDeepEqual(a1, b1);
});

test('FC-RULES-03: seed generation varies center and radius across seeds and avoids adjacent repeats', () => {
  const challenges = [];
  for (let i = 0; i < 40; i += 1) {
    challenges.push(generateFindCenterChallenge(i));
  }
  const uniqueCenters = new Set(challenges.map((c) => `${c.centerX},${c.centerY}`));
  const uniqueRadii = new Set(challenges.map((c) => c.radius));
  assert.ok(uniqueCenters.size >= 30);
  assert.ok(uniqueRadii.size >= 15);

  // Adjacent repeat avoidance when provider repeats same seed
  const prev = generateFindCenterChallenge('same-seed');
  const next = selectNextFindCenterChallenge({
    seedProvider: () => 'same-seed',
    previousChallenge: prev,
  });
  assert.equal(
    next.centerX === prev.centerX &&
      next.centerY === prev.centerY &&
      next.radius === prev.radius,
    false,
  );
});

test('FC-RULES-04: deterministic 1500-seed sweep satisfies all geometry, containment, and integer invariants', () => {
  const seeds = [];
  for (let i = 0; i < 1000; i += 1) {
    seeds.push(i);
  }
  for (let i = 0; i < 500; i += 1) {
    seeds.push(`seed-${i}-${i * 37}`);
  }

  for (const seed of seeds) {
    const c = generateFindCenterChallenge(seed);
    assert.equal(Number.isSafeInteger(c.centerX), true);
    assert.equal(Number.isSafeInteger(c.centerY), true);
    assert.equal(Number.isSafeInteger(c.radius), true);
    assert.ok(c.radius >= FIND_CENTER_MIN_RADIUS && c.radius <= FIND_CENTER_MAX_RADIUS);
    assert.ok(c.centerX - c.radius >= FIND_CENTER_EDGE_MARGIN);
    assert.ok(c.centerX + c.radius <= FIND_CENTER_LOGICAL_SIZE - FIND_CENTER_EDGE_MARGIN);
    assert.ok(c.centerY - c.radius >= FIND_CENTER_EDGE_MARGIN);
    assert.ok(c.centerY + c.radius <= FIND_CENTER_LOGICAL_SIZE - FIND_CENTER_EDGE_MARGIN);
    assert.equal(isValidCircleChallengeGeometry(c.centerX, c.centerY, c.radius), true);
    assert.notDeepEqual(
      { x: c.centerX, y: c.centerY },
      FIND_CENTER_INITIAL_KEYBOARD_AIM,
    );
  }
});

test('FC-RULES-05: radius boundaries and center bounds validation reject invalid radii', () => {
  assert.deepEqual(getValidCenterBounds(200), { min: 216, max: 784 });
  assert.deepEqual(getValidCenterBounds(350), { min: 366, max: 634 });
  assert.throws(() => getValidCenterBounds(199), RangeError);
  assert.throws(() => getValidCenterBounds(351), RangeError);
  assert.throws(() => getValidCenterBounds(250.5), RangeError);
  assert.throws(() => getValidCenterBounds(0), RangeError);
  assert.throws(() => getValidCenterBounds(-10), RangeError);
  assert.equal(isValidCircleChallengeGeometry(215, 500, 200), false);
  assert.equal(isValidCircleChallengeGeometry(500, 785, 200), false);
  assert.equal(isValidCircleChallengeGeometry(500.5, 500, 250), false);
});

test('FC-RULES-06: normalizes -0 seed and rejects invalid seed values', () => {
  assert.equal(Object.is(normalizeChallengeSeed(-0), 0), true);
  assert.equal(normalizeChallengeSeed('4281'), '4281');
  assert.throws(() => normalizeChallengeSeed(''), RangeError);
  assert.throws(() => normalizeChallengeSeed(' 4281 '), RangeError);
  assert.throws(() => normalizeChallengeSeed(Number.NaN), RangeError);
  assert.throws(() => normalizeChallengeSeed(Number.POSITIVE_INFINITY), RangeError);
  assert.throws(() => normalizeChallengeSeed(null), TypeError);
});

test('FC-RULES-07: verifies all required scoring examples for center (500, 500) and radius 250', () => {
  const challenge = { seed: 'fixed', centerX: 500, centerY: 500, radius: 250 };
  const cases = [
    [500, 500, 0, '100,00%', true],
    [501, 500, 1, '99,60%', false],
    [500, 501, 1, '99,60%', false],
    [503, 504, 5, '98,00%', false],
    [510, 500, 10, '96,00%', false],
    [525, 500, 25, '90,00%', false],
    [625, 500, 125, '50,00%', false],
    [750, 500, 250, '0,00%', false],
    [800, 500, 300, '0,00%', false],
  ];

  for (const [x, y, expectedError, expectedScore, expectedPerfect] of cases) {
    const res = evaluateFindCenterSelection(challenge, x, y);
    assert.equal(res.rawError, expectedError);
    assert.equal(res.formattedScore, expectedScore);
    assert.equal(res.scoreResult.isPerfect, expectedPerfect);
  }
});

test('FC-RULES-08: scores diagonal offsets and different circle radii (200, 250, 350) accurately', () => {
  const r200 = { seed: 'r200', centerX: 400, centerY: 400, radius: 200 };
  const diag200 = evaluateFindCenterSelection(r200, 406, 408); // hypot(6, 8) = 10
  assert.equal(diag200.rawError, 10);
  assert.equal(diag200.formattedScore, '95,00%');

  const r350 = { seed: 'r350', centerX: 500, centerY: 500, radius: 350 };
  const diag350 = evaluateFindCenterSelection(r350, 521, 528); // hypot(21, 28) = 35
  assert.equal(diag350.rawError, 35);
  assert.equal(diag350.formattedScore, '90,00%');
});

test('FC-RULES-09: fractional rounding, half-unit boundaries, and negative-zero normalization', () => {
  assert.equal(Object.is(roundLogicalCoordinate(-0), 0), true);
  assert.equal(Object.is(roundLogicalCoordinate(-0.4), 0), true);
  assert.equal(roundLogicalCoordinate(499.49), 499);
  assert.equal(roundLogicalCoordinate(499.5), 500);
  assert.equal(roundLogicalCoordinate(500.49), 500);
  assert.equal(roundLogicalCoordinate(500.5), 501);

  const challenge = { seed: 'frac', centerX: 500, centerY: 500, radius: 250 };
  // 499.5 -> 500 and 500.49 -> 500 => exact perfect after single submission rounding
  const roundedToCenter = evaluateFindCenterSelection(challenge, 499.5, 500.49);
  assert.equal(roundedToCenter.selectedX, 500);
  assert.equal(roundedToCenter.selectedY, 500);
  assert.equal(roundedToCenter.rawError, 0);
  assert.equal(roundedToCenter.formattedScore, '100,00%');

  // 500.5 -> 501 => 1-unit error
  const roundedOffCenter = evaluateFindCenterSelection(challenge, 500.5, 500);
  assert.equal(roundedOffCenter.selectedX, 501);
  assert.equal(roundedOffCenter.rawError, 1);
  assert.equal(roundedOffCenter.formattedScore, '99,60%');
});

test('FC-RULES-10: outside-circle valid selection scores 0,00% while outside-board is rejected', () => {
  const challenge = { seed: 'bounds', centerX: 500, centerY: 500, radius: 250 };

  // (50, 50) is outside the circle (dist ~636.4 > 250) but inside the [0, 1000] board
  const outsideCircle = evaluateFindCenterSelection(challenge, 50, 50);
  assert.equal(outsideCircle.scoreResult.score, 0);
  assert.equal(outsideCircle.formattedScore, '0,00%');
  assert.ok(outsideCircle.rawError > challenge.radius);

  // Board corners (0, 0) and (1000, 1000) are valid
  assert.equal(isInsideLogicalBoard(0, 0), true);
  assert.equal(isInsideLogicalBoard(1000, 1000), true);
  assert.equal(evaluateFindCenterSelection(challenge, -0, 1000).selectedX, 0);

  // Outside board throws RangeError
  assert.equal(isInsideLogicalBoard(-0.01, 500), false);
  assert.equal(isInsideLogicalBoard(1000.01, 500), false);
  assert.throws(() => evaluateFindCenterSelection(challenge, -0.1, 500), RangeError);
  assert.throws(() => evaluateFindCenterSelection(challenge, 500, 1000.1), RangeError);
});

test('FC-RULES-11: rejects non-finite coordinates and invalid challenge geometry', () => {
  const challenge = { seed: 'finite', centerX: 500, centerY: 500, radius: 250 };
  assert.throws(() => evaluateFindCenterSelection(challenge, Number.NaN, 500), TypeError);
  assert.throws(() => evaluateFindCenterSelection(challenge, 500, Number.POSITIVE_INFINITY), TypeError);
  assert.throws(() => clampLogicalPoint(Number.NaN, 10), TypeError);
  assert.throws(() => roundLogicalCoordinate(Number.NEGATIVE_INFINITY), TypeError);
  assert.throws(
    () => evaluateFindCenterSelection({ seed: 'bad', centerX: 100, centerY: 500, radius: 250 }, 500, 500),
    RangeError,
  );
});

test('FC-RULES-12: supports all 8 directional combinations and exact non-contradictory labels', () => {
  assert.equal(getDeviationDirection(0, 0), 'exact');
  assert.equal(getDeviationDirection(-3, 0), 'left');
  assert.equal(getDeviationDirection(3, 0), 'right');
  assert.equal(getDeviationDirection(0, -4), 'up');
  assert.equal(getDeviationDirection(0, 4), 'down');
  assert.equal(getDeviationDirection(-3, -4), 'up-left');
  assert.equal(getDeviationDirection(3, -4), 'up-right');
  assert.equal(getDeviationDirection(-3, 4), 'down-left');
  assert.equal(getDeviationDirection(3, 4), 'down-right');

  const exactLabels = formatAxisDeviation(0, 0);
  assert.equal(exactLabels.horizontalText, '0 đơn vị');
  assert.equal(exactLabels.verticalText, '0 đơn vị');
  assert.equal(exactLabels.summaryDirection, 'Chính xác tuyệt đối');
  assert.equal(exactLabels.summaryDirection.includes('Sang trái'), false);
  assert.equal(exactLabels.summaryDirection.includes('Sang phải'), false);

  const downRight = formatAxisDeviation(3, 4);
  assert.equal(downRight.horizontalText, '3 đơn vị Sang phải');
  assert.equal(downRight.verticalText, '4 đơn vị Xuống dưới');
  assert.equal(downRight.summaryDirection, 'Sang phải · Xuống dưới');

  const upLeft = formatAxisDeviation(-2, -5);
  assert.equal(upLeft.horizontalText, '2 đơn vị Sang trái');
  assert.equal(upLeft.verticalText, '5 đơn vị Lên trên');
  assert.equal(upLeft.summaryDirection, 'Sang trái · Lên trên');
});

test('FC-RULES-13: feedback thresholds cover exact, 1-unit, <=3, <=10, and normalized radii bands', () => {
  assert.equal(getFindCenterFeedback(0, 250), 'Bạn đã tìm đúng tâm tuyệt đối!');
  assert.equal(getFindCenterFeedback(1, 250), 'Chỉ lệch đúng 1 đơn vị!');
  assert.equal(getFindCenterFeedback(1, 250, 1, 0), 'Chỉ lệch 1 đơn vị sang phải!');
  assert.equal(getFindCenterFeedback(1, 250, -1, 0), 'Chỉ lệch 1 đơn vị sang trái!');
  assert.equal(getFindCenterFeedback(1, 250, 0, -1), 'Chỉ lệch 1 đơn vị lên trên!');
  assert.equal(getFindCenterFeedback(1, 250, 0, 1), 'Chỉ lệch 1 đơn vị xuống dưới!');
  assert.equal(getFindCenterFeedback(3, 250), 'Suýt nữa thì hoàn hảo!');
  assert.equal(getFindCenterFeedback(10, 250), 'Mắt bạn khá chuẩn đấy!');

  // Normalized: 25 / 250 = 0.10 -> Gần trúng tâm rồi!
  assert.equal(getFindCenterFeedback(25, 250), 'Gần trúng tâm rồi!');
  // Normalized: 25 / 200 = 0.125 -> Thử căn lại một chút nhé!
  assert.equal(getFindCenterFeedback(25, 200), 'Thử căn lại một chút nhé!');
  // Normalized: 80 / 250 = 0.32 -> Lần này hơi xa tâm rồi!
  assert.equal(getFindCenterFeedback(80, 250), 'Lần này hơi xa tâm rồi!');

  assert.throws(() => getFindCenterFeedback(-1, 250), RangeError);
  assert.throws(() => getFindCenterFeedback(5, 0), RangeError);
});

test('FC-RULES-14: metadata extraction validates valid geometry and rejects tampered/invalid metadata', () => {
  const valid = makeValidCenterResult({
    centerX: 480,
    centerY: 520,
    selectedX: 483,
    selectedY: 516,
    radius: 260,
  });
  assert.deepEqual(extractFindCenterMetadata(valid), {
    centerX: 480,
    centerY: 520,
    selectedX: 483,
    selectedY: 516,
    radius: 260,
    dx: 3,
    dy: -4,
  });

  const missingMeta = createGameResult({
    gameId: 'find-center',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 5,
    scale: 250,
    unit: 'grid-unit',
    playedAt: '2026-12-22T12:00:00.000Z',
    summaryText: 'No meta',
  });
  assert.equal(extractFindCenterMetadata(missingMeta), null);

  const wrongDx = createGameResult({
    gameId: 'find-center',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 5,
    scale: 250,
    unit: 'grid-unit',
    playedAt: '2026-12-22T12:00:00.000Z',
    summaryText: 'Bad dx',
    meta: {
      centerX: 500,
      centerY: 500,
      selectedX: 503,
      selectedY: 504,
      radius: 250,
      dx: 99,
      dy: 4,
    },
  });
  assert.equal(extractFindCenterMetadata(wrongDx), null);

  const contradictoryPerfect = createGameResult({
    gameId: 'find-center',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 0,
    scale: 250,
    unit: 'grid-unit',
    playedAt: '2026-12-22T12:00:00.000Z',
    summaryText: 'Contradictory',
    meta: {
      centerX: 500,
      centerY: 500,
      selectedX: 501,
      selectedY: 500,
      radius: 250,
      dx: 1,
      dy: 0,
    },
  });
  assert.equal(extractFindCenterMetadata(contradictoryPerfect), null);
});

test('FC-RULES-15: normalized record comparison never claims raw-error improvement across different radii', () => {
  // Previous: radius 200, error 20 -> normalized 0.10 (90,00%)
  const prev = makeValidCenterResult({
    centerX: 400,
    centerY: 400,
    selectedX: 420,
    selectedY: 400,
    radius: 200,
  });
  // New: radius 350, error 21 -> larger rawError (21 > 20) BUT smaller normalized error (0.06 -> 94,00%)
  const betterDifferentRadius = makeValidCenterResult({
    centerX: 500,
    centerY: 500,
    selectedX: 521,
    selectedY: 500,
    radius: 350,
  });

  const diffRadiusMsg = computeFindCenterRecordImprovement(
    betterDifferentRadius,
    prev,
  );
  assert.ok(diffRadiusMsg !== null);
  assert.equal(diffRadiusMsg.includes('chuẩn hóa theo bán kính'), true);
  assert.equal(diffRadiusMsg.includes('chính xác hơn'), false);

  // Same radius improvement reports exact grid-unit gain
  const betterSameRadius = makeValidCenterResult({
    centerX: 400,
    centerY: 400,
    selectedX: 410,
    selectedY: 400,
    radius: 200,
  });
  const sameRadiusMsg = computeFindCenterRecordImprovement(
    betterSameRadius,
    prev,
  );
  assert.ok(sameRadiusMsg !== null);
  assert.equal(sameRadiusMsg.includes('10 đơn vị'), true);
  assert.equal(sameRadiusMsg.includes('cùng bán kính 200'), true);
});

test('FC-RULES-16: extractValidRecentCenterAttempts caps at 3 and ignores invalid/unrelated entries', () => {
  const valid1 = makeValidCenterResult({ selectedX: 501, selectedY: 500, playedAt: '2026-12-22T12:04:00.000Z' });
  const valid2 = makeValidCenterResult({ selectedX: 503, selectedY: 504, playedAt: '2026-12-22T12:03:00.000Z' });
  const valid3 = makeValidCenterResult({ selectedX: 500, selectedY: 500, playedAt: '2026-12-22T12:02:00.000Z' });
  const valid4 = makeValidCenterResult({ selectedX: 510, selectedY: 500, playedAt: '2026-12-22T12:01:00.000Z' });
  const invalid = createGameResult({
    gameId: 'find-center',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 5,
    scale: 250,
    unit: 'grid-unit',
    playedAt: '2026-12-22T12:05:00.000Z',
    summaryText: 'No meta',
  });

  const recent = extractValidRecentCenterAttempts([
    invalid,
    valid1,
    valid2,
    valid3,
    valid4,
  ]);
  assert.equal(recent.length, 3);
  assert.equal(recent[0].formattedScore, '99,60%');
  assert.equal(recent[1].formattedScore, '98,00%');
  assert.equal(recent[2].formattedScore, '100,00%');
});

test('FC-RULES-17: magnifier placement stays inside viewport and repositions near top/side edges', () => {
  // Normal center touch -> placed above finger
  const normal = computeMagnifierPlacement({
    pointerCssX: 200,
    pointerCssY: 220,
    pointerLogicalX: 500,
    pointerLogicalY: 550,
    stageLeft: 20,
    stageTop: 100,
    stageWidth: 360,
    stageHeight: 360,
    viewportWidth: 390,
    viewportHeight: 844,
    size: 112,
    fingerOffset: 44,
  });
  assert.ok(normal.topCss < 220);
  assert.ok(normal.leftCss >= -20 + 8);
  assert.equal(normal.focusLogicalX, 500);
  assert.equal(normal.focusLogicalY, 550);

  // Near top edge -> flips below finger so it does not clip top of viewport
  const nearTop = computeMagnifierPlacement({
    pointerCssX: 200,
    pointerCssY: 20,
    pointerLogicalX: 500,
    pointerLogicalY: 55,
    stageLeft: 15,
    stageTop: 60,
    stageWidth: 360,
    stageHeight: 360,
    viewportWidth: 390,
    viewportHeight: 844,
    size: 112,
    fingerOffset: 44,
  });
  assert.ok(nearTop.topCss > 20);
  assert.ok(nearTop.topCss + nearTop.size + 60 <= 844);

  // Near left & right edges -> clamped horizontally inside viewport
  const nearLeft = computeMagnifierPlacement({
    pointerCssX: 5,
    pointerCssY: 200,
    pointerLogicalX: 14,
    pointerLogicalY: 555,
    stageLeft: 10,
    stageTop: 100,
    stageWidth: 300,
    stageHeight: 300,
    viewportWidth: 320,
    viewportHeight: 568,
    size: 100,
  });
  assert.ok(10 + nearLeft.leftCss >= 8);

  const nearRight = computeMagnifierPlacement({
    pointerCssX: 295,
    pointerCssY: 200,
    pointerLogicalX: 983,
    pointerLogicalY: 555,
    stageLeft: 10,
    stageTop: 100,
    stageWidth: 300,
    stageHeight: 300,
    viewportWidth: 320,
    viewportHeight: 568,
    size: 100,
  });
  assert.ok(10 + nearRight.leftCss + nearRight.size <= 320 - 8);
});

test('FC-RULES-18: zoom detail viewport encloses both points and preserves dx:dy ratio and activation threshold', () => {
  const challenge = { seed: 'zoom', centerX: 500, centerY: 500, radius: 250 };
  assert.equal(evaluateFindCenterSelection(challenge, 500, 500).shouldShowZoomDetail, false);
  assert.equal(evaluateFindCenterSelection(challenge, 509, 512).shouldShowZoomDetail, true); // hypot(9, 12) = 15
  assert.equal(evaluateFindCenterSelection(challenge, 516, 500).shouldShowZoomDetail, false);

  const vp = computeZoomDetailViewport(500, 500, 503, 504);
  assert.equal(vp.dx, 3);
  assert.equal(vp.dy, 4);
  assert.equal(vp.centerLogicalX, 501.5);
  assert.equal(vp.centerLogicalY, 502);
  assert.ok(vp.halfSpan >= Math.max(Math.abs(vp.dx), Math.abs(vp.dy)));
});

test('FC-RULES-19: share text and shareable URL match Vietnamese spec and exclude localhost', () => {
  assert.equal(getShareableFindCenterUrl('http://localhost:3100'), null);
  assert.equal(getShareableFindCenterUrl('http://127.0.0.1:3100'), null);
  assert.equal(
    getShareableFindCenterUrl('https://almost100.example'),
    'https://almost100.example/vi/find-center/',
  );

  const oneUnit = makeValidCenterResult({
    centerX: 500,
    centerY: 500,
    selectedX: 501,
    selectedY: 500,
    radius: 250,
  });
  assert.equal(
    buildFindCenterShareText(oneUnit),
    [
      'Tôi vừa đạt 99,60% trong thử thách Tìm tâm!',
      'Chỉ lệch 1 đơn vị.',
      'Bạn có thể tìm chính xác hơn không?',
      'Almost100',
    ].join('\n'),
  );

  const perfect = makeValidCenterResult({
    centerX: 500,
    centerY: 500,
    selectedX: 500,
    selectedY: 500,
    radius: 250,
  });
  assert.equal(
    buildFindCenterShareText(perfect, 'https://almost100.example/vi/find-center/'),
    [
      'Tôi vừa đạt 100,00% trong thử thách Tìm tâm!',
      'Tôi đã tìm đúng tâm tuyệt đối!',
      'Bạn có thể tìm chính xác hơn không?',
      'Almost100',
      'https://almost100.example/vi/find-center/',
    ].join('\n'),
  );
});

test('FC-RULES-20: buildFindCenterShareText avoids claiming verified perfect when metadata is missing or invalid', () => {
  const missingMetaZero = createGameResult({
    gameId: 'find-center',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 0,
    scale: 250,
    unit: 'grid-unit',
    playedAt: '2026-12-22T12:00:00.000Z',
    summaryText: 'Zero without meta',
  });
  const text = buildFindCenterShareText(missingMetaZero);
  assert.equal(text.includes('tuyệt đối'), false);
  assert.equal(text.includes('Chưa xác minh được độ lệch tâm.'), true);

  const nonOne = makeValidCenterResult({ selectedX: 503, selectedY: 504 });
  assert.equal(buildFindCenterShareText(nonOne).includes('Độ lệch 5 đơn vị.'), true);
});

test('FC-RULES-21: evaluateFindCenterSelection computes all 8 directional combinations accurately', () => {
  const challenge = { seed: 'dir8', centerX: 500, centerY: 500, radius: 250 };
  const vectors = [
    [-5, 0, 'left', 'Sang trái', 'đúng trục dọc'],
    [5, 0, 'right', 'Sang phải', 'đúng trục dọc'],
    [0, -5, 'up', 'đúng trục ngang', 'Lên trên'],
    [0, 5, 'down', 'đúng trục ngang', 'Xuống dưới'],
    [-3, -4, 'up-left', 'Sang trái', 'Lên trên'],
    [3, -4, 'up-right', 'Sang phải', 'Lên trên'],
    [-3, 4, 'down-left', 'Sang trái', 'Xuống dưới'],
    [3, 4, 'down-right', 'Sang phải', 'Xuống dưới'],
  ];

  for (const [dx, dy, expectedDir, expectedHx, expectedVy] of vectors) {
    const res = evaluateFindCenterSelection(challenge, 500 + dx, 500 + dy);
    assert.equal(res.direction, expectedDir);
    assert.equal(res.axisLabels.horizontalText.includes(expectedHx), true);
    assert.equal(res.axisLabels.verticalText.includes(expectedVy), true);
  }
});

test('FC-RULES-22: metadata validation rejects wrong gameId, unit, scale mismatch, out-of-board selection, and out-of-bounds circle', () => {
  const wrongGame = createGameResult({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 5,
    scale: 250,
    unit: 'grid-unit',
    playedAt: '2026-12-22T12:00:00.000Z',
    summaryText: 'Wrong game',
    meta: { centerX: 500, centerY: 500, selectedX: 503, selectedY: 504, radius: 250, dx: 3, dy: 4 },
  });
  assert.equal(extractFindCenterMetadata(wrongGame), null);

  const scaleMismatch = createGameResult({
    gameId: 'find-center',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 5,
    scale: 260,
    unit: 'grid-unit',
    playedAt: '2026-12-22T12:00:00.000Z',
    summaryText: 'Scale mismatch',
    meta: { centerX: 500, centerY: 500, selectedX: 503, selectedY: 504, radius: 250, dx: 3, dy: 4 },
  });
  assert.equal(extractFindCenterMetadata(scaleMismatch), null);

  const outOfBoardSelected = createGameResult({
    gameId: 'find-center',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 505,
    scale: 250,
    unit: 'grid-unit',
    playedAt: '2026-12-22T12:00:00.000Z',
    summaryText: 'Out of board',
    meta: { centerX: 500, centerY: 500, selectedX: 1005, selectedY: 500, radius: 250, dx: 505, dy: 0 },
  });
  assert.equal(extractFindCenterMetadata(outOfBoardSelected), null);

  const badRadius = createGameResult({
    gameId: 'find-center',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 5,
    scale: 180,
    unit: 'grid-unit',
    playedAt: '2026-12-22T12:00:00.000Z',
    summaryText: 'Bad radius',
    meta: { centerX: 500, centerY: 500, selectedX: 503, selectedY: 504, radius: 180, dx: 3, dy: 4 },
  });
  assert.equal(extractFindCenterMetadata(badRadius), null);
});

test('FC-RULES-23: metadata validation rejects tampered rawError and non-integer coordinates', () => {
  const valid = makeValidCenterResult({ selectedX: 503, selectedY: 504 });
  assert.equal(extractFindCenterMetadata({ ...valid, rawError: 4.9 }), null);

  const floatCoord = createGameResult({
    gameId: 'find-center',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 5,
    scale: 250,
    unit: 'grid-unit',
    playedAt: '2026-12-22T12:00:00.000Z',
    summaryText: 'Float coord',
    meta: { centerX: 500.5, centerY: 500, selectedX: 503.5, selectedY: 504, radius: 250, dx: 3, dy: 4 },
  });
  assert.equal(extractFindCenterMetadata(floatCoord), null);
});

test('FC-RULES-24: computeFindCenterRecordImprovement returns null for equal, worse, or incompatible results', () => {
  const best = makeValidCenterResult({ selectedX: 505, selectedY: 500, radius: 250, inputType: 'mouse' });
  const equal = makeValidCenterResult({ selectedX: 500, selectedY: 505, radius: 250, inputType: 'mouse' });
  const worse = makeValidCenterResult({ selectedX: 510, selectedY: 500, radius: 250, inputType: 'mouse' });
  const keyboardBetter = makeValidCenterResult({ selectedX: 501, selectedY: 500, radius: 250, inputType: 'keyboard' });

  assert.equal(computeFindCenterRecordImprovement(best, null), null);
  assert.equal(computeFindCenterRecordImprovement(equal, best), null);
  assert.equal(computeFindCenterRecordImprovement(worse, best), null);
  assert.equal(computeFindCenterRecordImprovement(keyboardBetter, best), null);
});

test('FC-RULES-25: magnifier placement handles very narrow viewports and bottom-right corner safely', () => {
  const narrow = computeMagnifierPlacement({
    pointerCssX: 290,
    pointerCssY: 290,
    pointerLogicalX: 980,
    pointerLogicalY: 980,
    stageLeft: 10,
    stageTop: 80,
    stageWidth: 300,
    stageHeight: 300,
    viewportWidth: 320,
    viewportHeight: 568,
  });

  assert.ok(narrow.size >= 72);
  assert.ok(10 + narrow.leftCss >= 8);
  assert.ok(10 + narrow.leftCss + narrow.size <= 320 - 8);
  assert.ok(80 + narrow.topCss >= 8);
  assert.ok(80 + narrow.topCss + narrow.size <= 568 - 8);
});

test('FC-RULES-26: zoom detail viewport handles asymmetric dx/dy ratios without distorting 1:1 scale', () => {
  const vp = computeZoomDetailViewport(500, 500, 514, 501);
  assert.equal(vp.dx, 14);
  assert.equal(vp.dy, 1);
  assert.equal(vp.centerLogicalX, 507);
  assert.equal(vp.centerLogicalY, 500.5);
  assert.ok(vp.halfSpan >= 14);
});

test('FC-RULES-27: board containment allows exact boundary radii 200 and 350 with full stroke margin', () => {
  const minR = getValidCenterBounds(200);
  assert.equal(isValidCircleChallengeGeometry(minR.min, minR.min, 200), true);
  assert.equal(isValidCircleChallengeGeometry(minR.max, minR.max, 200), true);

  const maxR = getValidCenterBounds(350);
  assert.equal(isValidCircleChallengeGeometry(maxR.min, maxR.max, 350), true);
  assert.equal(maxR.min - 350 >= FIND_CENTER_EDGE_MARGIN, true);
  assert.equal(maxR.max + 350 <= FIND_CENTER_LOGICAL_SIZE - FIND_CENTER_EDGE_MARGIN, true);
});

test('FC-RULES-28: scores exact circle circumference boundary (rawError === radius) as 0,00%', () => {
  for (const radius of [200, 250, 350]) {
    const challenge = { seed: `edge-${radius}`, centerX: 500, centerY: 500, radius };
    const onCircle = evaluateFindCenterSelection(challenge, 500 + radius, 500);
    assert.equal(onCircle.rawError, radius);
    assert.equal(onCircle.scoreResult.score, 0);
    assert.equal(onCircle.formattedScore, '0,00%');
    assert.equal(onCircle.scoreResult.isPerfect, false);
  }
});

test('FC-RULES-29: supports pointer, touch, pen, and keyboard in supportedInputTypes and rejects invalid pointer coords', () => {
  assert.deepEqual(FIND_CENTER_DEFINITION.supportedInputTypes, [
    'mouse',
    'touch',
    'pen',
    'keyboard',
  ]);
  const challenge = { seed: 's', centerX: 500, centerY: 500, radius: 250 };
  assert.throws(() => evaluateFindCenterSelection(challenge, -1, 500), RangeError);
  assert.throws(() => evaluateFindCenterSelection(challenge, 500, 1001), RangeError);
});

