import test from 'node:test';
import assert from 'node:assert/strict';
import { attachCanvasInputAdapter } from '../src/core/input/index.ts';
import { createGameResult } from '../src/core/results/index.ts';
import {
  PERFECT_CIRCLE_CENTER,
  PERFECT_CIRCLE_MAX_SAMPLES,
  computeDistance,
  computePerfectCircleRecordImprovement,
  computeSquaredDistance,
  computeStableSignedRadialDeviation,
  createPerfectCircleController,
  evaluatePerfectCircleStroke,
  extractPerfectCircleMetadata,
  extractValidRecentCircleAttempts,
  formatCircleUnits,
  formatClosureGapMessage,
  formatWorstDeviationMessage,
  getAngularBinIndex,
  getCircleSector,
  getInvalidStrokeMessage,
  getPerfectCircleAdvice,
  getShareablePerfectCircleUrl,
  isFinitePoint,
  isInsideBoard,
  normalizeAngleDeg,
  segmentCrossesCenter,
  validatePerfectCircleStroke,
} from '../src/games/perfect-circle/index.ts';
import { GameEngine } from '../src/core/engine/index.ts';
import { MemoryStorageAdapter } from '../src/core/storage/index.ts';
import { PERFECT_CIRCLE_DEFINITION } from '../src/games/perfect-circle/index.ts';

function genCircle(radius = 250, steps = 90, opts = {}) {
  const startDeg = opts.startDeg ?? 0;
  const sweepDeg = opts.sweepDeg ?? 360;
  const dir = opts.clockwise === false ? -1 : 1;
  const pts = [];
  for (let i = 0; i <= steps; i += 1) {
    if (opts.closeExactly !== false && sweepDeg === 360 && i === steps) {
      pts.push({ x: pts[0].x, y: pts[0].y });
      break;
    }
    const rad = ((startDeg + dir * ((sweepDeg * i) / steps)) * Math.PI) / 180;
    pts.push({
      x: 500 + Math.cos(rad) * radius,
      y: 500 + Math.sin(rad) * radius,
    });
  }
  return pts;
}

function makeFakeElement() {
  const listeners = new Map();
  return {
    addEventListener: (type, fn) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener: (type, fn) => {
      listeners.get(type)?.delete(fn);
    },
    dispatch: (type, event) => {
      for (const fn of listeners.get(type) ?? []) fn(event);
    },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 500, height: 500 }),
    setPointerCapture: () => {},
    hasPointerCapture: () => false,
    releasePointerCapture: () => {},
  };
}

test('PC-EDGE-01: InputAdapter emits coalesced pointermove samples in order when enabled', () => {
  const el = makeFakeElement();
  const received = [];
  const session = attachCanvasInputAdapter(
    el,
    { onPointerMove: (e) => received.push({ x: e.logicalX, y: e.logicalY }) },
    {
      logicalSize: { width: 1000, height: 1000 },
      useCoalescedEvents: true,
      keyboardTarget: null,
    },
  );

  el.dispatch('pointerdown', {
    isPrimary: true,
    pointerId: 1,
    pointerType: 'mouse',
    button: 0,
    clientX: 100,
    clientY: 100,
  });
  el.dispatch('pointermove', {
    isPrimary: true,
    pointerId: 1,
    pointerType: 'mouse',
    clientX: 150,
    clientY: 150,
    getCoalescedEvents: () => [
      { pointerId: 1, pointerType: 'mouse', clientX: 110, clientY: 110 },
      { pointerId: 2, pointerType: 'touch', clientX: 400, clientY: 400 }, // ignored
      { pointerId: 1, pointerType: 'mouse', clientX: 130, clientY: 130 },
      { pointerId: 1, pointerType: 'mouse', clientX: 150, clientY: 150 },
    ],
  });

  assert.deepEqual(received, [
    { x: 220, y: 220 },
    { x: 260, y: 260 },
    { x: 300, y: 300 },
  ]);
  session.detach();
});

