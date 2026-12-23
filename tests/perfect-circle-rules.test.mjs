import test from 'node:test';
import assert from 'node:assert/strict';
import { createGameResult } from '../src/core/results/index.ts';
import {
  PERFECT_CIRCLE_CENTER,
  PERFECT_CIRCLE_DEFINITION,
  PERFECT_CIRCLE_MAX_SAMPLES,
  buildPerfectCircleShareText,
  computeAngularBinsAndRms,
  computePerfectCircleRecordImprovement,
  computePerfectCircleScore,
  computeSquaredRadius,
  countGloballyDistinctPoints,
  deduplicateConsecutivePoints,
  evaluatePerfectCircleStroke,
  extractPerfectCircleMetadata,
  extractValidRecentCircleAttempts,
  formatCircleUnits,
  getAngularBinIndex,
  getCircleSector,
  getInvalidStrokeMessage,
  getPerfectCircleAdvice,
  getPerfectCircleFeedback,
  getShareablePerfectCircleUrl,
  normalizeAngleDeg,
  segmentCrossesCenter,
  signedAngularDifferenceDeg,
  validatePerfectCircleStroke,
} from '../src/games/perfect-circle/index.ts';

function generateCircleStroke({
  radius = 250,
  steps = 120,
  sweepDeg = 360,
  startDeg = 0,
  clockwise = true,
  closeExactly = true,
  radiusFn = null,
  cx = PERFECT_CIRCLE_CENTER.x,
  cy = PERFECT_CIRCLE_CENTER.y,
} = {}) {
  const dir = clockwise ? 1 : -1;
  const points = [];
  for (let i = 0; i <= steps; i += 1) {
    if (closeExactly && sweepDeg === 360 && i === steps) {
      points.push({ x: points[0].x, y: points[0].y });
      break;
    }
    const deg = startDeg + dir * ((sweepDeg * i) / steps);
    const rad = (deg * Math.PI) / 180;
    const r = radiusFn ? radiusFn(deg, i) : radius;
    points.push({ x: cx + Math.cos(rad) * r, y: cy + Math.sin(rad) * r });
  }
  return points;
}

/**
 * Generates the exact 60 integer Pythagorean lattice points satisfying
 * x^2 + y^2 = 325^2 around O = (500, 500), sorted by angle and closed.
 */
function generatePythagorean325Circle(close = true) {
  const targetSq = 325 * 325;
  const pts = [];
  for (let dx = -325; dx <= 325; dx += 1) {
    const rem = targetSq - dx * dx;
    const dy = Math.round(Math.sqrt(rem));
    if (dy * dy === rem) {
      pts.push({ x: 500 + dx, y: 500 + dy });
      if (dy !== 0) {
        pts.push({ x: 500 + dx, y: 500 - dy });
      }
    }
  }
  pts.sort(
    (a, b) =>
      Math.atan2(a.y - 500, a.x - 500) - Math.atan2(b.y - 500, b.x - 500),
  );
  if (close) {
    pts.push({ x: pts[0].x, y: pts[0].y });
  }
  return pts;
}

function makeSeededRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('PC-RULES-01: definition metadata matches PRD G01 identity spec', () => {
  assert.equal(PERFECT_CIRCLE_DEFINITION.id, 'perfect-circle');
  assert.equal(PERFECT_CIRCLE_DEFINITION.slug, 'perfect-circle');
  assert.equal(PERFECT_CIRCLE_DEFINITION.legacyIndex, 0);
  assert.equal(PERFECT_CIRCLE_DEFINITION.title, 'Vẽ vòng tròn');
  assert.equal(PERFECT_CIRCLE_DEFINITION.difficulty, 'standard');
  assert.equal(PERFECT_CIRCLE_DEFINITION.initialState, 'READY');
  assert.equal(PERFECT_CIRCLE_DEFINITION.unit, 'grid-unit');
  assert.equal(PERFECT_CIRCLE_DEFINITION.scoringVersion, 1);
  assert.equal(PERFECT_CIRCLE_DEFINITION.rulesVersion, 1);
  assert.equal(PERFECT_CIRCLE_DEFINITION.accentColor, '#ffb5d7');
  assert.deepEqual(PERFECT_CIRCLE_DEFINITION.logicalSize, {
    width: 1000,
    height: 1000,
  });
  assert.deepEqual(PERFECT_CIRCLE_DEFINITION.supportedInputTypes, [
    'mouse',
    'touch',
    'pen',
  ]);
  assert.equal(PERFECT_CIRCLE_DEFINITION.implementationStatus, 'migrated');
});