test('PC-EDGE-02: InputAdapter falls back cleanly when getCoalescedEvents returns empty or throws', () => {
  const el = makeFakeElement();
  const received = [];
  const session = attachCanvasInputAdapter(
    el,
    { onPointerMove: (e) => received.push({ x: e.logicalX, y: e.logicalY }) },
    {
      logicalSize: { width: 1000, height: 1000 },
      useCoalescedEvents: true,
      keyboardTarget: null,
    },
  );

  el.dispatch('pointerdown', {
    isPrimary: true,
    pointerId: 1,
    pointerType: 'mouse',
    button: 0,
    clientX: 50,
    clientY: 50,
  });
  el.dispatch('pointermove', {
    isPrimary: true,
    pointerId: 1,
    pointerType: 'mouse',
    clientX: 100,
    clientY: 100,
    getCoalescedEvents: () => [],
  });
  el.dispatch('pointermove', {
    isPrimary: true,
    pointerId: 1,
    pointerType: 'mouse',
    clientX: 200,
    clientY: 200,
    getCoalescedEvents: () => {
      throw new Error('unsupported');
    },
  });

  assert.deepEqual(received, [
    { x: 200, y: 200 },
    { x: 400, y: 400 },
  ]);
  session.detach();
});

test('PC-EDGE-03: InputAdapter ignores coalesced events when useCoalescedEvents is false', () => {
  const el = makeFakeElement();
  const received = [];
  const session = attachCanvasInputAdapter(
    el,
    { onPointerMove: (e) => received.push(e.logicalX) },
    {
      logicalSize: { width: 1000, height: 1000 },
      keyboardTarget: null,
    },
  );
  el.dispatch('pointerdown', {
    isPrimary: true,
    pointerId: 1,
    pointerType: 'mouse',
    button: 0,
    clientX: 50,
    clientY: 50,
  });
  el.dispatch('pointermove', {
    isPrimary: true,
    pointerId: 1,
    pointerType: 'mouse',
    clientX: 100,
    clientY: 100,
    getCoalescedEvents: () => [
      { pointerId: 1, pointerType: 'mouse', clientX: 60, clientY: 60 },
      { pointerId: 1, pointerType: 'mouse', clientX: 80, clientY: 80 },
    ],
  });
  assert.deepEqual(received, [200]);
  session.detach();
});

test('PC-EDGE-04: numeric stability avoids catastrophic cancellation near R', () => {
  const first = { x: 750, y: 500 }; // R = 250
  const rSq = 250 * 250;
  const nearOut = { x: 750 + 1e-12, y: 500 };
  const nearIn = { x: 750 - 1e-12, y: 500 };
  const expectedOut = (nearOut.x - 500) - 250;
  const expectedIn = (nearIn.x - 500) - 250;
  const devOut = computeStableSignedRadialDeviation(nearOut, first, 250, rSq);
  const devIn = computeStableSignedRadialDeviation(nearIn, first, 250, rSq);
  assert.ok(devOut > 0);
  assert.ok(devIn < 0);
  assert.ok(Math.abs(devOut - expectedOut) < 1e-14);
  assert.ok(Math.abs(devIn - expectedIn) < 1e-14);
});

test('PC-EDGE-05: exact point at same R^2 returns exactly 0 deviation', () => {
  const first = { x: 825, y: 500 }; // 325, 0
  const exactOther = { x: 500 + 260, y: 500 + 195 }; // 260^2 + 195^2 = 67600 + 38025 = 105625 = 325^2
  assert.equal(
    computeStableSignedRadialDeviation(exactOther, first, 325, 325 * 325),
    0,
  );
});

test('PC-EDGE-06: empty, null-ish, and single-point strokes return INSUFFICIENT_POINTS', () => {
  assert.deepEqual(validatePerfectCircleStroke([]), {
    valid: false,
    reason: 'INSUFFICIENT_POINTS',
  });
  assert.deepEqual(validatePerfectCircleStroke(null), {
    valid: false,
    reason: 'INSUFFICIENT_POINTS',
  });
  assert.deepEqual(validatePerfectCircleStroke([{ x: 750, y: 500 }]), {
    valid: false,
    reason: 'INSUFFICIENT_POINTS',
  });
});

test('PC-EDGE-07: duplicate-only points at valid radius return INSUFFICIENT_POINTS', () => {
  const pts = Array.from({ length: 50 }, () => ({ x: 750, y: 500 }));
  assert.deepEqual(validatePerfectCircleStroke(pts), {
    valid: false,
    reason: 'INSUFFICIENT_POINTS',
  });
});