test('PC-RULES-02: all 8 required scoring formula examples match PRD exactly', () => {
  const cases = [
    [0, 0, '100,00%', true],
    [1, 0, '99,68%', false],
    [2, 1, '99,28%', false],
    [5, 5, '98,00%', false],
    [10, 20, '95,20%', false],
    [20, 30, '91,20%', false],
    [30, 50, '86,40%', false],
    [50, 100, '76,00%', false],
  ];

  for (const [D, C, expectedScore, expectedPerfect] of cases) {
    const res = computePerfectCircleScore(D, C, 250);
    assert.equal(res.formattedScore, expectedScore, `D=${D}, C=${C}`);
    assert.equal(res.scoreResult.isPerfect, expectedPerfect);
    assert.equal(res.rawError, 0.8 * D + 0.2 * C);
  }
});

test('PC-RULES-03: computePerfectCircleScore rejects invalid negative or non-finite inputs', () => {
  assert.throws(() => computePerfectCircleScore(-1, 0, 250), RangeError);
  assert.throws(() => computePerfectCircleScore(0, -0.1, 250), RangeError);
  assert.throws(() => computePerfectCircleScore(0, 0, 0), RangeError);
  assert.throws(() => computePerfectCircleScore(Number.NaN, 0, 250), RangeError);
  assert.throws(() => computePerfectCircleScore(0, Number.POSITIVE_INFINITY, 250), RangeError);
});

test('PC-RULES-04: exact 60-point integer Pythagorean circle (R=325) achieves true 100,00%', () => {
  const exactPts = generatePythagorean325Circle(true);
  assert.equal(exactPts.length, 61);
  const targetSq = 325 * 325;
  for (const p of exactPts) {
    assert.equal(computeSquaredRadius(p), targetSq);
  }

  const outcome = evaluatePerfectCircleStroke(exactPts);
  assert.equal(outcome.valid, true);
  assert.equal(outcome.evaluation.isExactPerfect, true);
  assert.equal(outcome.evaluation.rawError, 0);
  assert.equal(outcome.evaluation.rmsError, 0);
  assert.equal(outcome.evaluation.closureGap, 0);
  assert.equal(outcome.evaluation.worstDeviation, null);
  assert.equal(outcome.evaluation.formattedScore, '100,00%');
  assert.equal(outcome.evaluation.scoreResult.isPerfect, true);
  assert.equal(outcome.evaluation.feedbackText, 'Vòng tròn hoàn hảo tuyệt đối!');
  assert.equal(outcome.evaluation.adviceText, null);
});

test('PC-RULES-05: shifting final point of exact Pythagorean circle by 1 unit destroys 100%', () => {
  const exactPts = generatePythagorean325Circle(true);
  exactPts[exactPts.length - 1] = {
    x: exactPts[exactPts.length - 1].x,
    y: exactPts[exactPts.length - 1].y + 1,
  };

  const outcome = evaluatePerfectCircleStroke(exactPts);
  assert.equal(outcome.valid, true);
  assert.equal(outcome.evaluation.isExactPerfect, false);
  assert.equal(outcome.evaluation.scoreResult.isPerfect, false);
  assert.ok(outcome.evaluation.rawError > 0);
  assert.ok(outcome.evaluation.closureGap === 1);
  assert.notEqual(outcome.evaluation.formattedScore, '100,00%');
  assert.notEqual(outcome.evaluation.worstDeviation, null);
});

test('PC-RULES-06: shifting one interior point off R^2 while keeping endpoints equal destroys 100%', () => {
  const exactPts = generatePythagorean325Circle(true);
  // Move middle point slightly outward by 1 unit (while keeping another sample in same bin? even in same bin!)
  exactPts[15] = { x: exactPts[15].x, y: exactPts[15].y + 1 };

  const outcome = evaluatePerfectCircleStroke(exactPts);
  assert.equal(outcome.valid, true);
  assert.equal(outcome.evaluation.isExactPerfect, false);
  assert.equal(outcome.evaluation.closureGap, 0);
  assert.ok(outcome.evaluation.rmsError > 0);
  assert.ok(outcome.evaluation.rawError > 0);
  assert.notEqual(outcome.evaluation.formattedScore, '100,00%');
  // Must NOT suggest fixing closure when closure is already 0
  assert.equal(outcome.evaluation.adviceText?.includes('Hai đầu'), false);
});

test('PC-RULES-07: tiny positive radial error and closure gap never round to 100,00%', () => {
  const exactPts = generatePythagorean325Circle(true);
  exactPts[20] = { x: exactPts[20].x + 1e-6, y: exactPts[20].y };
  const outcomeTinyR = evaluatePerfectCircleStroke(exactPts);
  assert.equal(outcomeTinyR.valid, true);
  assert.equal(outcomeTinyR.evaluation.isExactPerfect, false);
  assert.ok(outcomeTinyR.evaluation.rmsError > 0);
  assert.equal(outcomeTinyR.evaluation.formattedScore, '99,99%');

  const exactPtsGap = generatePythagorean325Circle(true);
  exactPtsGap[exactPtsGap.length - 1] = {
    x: exactPtsGap[0].x + 1e-6,
    y: exactPtsGap[0].y,
  };
  const outcomeTinyGap = evaluatePerfectCircleStroke(exactPtsGap);
  assert.equal(outcomeTinyGap.valid, true);
  assert.equal(outcomeTinyGap.evaluation.isExactPerfect, false);
  assert.ok(outcomeTinyGap.evaluation.closureGap > 0);
  assert.equal(outcomeTinyGap.evaluation.formattedScore, '99,99%');
});

test('PC-RULES-08: floating-point Math.sin/cos circle is NOT assumed exactly equidistant', () => {
  const trigPts = generateCircleStroke({ radius: 250, steps: 120 });
  const outcome = evaluatePerfectCircleStroke(trigPts);
  assert.equal(outcome.valid, true);
  // Most angles have tiny IEEE-754 rounding differences in x^2+y^2
  assert.ok(outcome.evaluation.scoreResult.score > 99.9);
  if (!outcome.evaluation.isExactPerfect) {
    assert.ok(outcome.evaluation.rawError > 0);
    assert.equal(outcome.evaluation.formattedScore, '99,99%');
  }
});

test('PC-RULES-09: radius lower boundary 180 passes and 179.99 fails RADIUS_TOO_SMALL', () => {
  const pass180 = validatePerfectCircleStroke(generateCircleStroke({ radius: 180, steps: 72 }));
  const failSmall = validatePerfectCircleStroke(generateCircleStroke({ radius: 179.99, steps: 72 }));
  assert.equal(pass180.valid, true);
  assert.equal(failSmall.valid, false);
  assert.equal(failSmall.reason, 'RADIUS_TOO_SMALL');
});

test('PC-RULES-10: radius upper boundary 420 passes and 420.01 fails RADIUS_TOO_LARGE', () => {
  const pass420 = validatePerfectCircleStroke(generateCircleStroke({ radius: 420, steps: 72 }));
  const failLarge = validatePerfectCircleStroke(generateCircleStroke({ radius: 420.01, steps: 72 }));
  assert.equal(pass420.valid, true);
  assert.equal(failLarge.valid, false);
  assert.equal(failLarge.reason, 'RADIUS_TOO_LARGE');
});

test('PC-RULES-11: rejects non-finite coordinates with INVALID_COORDINATE', () => {
  const badNan = generateCircleStroke({ radius: 250, steps: 60 });
  badNan[10] = { x: Number.NaN, y: 500 };
  assert.deepEqual(validatePerfectCircleStroke(badNan), {
    valid: false,
    reason: 'INVALID_COORDINATE',
  });

  const badInf = generateCircleStroke({ radius: 250, steps: 60 });
  badInf[5] = { x: 500, y: Number.POSITIVE_INFINITY };
  assert.deepEqual(validatePerfectCircleStroke(badInf), {
    valid: false,
    reason: 'INVALID_COORDINATE',
  });
});

test('PC-RULES-12: rejects points outside the 1000x1000 logical board', () => {
  const out = generateCircleStroke({ radius: 250, steps: 60 });
  out[12] = { x: 1001, y: 500 };
  assert.deepEqual(validatePerfectCircleStroke(out), {
    valid: false,
    reason: 'OUTSIDE_BOARD',
  });

  const outNeg = generateCircleStroke({ radius: 250, steps: 60 });
  outNeg[12] = { x: -0.5, y: 500 };
  assert.deepEqual(validatePerfectCircleStroke(outNeg), {
    valid: false,
    reason: 'OUTSIDE_BOARD',
  });
});

test('PC-RULES-13: consecutive duplicate removal and global distinct sample count', () => {
  const raw = [
    { x: 10, y: 20 },
    { x: 10, y: 20 },
    { x: 10, y: 20 },
    { x: -0, y: 0 },
    { x: 0, y: -0 },
    { x: 10, y: 20 },
  ];
  const dedup = deduplicateConsecutivePoints(raw);
  assert.equal(dedup.length, 3);
  assert.equal(countGloballyDistinctPoints(dedup), 2);
});