test('PC-EDGE-08: counterclockwise wrap-around across -180/+180 seam succeeds', () => {
  const res = evaluatePerfectCircleStroke(
    genCircle(280, 100, { startDeg: -179, clockwise: false }),
  );
  assert.equal(res.valid, true);
  assert.equal(res.evaluation.orientation, 'counterclockwise');
  assert.ok(Math.abs(res.evaluation.netAngleDegrees + 360) < 1e-6);
});

test('PC-EDGE-09: multiple valid radii (180, 220, 300, 360, 420) evaluate consistently', () => {
  for (const r of [180, 220, 300, 360, 420]) {
    const res = evaluatePerfectCircleStroke(genCircle(r, 90));
    assert.equal(res.valid, true, `radius=${r}`);
    assert.ok(Math.abs(res.evaluation.radius - r) < 1e-9);
    assert.ok(res.evaluation.scoreResult.score > 99.9);
  }
});

test('PC-EDGE-10: segmentCrossesCenter rejects collinear pass-through and allows chord missing O', () => {
  assert.equal(segmentCrossesCenter({ x: 200, y: 500 }, { x: 800, y: 500 }), true);
  assert.equal(segmentCrossesCenter({ x: 500, y: 200 }, { x: 500, y: 800 }), true);
  assert.equal(segmentCrossesCenter({ x: 200, y: 499 }, { x: 800, y: 499 }), false);
  assert.equal(segmentCrossesCenter({ x: 500, y: 500 }, { x: 600, y: 600 }), true);
});

test('PC-EDGE-11: isFinitePoint, isInsideBoard, computeDistance, computeSquaredDistance', () => {
  assert.equal(isFinitePoint({ x: 0, y: 1000 }), true);
  assert.equal(isFinitePoint({ x: Number.NaN, y: 0 }), false);
  assert.equal(isFinitePoint(null), false);
  assert.equal(isInsideBoard(0, 0), true);
  assert.equal(isInsideBoard(1000, 1000), true);
  assert.equal(isInsideBoard(-0.001, 500), false);
  assert.equal(isInsideBoard(500, 1000.001), false);
  assert.equal(computeDistance({ x: 0, y: 0 }, { x: 3, y: 4 }), 5);
  assert.equal(computeSquaredDistance({ x: 0, y: 0 }, { x: 3, y: 4 }), 25);
});

test('PC-EDGE-12: normalizeAngleDeg and getAngularBinIndex handle edge angles cleanly', () => {
  assert.equal(normalizeAngleDeg(0), 0);
  assert.equal(normalizeAngleDeg(Math.PI), 180);
  assert.equal(normalizeAngleDeg(Math.PI * 2), 0);
  assert.equal(normalizeAngleDeg(-Math.PI / 4), 315);
  assert.equal(getAngularBinIndex(-0.0001), 359);
  assert.equal(getAngularBinIndex(360.5), 0);
});

test('PC-EDGE-13: all 8 circle sectors map screen Y-down accurately', () => {
  const cases = [
    [750, 500, 'right'],
    [680, 680, 'bottom-right'],
    [500, 750, 'bottom'],
    [320, 680, 'bottom-left'],
    [250, 500, 'left'],
    [320, 320, 'top-left'],
    [500, 250, 'top'],
    [680, 320, 'top-right'],
  ];
  for (const [x, y, expected] of cases) {
    assert.equal(getCircleSector({ x, y }, PERFECT_CIRCLE_CENTER), expected);
  }
});

test('PC-EDGE-14: formatCircleUnits handles 0, tiny, standard, and invalid inputs', () => {
  assert.equal(formatCircleUnits(0), '0');
  assert.equal(formatCircleUnits(0.00001), '< 0,01');
  assert.equal(formatCircleUnits(8.2), '8,2');
  assert.equal(formatCircleUnits(-5), '—');
  assert.equal(formatCircleUnits(Number.NaN), '—');
});

test('PC-EDGE-15: formatClosureGapMessage returns null for exact closure', () => {
  assert.equal(formatClosureGapMessage(0), null);
  assert.equal(
    formatClosureGapMessage(8.2),
    'Hai đầu nét vẽ còn cách nhau 8,2 đơn vị.',
  );
  assert.equal(
    formatClosureGapMessage(0.001),
    'Hai đầu nét vẽ còn cách nhau < 0,01 đơn vị.',
  );
});