test('PC-RULES-14: rejects fewer than 24 globally distinct points (including repeated loops)', () => {
  const tooFew = generateCircleStroke({ radius: 250, steps: 22, sweepDeg: 360 });
  // 22 segments = 23 points (with start==end => 22 distinct points)
  const res = validatePerfectCircleStroke(tooFew);
  assert.equal(res.valid, false);
  assert.equal(res.reason, 'INSUFFICIENT_POINTS');

  // 24 distinct points passes
  const exact24 = generateCircleStroke({ radius: 250, steps: 24, sweepDeg: 360 });
  const pass24 = validatePerfectCircleStroke(exact24);
  assert.equal(pass24.valid, true);
  assert.equal(pass24.distinctPointCount, 24);

  // Duplicate spam with only 12 distinct positions fails INSUFFICIENT_POINTS
  const dupSpam = [];
  for (let i = 0; i < 40; i += 1) {
    dupSpam.push(exact24[i % 12]);
  }
  const dupRes = validatePerfectCircleStroke(dupSpam);
  assert.equal(dupRes.valid, false);
  assert.equal(dupRes.reason, 'INSUFFICIENT_POINTS');
});

test('PC-RULES-15: supports both clockwise and counterclockwise circles symmetrically', () => {
  const cw = evaluatePerfectCircleStroke(generateCircleStroke({ radius: 260, steps: 120, clockwise: true }));
  const ccw = evaluatePerfectCircleStroke(generateCircleStroke({ radius: 260, steps: 120, clockwise: false }));
  assert.equal(cw.valid, true);
  assert.equal(ccw.valid, true);
  assert.equal(cw.evaluation.orientation, 'clockwise');
  assert.equal(ccw.evaluation.orientation, 'counterclockwise');
  assert.ok(cw.evaluation.netAngleDegrees > 359 && cw.evaluation.netAngleDegrees < 361);
  assert.ok(ccw.evaluation.netAngleDegrees < -359 && ccw.evaluation.netAngleDegrees > -361);
});

test('PC-RULES-16: angular wrap-around across -180/+180 seam works cleanly', () => {
  const diff1 = signedAngularDifferenceDeg((175 * Math.PI) / 180, (-175 * Math.PI) / 180);
  const diff2 = signedAngularDifferenceDeg((-175 * Math.PI) / 180, (175 * Math.PI) / 180);
  assert.ok(Math.abs(diff1 - 10) < 1e-9);
  assert.ok(Math.abs(diff2 + 10) < 1e-9);

  // Circle starting right across the -180/+180 seam (left side of board)
  const seam = evaluatePerfectCircleStroke(
    generateCircleStroke({ radius: 250, steps: 120, startDeg: 179 }),
  );
  assert.equal(seam.valid, true);
  assert.ok(Math.abs(seam.evaluation.netAngleDegrees - 360) < 1e-6);
});

test('PC-RULES-17: rejects straight lines, incomplete arcs, double loops, and backtracking', () => {
  // Straight line (never covers 345° and crosses center)
  const line = Array.from({ length: 40 }, (_, i) => ({
    x: 200 + (600 * i) / 39,
    y: 500,
  }));
  const lineRes = validatePerfectCircleStroke(line);
  assert.equal(lineRes.valid, false);
  assert.equal(lineRes.reason, 'CENTER_CROSSING');

  // Incomplete 180° arc
  const arc180 = validatePerfectCircleStroke(
    generateCircleStroke({ radius: 250, steps: 60, sweepDeg: 180 }),
  );
  assert.equal(arc180.valid, false);
  assert.equal(arc180.reason, 'INCOMPLETE_CIRCLE');

  // Double loop (720°)
  const doubleLoop = validatePerfectCircleStroke(
    generateCircleStroke({ radius: 250, steps: 160, sweepDeg: 720 }),
  );
  assert.equal(doubleLoop.valid, false);
  assert.equal(doubleLoop.reason, 'MULTIPLE_LOOPS');

  // Excessive backtracking: 360° net but zigzags adding > 410° total angular movement
  const zigzag = [];
  for (let i = 0; i <= 60; i += 1) {
    const base = (360 * i) / 60;
    const wobble = i === 0 || i === 60 ? 0 : i % 2 === 0 ? -4 : 4;
    const rad = ((base + wobble) * Math.PI) / 180;
    zigzag.push({ x: 500 + Math.cos(rad) * 250, y: 500 + Math.sin(rad) * 250 });
  }
  const backRes = validatePerfectCircleStroke(zigzag);
  assert.equal(backRes.valid, false);
  assert.equal(backRes.reason, 'EXCESSIVE_BACKTRACKING');
});

test('PC-RULES-18: net angle boundaries 345° and 375° inclusive', () => {
  assert.equal(
    validatePerfectCircleStroke(generateCircleStroke({ radius: 250, steps: 100, sweepDeg: 345 })).valid,
    true,
  );
  assert.equal(
    validatePerfectCircleStroke(generateCircleStroke({ radius: 250, steps: 100, sweepDeg: 344.9 })).reason,
    'INCOMPLETE_CIRCLE',
  );
  assert.equal(
    validatePerfectCircleStroke(generateCircleStroke({ radius: 250, steps: 100, sweepDeg: 375 })).valid,
    true,
  );
  assert.equal(
    validatePerfectCircleStroke(generateCircleStroke({ radius: 250, steps: 100, sweepDeg: 375.1 })).reason,
    'MULTIPLE_LOOPS',
  );
});

test('PC-RULES-19: total angular movement boundary 410° inclusive', () => {
  // Go +40°, back -25° (net +15°, total 65°), then finish to net 360° (total 410°)
  const buildPath = (backDeg) => {
    const pts = [];
    const pushArc = (fromDeg, toDeg, stepCount) => {
      for (let i = pts.length === 0 ? 0 : 1; i <= stepCount; i += 1) {
        const d = fromDeg + ((toDeg - fromDeg) * i) / stepCount;
        const rad = (d * Math.PI) / 180;
        pts.push({ x: 500 + Math.cos(rad) * 250, y: 500 + Math.sin(rad) * 250 });
      }
    };
    pushArc(0, 40, 10);
    pushArc(40, 40 - backDeg, 10);
    pushArc(40 - backDeg, 360, 80);
    return pts;
  };

  const pass410 = validatePerfectCircleStroke(buildPath(25)); // total = 40 + 25 + 345 = 410
  assert.equal(pass410.valid, true);

  const fail412 = validatePerfectCircleStroke(buildPath(26)); // total = 40 + 26 + 346 = 412
  assert.equal(fail412.valid, false);
  assert.equal(fail412.reason, 'EXCESSIVE_BACKTRACKING');
});

test('PC-RULES-20: angular step boundary 30° inclusive', () => {
  // Normal 29° steps inside a 360° circle (wait: 360 / 12 = 30° needs >= 24 distinct points)
  const pts = [];
  for (let i = 0; i <= 35; i += 1) {
    const deg = i === 0 ? 0 : 30 + ((330 * (i - 1)) / 34);
    const rad = (deg * Math.PI) / 180;
    pts.push({ x: 500 + Math.cos(rad) * 250, y: 500 + Math.sin(rad) * 250 });
  }
  assert.equal(validatePerfectCircleStroke(pts).valid, true);

  const ptsTooBig = [];
  for (let i = 0; i <= 35; i += 1) {
    const deg = i === 0 ? 0 : 30.2 + ((329.8 * (i - 1)) / 34);
    const rad = (deg * Math.PI) / 180;
    ptsTooBig.push({ x: 500 + Math.cos(rad) * 250, y: 500 + Math.sin(rad) * 250 });
  }
  const failStep = validatePerfectCircleStroke(ptsTooBig);
  assert.equal(failStep.valid, false);
  assert.equal(failStep.reason, 'ANGULAR_STEP_TOO_LARGE');
});

test('PC-RULES-21: center crossing detection catches exact point and segment crossing O', () => {
  assert.equal(segmentCrossesCenter({ x: 300, y: 500 }, { x: 700, y: 500 }), true);
  assert.equal(segmentCrossesCenter({ x: 300, y: 300 }, { x: 700, y: 700 }), true);
  assert.equal(segmentCrossesCenter({ x: 500, y: 500 }, { x: 700, y: 500 }), true);
  assert.equal(segmentCrossesCenter({ x: 300, y: 300 }, { x: 700, y: 300 }), false);

  const crosses = generateCircleStroke({ radius: 250, steps: 60 });
  crosses.splice(15, 0, { x: 500, y: 500 });
  assert.deepEqual(validatePerfectCircleStroke(crosses), {
    valid: false,
    reason: 'CENTER_CROSSING',
  });
});

test('PC-RULES-22: rejects gesture exceeding MAX_SAMPLES without truncating', () => {
  const huge = Array.from({ length: PERFECT_CIRCLE_MAX_SAMPLES + 1 }, (_, i) => ({
    x: 500 + Math.cos(i * 0.0005) * 250,
    y: 500 + Math.sin(i * 0.0005) * 250,
  }));
  assert.deepEqual(validatePerfectCircleStroke(huge), {
    valid: false,
    reason: 'MAX_SAMPLES_EXCEEDED',
  });
});