test('PC-EDGE-16: formatWorstDeviationMessage covers outward, inward, and tiny deviations', () => {
  assert.equal(formatWorstDeviationMessage(null), null);
  assert.equal(
    formatWorstDeviationMessage({
      bin: 270,
      sampleIndex: 10,
      point: { x: 500, y: 240 },
      radius: 260,
      signedDeviation: 10,
      absDeviation: 10,
      angleDeg: 270,
      sector: 'top',
      direction: 'outward',
    }),
    'Đoạn phía trên bị lệch ra ngoài.',
  );
  assert.equal(
    formatWorstDeviationMessage({
      bin: 180,
      sampleIndex: 20,
      point: { x: 260, y: 500 },
      radius: 240,
      signedDeviation: -10,
      absDeviation: 10,
      angleDeg: 180,
      sector: 'left',
      direction: 'inward',
    }),
    'Đoạn bên trái hơi lõm vào trong.',
  );
  assert.ok(
    formatWorstDeviationMessage({
      bin: 0,
      sampleIndex: 1,
      point: { x: 750.001, y: 500 },
      radius: 250.001,
      signedDeviation: 0.001,
      absDeviation: 0.001,
      angleDeg: 0,
      sector: 'right',
      direction: 'outward',
    })?.includes('< 0,01 đơn vị'),
  );
});

test('PC-EDGE-17: getPerfectCircleAdvice prefers worst deviation over closure when RMS dominates', () => {
  const advice = getPerfectCircleAdvice({
    isPerfect: false,
    rmsError: 20,
    closureGap: 5,
    worstDeviation: {
      bin: 90,
      sampleIndex: 5,
      point: { x: 500, y: 780 },
      radius: 280,
      signedDeviation: 30,
      absDeviation: 30,
      angleDeg: 90,
      sector: 'bottom',
      direction: 'outward',
    },
  });
  assert.equal(advice, 'Đoạn phía dưới bị lệch ra ngoài.');
});

test('PC-EDGE-18: every InvalidStrokeReason maps to a distinct Vietnamese message', () => {
  const reasons = [
    'INVALID_COORDINATE',
    'RADIUS_TOO_SMALL',
    'RADIUS_TOO_LARGE',
    'INSUFFICIENT_POINTS',
    'CENTER_CROSSING',
    'INCOMPLETE_CIRCLE',
    'MULTIPLE_LOOPS',
    'EXCESSIVE_BACKTRACKING',
    'ANGULAR_STEP_TOO_LARGE',
    'OUTSIDE_BOARD',
    'MAX_SAMPLES_EXCEEDED',
  ];
  const msgs = new Set(reasons.map((r) => getInvalidStrokeMessage(r)));
  assert.equal(msgs.size, reasons.length);
});

test('PC-EDGE-19: extractPerfectCircleMetadata rejects wrong unit, gameId, and out-of-range fields', () => {
  const wrongUnit = createGameResult({
    gameId: 'perfect-circle',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 5,
    scale: 250,
    unit: 'radius-ratio',
    playedAt: '2026-12-23T01:00:00.000Z',
    summaryText: 'wrong unit',
  });
  assert.equal(extractPerfectCircleMetadata(wrongUnit), null);

  const badBins = createGameResult({
    gameId: 'perfect-circle',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 4,
    scale: 250,
    unit: 'grid-unit',
    playedAt: '2026-12-23T01:00:00.000Z',
    summaryText: 'bad bins',
    meta: {
      radius: 250,
      rmsError: 5,
      closureGap: 0,
      maxDeviation: 5,
      signedMaxDeviation: 5,
      occupiedBins: 361,
      sampleCount: 40,
      netAngleDegrees: 360,
      totalAngularMovementDegrees: 360,
    },
  });
  assert.equal(extractPerfectCircleMetadata(badBins), null);
});

test('PC-EDGE-20: extractPerfectCircleMetadata rejects sampleCount below 24 or above MAX_SAMPLES', () => {
  const make = (sampleCount) =>
    createGameResult({
      gameId: 'perfect-circle',
      rulesVersion: 1,
      scoringVersion: 1,
      difficulty: 'standard',
      inputType: 'mouse',
      rawError: 4,
      scale: 250,
      unit: 'grid-unit',
      playedAt: '2026-12-23T01:00:00.000Z',
      summaryText: 'x',
      meta: {
        radius: 250,
        rmsError: 5,
        closureGap: 0,
        maxDeviation: 5,
        signedMaxDeviation: 5,
        occupiedBins: 24,
        sampleCount,
        netAngleDegrees: 360,
        totalAngularMovementDegrees: 360,
      },
    });
  assert.equal(extractPerfectCircleMetadata(make(23)), null);
  assert.equal(extractPerfectCircleMetadata(make(PERFECT_CIRCLE_MAX_SAMPLES + 1)), null);
  assert.notEqual(extractPerfectCircleMetadata(make(24)), null);
});

test('PC-EDGE-21: extractValidRecentCircleAttempts caps output at 3 newest entries', () => {
  const items = [1, 2, 3, 4, 5].map((n) =>
    createGameResult({
      gameId: 'perfect-circle',
      rulesVersion: 1,
      scoringVersion: 1,
      difficulty: 'standard',
      inputType: 'mouse',
      rawError: 0.8 * n,
      scale: 250,
      unit: 'grid-unit',
      playedAt: `2026-12-23T01:0${n}:00.000Z`,
      summaryText: `n=${n}`,
      meta: {
        radius: 250,
        rmsError: n,
        closureGap: 0,
        maxDeviation: n,
        signedMaxDeviation: n,
        occupiedBins: 60,
        sampleCount: 60,
        netAngleDegrees: 360,
        totalAngularMovementDegrees: 360,
      },
    }),
  );
  const recent = extractValidRecentCircleAttempts(items);
  assert.equal(recent.length, 3);
  assert.equal(recent[0].meta.rmsError, 1);
  assert.equal(recent[2].meta.rmsError, 3);
});

test('PC-EDGE-22: computePerfectCircleRecordImprovement handles same-radius and incompatible cases', () => {
  const prev = createGameResult({
    gameId: 'perfect-circle',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 10,
    scale: 250,
    unit: 'grid-unit',
    playedAt: '2026-12-23T01:00:00.000Z',
    summaryText: 'prev',
  });
  const better = createGameResult({
    gameId: 'perfect-circle',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 4,
    scale: 250,
    unit: 'grid-unit',
    playedAt: '2026-12-23T01:01:00.000Z',
    summaryText: 'better',
  });
  const touchBetter = createGameResult({
    gameId: 'perfect-circle',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'touch',
    rawError: 2,
    scale: 250,
    unit: 'grid-unit',
    playedAt: '2026-12-23T01:02:00.000Z',
    summaryText: 'touch',
  });
  assert.ok(computePerfectCircleRecordImprovement(better, prev)?.includes('6 đơn vị'));
  assert.equal(computePerfectCircleRecordImprovement(prev, better), null);
  assert.equal(computePerfectCircleRecordImprovement(touchBetter, prev), null);
});

test('PC-EDGE-23: getShareablePerfectCircleUrl rejects file/ftp/loopback and accepts public origins', () => {
  assert.equal(getShareablePerfectCircleUrl('file:///d:/test'), null);
  assert.equal(getShareablePerfectCircleUrl('ftp://almost100.com'), null);
  assert.equal(getShareablePerfectCircleUrl('http://[::1]:3000'), null);
  assert.equal(getShareablePerfectCircleUrl(''), null);
  assert.equal(
    getShareablePerfectCircleUrl('https://play.almost100.com'),
    'https://play.almost100.com/vi/perfect-circle/',
  );
});

test('PC-EDGE-24: controller rejects pointerdown outside board safely in READY', async () => {
  const invalids = [];
  const engine = new GameEngine({
    definition: PERFECT_CIRCLE_DEFINITION,
    storage: new MemoryStorageAdapter(),
    controller: createPerfectCircleController({
      onInvalidStroke: (reason) => invalids.push(reason),
    }),
  });
  await engine.prepare();
  engine.dispatchPointerDown({
    logicalX: -20,
    logicalY: 500,
    cssX: -10,
    cssY: 250,
    inputType: 'mouse',
    pointerId: 1,
    isInsideBounds: false,
  });
  assert.equal(engine.getSnapshot().session.state, 'READY');
  assert.equal(invalids[0], 'OUTSIDE_BOARD');
  engine.dispose();
});