test('PC-RULES-23: angular binning picks max abs deviation per 1° bin with earliest tie-break', () => {
  // Angle 0° (right side) = (750, 500) -> R = 250
  const pts = [
    { x: 750, y: 500 }, // idx 0, bin 0, dev = 0
    { x: 760, y: 500 }, // idx 1, bin 0, dev = +10
    { x: 740, y: 500 }, // idx 2, bin 0, dev = -10 (equal abs! must keep idx 1)
    { x: 770, y: 500 }, // idx 3, bin 0, dev = +20 (strictly larger! replaces idx 1)
  ];
  const binned = computeAngularBinsAndRms(pts, 250);
  assert.equal(binned.occupiedBinCount, 1);
  assert.equal(binned.bins[0].sampleIndex, 3);
  assert.equal(binned.bins[0].signedDeviation, 20);
  assert.equal(binned.rmsError, 20);

  // Tie check directly
  const tiePts = [
    { x: 750, y: 500 }, // idx 0
    { x: 760, y: 500 }, // idx 1, +10
    { x: 740, y: 500 }, // idx 2, -10
  ];
  const tieRes = computeAngularBinsAndRms(tiePts, 250);
  assert.equal(tieRes.bins[0].sampleIndex, 1);
  assert.equal(tieRes.bins[0].direction, 'outward');

  assert.equal(normalizeAngleDeg(-Math.PI / 2), 270);
  assert.equal(getAngularBinIndex(359.999), 359);
  assert.equal(getAngularBinIndex(360), 0);
});

test('PC-RULES-24: screen Y-axis sectors identify top/bottom/left/right accurately', () => {
  assert.equal(getCircleSector({ x: 500, y: 250 }), 'top');
  assert.equal(getCircleSector({ x: 500, y: 750 }), 'bottom');
  assert.equal(getCircleSector({ x: 250, y: 500 }), 'left');
  assert.equal(getCircleSector({ x: 750, y: 500 }), 'right');
  assert.equal(getCircleSector({ x: 680, y: 320 }), 'top-right');
  assert.equal(getCircleSector({ x: 320, y: 680 }), 'bottom-left');
});

test('PC-RULES-25: distorted ellipse and noisy circle remain valid with lower scores', () => {
  const ellipse = Array.from({ length: 121 }, (_, i) => {
    const rad = (Math.PI * 2 * i) / 120;
    return { x: 500 + Math.cos(rad) * 240, y: 500 + Math.sin(rad) * 320 };
  });
  const ellipseRes = evaluatePerfectCircleStroke(ellipse);
  assert.equal(ellipseRes.valid, true);
  assert.ok(ellipseRes.evaluation.scoreResult.score > 40);
  assert.ok(ellipseRes.evaluation.scoreResult.score < 90);

  const noisy = generateCircleStroke({
    radius: 260,
    steps: 120,
    radiusFn: (deg) => 260 + 18 * Math.sin((deg * 5 * Math.PI) / 180),
  });
  const noisyRes = evaluatePerfectCircleStroke(noisy);
  assert.equal(noisyRes.valid, true);
  assert.ok(noisyRes.evaluation.scoreResult.score < 98);
});

test('PC-RULES-26: similar geometry at different sampling densities yields comparable scores', () => {
  const sparse = evaluatePerfectCircleStroke(
    generateCircleStroke({
      radius: 250,
      steps: 40,
      radiusFn: (deg) => 250 + 12 * Math.sin((deg * 2 * Math.PI) / 180),
    }),
  );
  const dense = evaluatePerfectCircleStroke(
    generateCircleStroke({
      radius: 250,
      steps: 360,
      radiusFn: (deg) => 250 + 12 * Math.sin((deg * 2 * Math.PI) / 180),
    }),
  );
  assert.equal(sparse.valid, true);
  assert.equal(dense.valid, true);
  const diff = Math.abs(
    sparse.evaluation.scoreResult.score - dense.evaluation.scoreResult.score,
  );
  // Documented acceptable density delta due to occupied-bin RMS sampling
  assert.ok(diff < 1.5, `Expected diff < 1.5, got ${diff}`);
});