test('PC-EDGE-25: controller rejects pointerdown directly on center (500, 500)', async () => {
  const invalids = [];
  const engine = new GameEngine({
    definition: PERFECT_CIRCLE_DEFINITION,
    storage: new MemoryStorageAdapter(),
    controller: createPerfectCircleController({
      onInvalidStroke: (reason) => invalids.push(reason),
    }),
  });
  await engine.prepare();
  engine.dispatchPointerDown({
    logicalX: 500,
    logicalY: 500,
    cssX: 250,
    cssY: 250,
    inputType: 'mouse',
    pointerId: 1,
    isInsideBounds: true,
  });
  assert.equal(engine.getSnapshot().session.state, 'READY');
  assert.equal(invalids[0], 'CENTER_CROSSING');
  engine.dispose();
});

test('PC-EDGE-26: controller ignores pointermove and pointerup when not drawing', async () => {
  const engine = new GameEngine({
    definition: PERFECT_CIRCLE_DEFINITION,
    storage: new MemoryStorageAdapter(),
    controller: createPerfectCircleController(),
  });
  await engine.prepare();
  engine.dispatchPointerMove({
    logicalX: 750,
    logicalY: 500,
    cssX: 375,
    cssY: 250,
    inputType: 'mouse',
    pointerId: 1,
    isInsideBounds: true,
  });
  engine.dispatchPointerUp({
    logicalX: 750,
    logicalY: 500,
    cssX: 375,
    cssY: 250,
    inputType: 'mouse',
    pointerId: 1,
    isInsideBounds: true,
  });
  assert.equal(engine.getSnapshot().session.state, 'READY');
  engine.dispose();
});

test('PC-EDGE-27: controller does not mutate stored coordinates when logical surface resizes', async () => {
  const controller = createPerfectCircleController();
  const engine = new GameEngine({
    definition: PERFECT_CIRCLE_DEFINITION,
    storage: new MemoryStorageAdapter(),
    controller,
  });
  await engine.prepare();
  const pts = genCircle(260, 80);
  engine.dispatchPointerDown({
    logicalX: pts[0].x,
    logicalY: pts[0].y,
    cssX: pts[0].x / 2,
    cssY: pts[0].y / 2,
    inputType: 'mouse',
    pointerId: 1,
    isInsideBounds: true,
  });
  // Simulate a resize render mid-stroke
  engine.render({
    context: null,
    logicalWidth: 1000,
    logicalHeight: 1000,
    cssWidth: 320,
    cssHeight: 320,
    backingWidth: 960,
    backingHeight: 960,
    dpr: 3,
  });
  for (let i = 1; i < pts.length - 1; i += 1) {
    engine.dispatchPointerMove({
      logicalX: pts[i].x,
      logicalY: pts[i].y,
      cssX: pts[i].x * 0.32,
      cssY: pts[i].y * 0.32,
      inputType: 'mouse',
      pointerId: 1,
      isInsideBounds: true,
    });
  }
  engine.dispatchPointerUp({
    logicalX: pts[pts.length - 1].x,
    logicalY: pts[pts.length - 1].y,
    cssX: pts[pts.length - 1].x * 0.32,
    cssY: pts[pts.length - 1].y * 0.32,
    inputType: 'mouse',
    pointerId: 1,
    isInsideBounds: true,
  });
  const snap = engine.getSnapshot();
  assert.equal(snap.session.state, 'COMPLETED');
  assert.ok(Math.abs(snap.session.result.meta.radius - 260) < 1e-9);
  engine.dispose();
});

test('PC-EDGE-28: non-empty closure gap alone produces nonzero error with D=0', () => {
  // Construct 360-ish points all on R=250 except ending slightly short (sweep 350°)
  const openCircle = genCircle(250, 90, { sweepDeg: 350, closeExactly: false });
  const res = evaluatePerfectCircleStroke(openCircle);
  assert.equal(res.valid, true);
  assert.equal(res.evaluation.isExactPerfect, false);
  assert.ok(res.evaluation.closureGap > 30);
  assert.ok(res.evaluation.rawError >= 0.2 * res.evaluation.closureGap);
  assert.ok(res.evaluation.scoreResult.score < 98);
});