test('PC-RULES-27: feedback thresholds, closure advice gating, and invalid messages', () => {
  assert.equal(
    getPerfectCircleFeedback({ isPerfect: true, score: 100, rmsError: 0, closureGap: 0 }),
    'Vòng tròn hoàn hảo tuyệt đối!',
  );
  assert.equal(
    getPerfectCircleFeedback({ isPerfect: false, score: 99.95, rmsError: 0.1, closureGap: 0 }),
    'Chỉ thiếu một chút nữa thôi!',
  );
  assert.equal(
    getPerfectCircleFeedback({ isPerfect: false, score: 99.2, rmsError: 2, closureGap: 0 }),
    'Tròn đến khó tin!',
  );
  assert.equal(
    getPerfectCircleFeedback({ isPerfect: false, score: 97.5, rmsError: 6, closureGap: 0 }),
    'Tay bạn khá chuẩn đấy!',
  );
  assert.equal(
    getPerfectCircleFeedback({ isPerfect: false, score: 95.5, rmsError: 10, closureGap: 0 }),
    'Gần hoàn hảo rồi!',
  );
  assert.equal(
    getPerfectCircleFeedback({ isPerfect: false, score: 91, rmsError: 5, closureGap: 50 }),
    'Thử khép vòng tròn chính xác hơn nhé!',
  );
  assert.equal(
    getPerfectCircleFeedback({ isPerfect: false, score: 91, rmsError: 25, closureGap: 0 }),
    'Thử giữ đều tay quanh tâm hơn nhé!',
  );
  assert.equal(
    getPerfectCircleFeedback({ isPerfect: false, score: 85, rmsError: 35, closureGap: 10 }),
    'Khá tốt, thử thêm một lần nữa!',
  );
  assert.equal(
    getPerfectCircleFeedback({ isPerfect: false, score: 70, rmsError: 60, closureGap: 40 }),
    'Vòng tròn này hơi cá tính!',
  );

  // Advice highlights closure gap when 0.2*C > 0.8*D
  const gapAdvice = getPerfectCircleAdvice({
    isPerfect: false,
    rmsError: 2,
    closureGap: 20,
    worstDeviation: null,
  });
  assert.ok(gapAdvice?.includes('20 đơn vị'));

  assert.equal(formatCircleUnits(0.004), '< 0,01');
  assert.equal(
    getInvalidStrokeMessage('RADIUS_TOO_SMALL'),
    'Bạn bắt đầu hơi gần tâm. Hãy vẽ vòng lớn hơn.',
  );
  assert.equal(
    getInvalidStrokeMessage('MULTIPLE_LOOPS'),
    'Chỉ vẽ một vòng thôi nhé!',
  );
});

test('PC-RULES-28: metadata extraction rejects forged/inconsistent records and keeps no trajectory', () => {
  const evaluated = evaluatePerfectCircleStroke(
    generateCircleStroke({ radius: 250, steps: 80 }),
  );
  assert.equal(evaluated.valid, true);
  const res = createGameResult({
    gameId: 'perfect-circle',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: evaluated.evaluation.rawError,
    scale: evaluated.evaluation.scale,
    unit: 'grid-unit',
    playedAt: '2026-12-23T01:00:00.000Z',
    summaryText: evaluated.evaluation.summaryText,
    meta: evaluated.evaluation.meta,
  });

  const meta = extractPerfectCircleMetadata(res);
  assert.notEqual(meta, null);
  assert.equal('points' in meta, false);
  assert.equal('trajectory' in meta, false);

  // Tampered rmsError must be rejected
  const tampered = createGameResult({
    gameId: 'perfect-circle',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: evaluated.evaluation.rawError,
    scale: 250,
    unit: 'grid-unit',
    playedAt: '2026-12-23T01:00:00.000Z',
    summaryText: 'Tampered',
    meta: { ...evaluated.evaluation.meta, rmsError: 55 },
  });
  assert.equal(extractPerfectCircleMetadata(tampered), null);

  // Contradictory perfect flag rejected
  const fakePerfect = createGameResult({
    gameId: 'perfect-circle',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 0,
    scale: 250,
    unit: 'grid-unit',
    playedAt: '2026-12-23T01:00:00.000Z',
    summaryText: 'Fake perfect',
    meta: { ...evaluated.evaluation.meta, rmsError: 1 },
  });
  assert.equal(extractPerfectCircleMetadata(fakePerfect), null);
});

test('PC-RULES-29: normalized record comparison and share text URL handling', () => {
  const prev = createGameResult({
    gameId: 'perfect-circle',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 20, // 20 / 200 = 0.10
    scale: 200,
    unit: 'grid-unit',
    playedAt: '2026-12-23T01:00:00.000Z',
    summaryText: 'prev',
  });
  const betterDiffRadius = createGameResult({
    gameId: 'perfect-circle',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 21, // 21 / 350 = 0.06 (better!)
    scale: 350,
    unit: 'grid-unit',
    playedAt: '2026-12-23T01:01:00.000Z',
    summaryText: 'better',
  });
  const msg = computePerfectCircleRecordImprovement(betterDiffRadius, prev);
  assert.ok(msg?.includes('Độ lệch theo bán kính giảm'));

  assert.equal(getShareablePerfectCircleUrl('http://localhost:3000'), null);
  assert.equal(getShareablePerfectCircleUrl('http://127.0.0.1:4173'), null);
  assert.equal(
    getShareablePerfectCircleUrl('https://almost100.com'),
    'https://almost100.com/vi/perfect-circle/',
  );

  const shareText = buildPerfectCircleShareText(
    betterDiffRadius,
    'https://almost100.com/vi/perfect-circle/',
  );
  assert.ok(shareText.includes('94,00%'));
  assert.ok(shareText.includes('https://almost100.com/vi/perfect-circle/'));

  const history = extractValidRecentCircleAttempts([prev]);
  assert.equal(history.length, 0); // missing meta safely filtered
});

test('PC-RULES-30: deterministic 1000-stroke corpus verifies validation and scoring invariants', () => {
  const rng = makeSeededRng(20261223);
  let validCount = 0;
  let invalidCount = 0;
  const reasonCounts = new Map();

  for (let i = 0; i < 1000; i += 1) {
    const mode = i % 5;
    let pts;

    if (mode === 0) {
      // Valid perturbed circles (both CW and CCW)
      const r = 185 + rng() * 225;
      const steps = 40 + Math.floor(rng() * 140);
      const sweep = 348 + rng() * 24;
      const cw = rng() >= 0.5;
      const wobbleAmp = rng() * 18;
      const phase = rng() * Math.PI * 2;
      const freq = 1 + Math.floor(rng() * 4);
      pts = generateCircleStroke({
        radius: r,
        steps,
        sweepDeg: sweep,
        startDeg: rng() * 360,
        clockwise: cw,
        closeExactly: false,
        radiusFn: (deg) => {
          const val = r + wobbleAmp * Math.sin((deg * freq * Math.PI) / 180 + phase);
          return Math.max(20, Math.min(480, val));
        },
      });
    } else if (mode === 1) {
      // Invalid small radius or large radius
      const r = rng() < 0.5 ? 50 + rng() * 120 : 425 + rng() * 60;
      pts = generateCircleStroke({ radius: r, steps: 60, sweepDeg: 360 });
    } else if (mode === 2) {
      // Incomplete arcs
      const r = 200 + rng() * 180;
      pts = generateCircleStroke({
        radius: r,
        steps: 60,
        sweepDeg: 60 + rng() * 270,
      });
    } else if (mode === 3) {
      // Multiple loops
      const r = 200 + rng() * 180;
      pts = generateCircleStroke({
        radius: r,
        steps: 140,
        sweepDeg: 385 + rng() * 360,
      });
    } else {
      // Insufficient points or straight lines or outside board
      const sub = i % 3;
      if (sub === 0) {
        pts = generateCircleStroke({ radius: 240, steps: 5 + Math.floor(rng() * 15) });
      } else if (sub === 1) {
        pts = Array.from({ length: 30 }, (_, k) => ({
          x: 200 + k * 20,
          y: 500 + (k % 2 === 0 ? 0 : 1),
        }));
      } else {
        pts = generateCircleStroke({ radius: 250, steps: 60 });
        pts[10] = { x: 1050, y: 500 };
      }
    }

    const outcome = evaluatePerfectCircleStroke(pts);
    if (outcome.valid) {
      validCount += 1;
      const e = outcome.evaluation;
      assert.ok(e.radius >= 180 && e.radius <= 420);
      assert.ok(e.scoreResult.score >= 0 && e.scoreResult.score <= 100);
      assert.ok(e.rmsError >= 0 && Number.isFinite(e.rmsError));
      assert.ok(e.closureGap >= 0 && Number.isFinite(e.closureGap));
      assert.ok(e.occupiedBins >= 1 && e.occupiedBins <= 360);
      assert.ok(e.distinctPointCount >= 24);
      assert.equal(e.isExactPerfect, e.rawError === 0);
      if (e.rawError > 0) {
        assert.ok(e.scoreResult.score <= 99.99);
        assert.equal(e.scoreResult.isPerfect, false);
      }
    } else {
      invalidCount += 1;
      reasonCounts.set(outcome.reason, (reasonCounts.get(outcome.reason) ?? 0) + 1);
      assert.ok(getInvalidStrokeMessage(outcome.reason).length > 5);
    }
  }

  assert.equal(validCount + invalidCount, 1000);
  assert.ok(validCount >= 180, `Expected >= 180 valid strokes, got ${validCount}`);
  assert.ok(invalidCount >= 700, `Expected >= 700 invalid strokes, got ${invalidCount}`);
  assert.ok(reasonCounts.size >= 5, `Expected >= 5 distinct invalid reasons, got ${reasonCounts.size}`);
});
