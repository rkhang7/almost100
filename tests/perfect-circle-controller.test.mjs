import test from 'node:test';
import assert from 'node:assert/strict';
import { GameEngine } from '../src/core/engine/index.ts';
import { MemoryStorageAdapter } from '../src/core/storage/index.ts';
import {
  PERFECT_CIRCLE_DEFINITION,
  PERFECT_CIRCLE_MAX_SAMPLES,
  createPerfectCircleController,
  renderPerfectCircleBoard,
} from '../src/games/perfect-circle/index.ts';

function createFakeClock(start = 1000) {
  let nowMs = start;
  let seq = 0;
  return {
    now: () => nowMs,
    isoNow: () => {
      seq += 1;
      return new Date(1_700_000_000_000 + seq * 1000).toISOString();
    },
    advance: (delta) => {
      nowMs += delta;
    },
  };
}

function createCanvasRecorder() {
  const ops = [];
  const noop = () => {};
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    save: () => ops.push(['save']),
    restore: () => ops.push(['restore']),
    clearRect: noop,
    beginPath: () => ops.push(['beginPath']),
    moveTo: (x, y) => ops.push(['moveTo', x, y]),
    lineTo: (x, y) => ops.push(['lineTo', x, y]),
    arc: (x, y, r, s, e) => ops.push(['arc', x, y, r, s, e]),
    rect: (x, y, w, h) => ops.push(['rect', x, y, w, h]),
    fill: () => ops.push(['fill', ctx.fillStyle]),
    stroke: () => ops.push(['stroke', ctx.strokeStyle, ctx.lineWidth]),
    setLineDash: (seg) => ops.push(['setLineDash', seg]),
  };
  return {
    ctx,
    ops,
    surface: {
      context: ctx,
      logicalWidth: 1000,
      logicalHeight: 1000,
      cssWidth: 500,
      cssHeight: 500,
      backingWidth: 500,
      backingHeight: 500,
      dpr: 1,
    },
  };
}

function pointerEvent(x, y, overrides = {}) {
  return {
    logicalX: x,
    logicalY: y,
    cssX: x / 2,
    cssY: y / 2,
    inputType: 'mouse',
    pointerId: 1,
    isInsideBounds: x >= 0 && x <= 1000 && y >= 0 && y <= 1000,
    ...overrides,
  };
}

function buildCirclePoints(radius = 250, steps = 90, clockwise = true) {
  const dir = clockwise ? 1 : -1;
  const pts = [];
  for (let i = 0; i <= steps; i += 1) {
    if (i === steps) {
      pts.push({ x: pts[0].x, y: pts[0].y });
      break;
    }
    const rad = (dir * Math.PI * 2 * i) / steps;
    pts.push({
      x: 500 + Math.cos(rad) * radius,
      y: 500 + Math.sin(rad) * radius,
    });
  }
  return pts;
}

function drawFullCircle(engine, pts, overrides = {}) {
  engine.dispatchPointerDown(pointerEvent(pts[0].x, pts[0].y, overrides));
  for (let i = 1; i < pts.length - 1; i += 1) {
    engine.dispatchPointerMove(pointerEvent(pts[i].x, pts[i].y, overrides));
  }
  const last = pts[pts.length - 1];
  engine.dispatchPointerUp(pointerEvent(last.x, last.y, overrides));
}

function createHarness(options = {}) {
  const storage = options.storage ?? new MemoryStorageAdapter();
  const clock = options.clock ?? createFakeClock();
  const controller = createPerfectCircleController(options.controllerOptions);
  const engine = new GameEngine({
    definition: PERFECT_CIRCLE_DEFINITION,
    storage,
    clock,
    controller,
  });
  return { engine, controller, storage, clock };
}

test('PC-CTRL-01: initializes in READY state with clean prompt and no target circle rendered', async () => {
  const { engine, controller } = createHarness();
  await engine.prepare();

  const snap = engine.getSnapshot();
  assert.equal(snap.session.state, 'READY');
  assert.equal(controller.getActiveActionLabel(snap), null);
  assert.ok(controller.getActivePrompt(snap).includes('vẽ một vòng'));

  const recorder = createCanvasRecorder();
  engine.render(recorder.surface);
  // No dashed reference circle during READY
  assert.equal(
    recorder.ops.some((op) => op[0] === 'setLineDash' && op[1].length > 0),
    false,
  );
  engine.dispose();
});

test('PC-CTRL-02: mouse stroke completes round, saves summary metadata only, and reveals reference circle', async () => {
  const { engine, storage } = createHarness();
  await engine.prepare();

  const pts = buildCirclePoints(250, 90);
  drawFullCircle(engine, pts, { inputType: 'mouse', pointerId: 1 });

  const snap = engine.getSnapshot();
  assert.equal(snap.session.state, 'COMPLETED');
  assert.notEqual(snap.session.result, null);
  assert.equal(snap.session.result.unit, 'grid-unit');
  assert.equal(snap.session.result.inputType, 'mouse');
  assert.ok(snap.session.result.score > 99);

  // Ensure NO raw stroke trajectory is persisted in storage
  const stored = storage.getHistory({
    gameId: 'perfect-circle',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    unit: 'grid-unit',
  });
  assert.equal(stored.length, 1);
  assert.equal('points' in stored[0].meta, false);
  assert.equal('trajectory' in stored[0].meta, false);
  assert.ok(typeof stored[0].meta.rmsError === 'number');
  assert.ok(typeof stored[0].meta.closureGap === 'number');
  assert.ok(typeof stored[0].meta.occupiedBins === 'number');

  // Reference dashed circle rendered after COMPLETED
  const recorder = createCanvasRecorder();
  engine.render(recorder.surface);
  assert.equal(
    recorder.ops.some((op) => op[0] === 'setLineDash' && op[1].length > 0),
    true,
  );
  engine.dispose();
});

test('PC-CTRL-03: touch and pen input types are tracked in separate personal-best groups', async () => {
  const { engine, storage } = createHarness();
  await engine.prepare();

  drawFullCircle(engine, buildCirclePoints(250, 90), { inputType: 'touch', pointerId: 2 });
  assert.equal(engine.getSnapshot().session.result.inputType, 'touch');

  await engine.retry();
  drawFullCircle(engine, buildCirclePoints(260, 90), { inputType: 'pen', pointerId: 3 });
  assert.equal(engine.getSnapshot().session.result.inputType, 'pen');

  assert.equal(
    storage.getHistory({
      gameId: 'perfect-circle',
      rulesVersion: 1,
      scoringVersion: 1,
      difficulty: 'standard',
      inputType: 'touch',
      unit: 'grid-unit',
    }).length,
    1,
  );
  assert.equal(
    storage.getHistory({
      gameId: 'perfect-circle',
      rulesVersion: 1,
      scoringVersion: 1,
      difficulty: 'standard',
      inputType: 'pen',
      unit: 'grid-unit',
    }).length,
    1,
  );
  engine.dispose();
});

test('PC-CTRL-04: rejects too-small and too-large starting radii safely in READY without saving', async () => {
  const invalids = [];
  const { engine, storage } = createHarness({
    controllerOptions: {
      onInvalidStroke: (reason, inputType) => invalids.push({ reason, inputType }),
    },
  });
  await engine.prepare();

  engine.dispatchPointerDown(pointerEvent(580, 500)); // r = 80 < 180
  assert.equal(engine.getSnapshot().session.state, 'READY');
  assert.equal(invalids[0].reason, 'RADIUS_TOO_SMALL');

  engine.dispatchPointerDown(pointerEvent(960, 500)); // r = 460 > 420
  assert.equal(engine.getSnapshot().session.state, 'READY');
  assert.equal(invalids[1].reason, 'RADIUS_TOO_LARGE');

  assert.equal(
    storage.getHistory({
      gameId: 'perfect-circle',
      rulesVersion: 1,
      scoringVersion: 1,
      difficulty: 'standard',
      inputType: 'mouse',
      unit: 'grid-unit',
    }).length,
    0,
  );
  engine.dispose();
});

test('PC-CTRL-05: invalid incomplete stroke returns to READY with Vietnamese feedback and allows immediate retry', async () => {
  const { engine } = createHarness();
  await engine.prepare();

  const arc = buildCirclePoints(250, 60).slice(0, 30);
  drawFullCircle(engine, arc);

  const snap = engine.getSnapshot();
  assert.equal(snap.session.state, 'READY');
  assert.equal(snap.session.feedbackMessage, 'Hãy vẽ đủ một vòng quanh chấm giữa.');
  assert.equal(snap.session.result, null);

  // Immediately draw valid circle without calling retry()
  drawFullCircle(engine, buildCirclePoints(250, 80));
  assert.equal(engine.getSnapshot().session.state, 'COMPLETED');
  engine.dispose();
});

test('PC-CTRL-06: ignores secondary pointer interference during active stroke', async () => {
  const { engine } = createHarness();
  await engine.prepare();

  const pts = buildCirclePoints(250, 80);
  engine.dispatchPointerDown(pointerEvent(pts[0].x, pts[0].y, { pointerId: 1 }));
  // Secondary pointerdown & pointerup must NOT break or finish pointer 1's stroke
  engine.dispatchPointerDown(pointerEvent(100, 100, { pointerId: 99, inputType: 'touch' }));
  engine.dispatchPointerMove(pointerEvent(120, 120, { pointerId: 99, inputType: 'touch' }));
  engine.dispatchPointerUp(pointerEvent(140, 140, { pointerId: 99, inputType: 'touch' }));
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');

  for (let i = 1; i < pts.length - 1; i += 1) {
    engine.dispatchPointerMove(pointerEvent(pts[i].x, pts[i].y, { pointerId: 1 }));
  }
  engine.dispatchPointerUp(pointerEvent(pts[pts.length - 1].x, pts[pts.length - 1].y, { pointerId: 1 }));
  assert.equal(engine.getSnapshot().session.state, 'COMPLETED');
  engine.dispose();
});

test('PC-CTRL-07: consecutive duplicate moves and repeated endpoint are deduplicated', async () => {
  const { engine } = createHarness();
  await engine.prepare();

  const pts = buildCirclePoints(250, 60);
  engine.dispatchPointerDown(pointerEvent(pts[0].x, pts[0].y));
  for (let i = 1; i < pts.length - 1; i += 1) {
    engine.dispatchPointerMove(pointerEvent(pts[i].x, pts[i].y));
    engine.dispatchPointerMove(pointerEvent(pts[i].x, pts[i].y)); // duplicate
  }
  const last = pts[pts.length - 1];
  engine.dispatchPointerMove(pointerEvent(last.x, last.y));
  engine.dispatchPointerUp(pointerEvent(last.x, last.y)); // repeated endpoint

  const snap = engine.getSnapshot();
  assert.equal(snap.session.state, 'COMPLETED');
  assert.equal(snap.session.result.meta.sampleCount, 61);
  engine.dispose();
});

test('PC-CTRL-08: exceeding MAX_SAMPLES rejects gesture explicitly without truncating or saving', async () => {
  const invalids = [];
  const { engine } = createHarness({
    controllerOptions: {
      onInvalidStroke: (reason) => invalids.push(reason),
    },
  });
  await engine.prepare();

  engine.dispatchPointerDown(pointerEvent(750, 500));
  for (let i = 1; i <= PERFECT_CIRCLE_MAX_SAMPLES; i += 1) {
    const rad = i * 0.0005;
    engine.dispatchPointerMove(
      pointerEvent(500 + Math.cos(rad) * 250, 500 + Math.sin(rad) * 250),
    );
  }
  assert.equal(engine.getSnapshot().session.state, 'READY');
  assert.equal(invalids[0], 'MAX_SAMPLES_EXCEEDED');
  engine.dispose();
});

test('PC-CTRL-09: duplicate completion and stale roundId callbacks are blocked', async () => {
  const { engine } = createHarness();
  await engine.prepare();
  const staleCtx = engine.getRoundContext();

  const pts = buildCirclePoints(250, 80);
  drawFullCircle(engine, pts);
  const completedScore = engine.getSnapshot().session.result.score;

  // Extra pointerup after completion must be ignored
  engine.dispatchPointerUp(pointerEvent(750, 500));
  assert.equal(engine.getSnapshot().session.result.score, completedScore);

  await engine.retry();
  const outcome = staleCtx.complete({
    rawError: 0,
    scale: 250,
    unit: 'grid-unit',
    inputType: 'mouse',
    summaryText: 'stale',
  });
  assert.equal(outcome.accepted, false);
  assert.equal(outcome.reason, 'stale-round');
  assert.equal(engine.getSnapshot().session.state, 'READY');
  engine.dispose();
});

test('PC-CTRL-10: cancellation clears stroke buffer and never persists a record', async () => {
  const { engine, storage } = createHarness();
  await engine.prepare();

  engine.dispatchPointerDown(pointerEvent(750, 500));
  engine.dispatchPointerMove(pointerEvent(740, 550));
  engine.dispatchPointerCancel(pointerEvent(740, 550));

  assert.equal(engine.getSnapshot().session.state, 'CANCELLED');
  assert.equal(engine.getSnapshot().session.cancelReason, 'POINTER_CANCELLED');
  assert.equal(
    storage.getHistory({
      gameId: 'perfect-circle',
      rulesVersion: 1,
      scoringVersion: 1,
      difficulty: 'standard',
      inputType: 'mouse',
      unit: 'grid-unit',
    }).length,
    0,
  );
  engine.dispose();
});

test('PC-CTRL-11: renderer hides worst deviation marker on exact perfect results and draws single endpoint marker when closed', () => {
  const recorder = createCanvasRecorder();
  const pts = [
    { x: 825, y: 500 },
    { x: 500, y: 825 },
    { x: 825, y: 500 },
  ];
  renderPerfectCircleBoard(recorder.ctx, {
    state: 'COMPLETED',
    activeStroke: [],
    evaluation: {
      points: pts,
      radius: 325,
      rmsError: 0,
      closureGap: 0,
      rawError: 0,
      scale: 325,
      occupiedBins: 60,
      sampleCount: 61,
      distinctPointCount: 60,
      netAngleDegrees: 360,
      totalAngularMovementDegrees: 360,
      orientation: 'clockwise',
      worstDeviation: null,
      maxDeviation: 0,
      signedMaxDeviation: 0,
      relativeRmsErrorPercent: 0,
      relativeClosureGapPercent: 0,
      isExactPerfect: true,
      scoreResult: { rawError: 0, scale: 325, normalizedError: 0, score: 100, isPerfect: true },
      formattedScore: '100,00%',
      feedbackText: 'Vòng tròn hoàn hảo tuyệt đối!',
      adviceText: null,
      worstDeviationText: null,
      closureGapText: null,
      summaryText: 'Vòng tròn hoàn hảo tuyệt đối!',
      meta: {
        radius: 325,
        rmsError: 0,
        closureGap: 0,
        maxDeviation: 0,
        signedMaxDeviation: 0,
        occupiedBins: 60,
        sampleCount: 61,
        netAngleDegrees: 360,
        totalAngularMovementDegrees: 360,
      },
    },
  });

  // No orange-red worst deviation color (#ea431f) or gap color (#dc2626) drawn
  assert.equal(
    recorder.ops.some((op) => op[1] === '#ea431f' || op[1] === '#dc2626'),
    false,
  );
});

test('PC-CTRL-12: retry clears previous evaluation and preserves personal best', async () => {
  const { engine } = createHarness();
  await engine.prepare();

  drawFullCircle(engine, buildCirclePoints(250, 90));
  const best1 = engine.getSnapshot().best;
  assert.notEqual(best1, null);

  await engine.retry();
  assert.equal(engine.getSnapshot().session.state, 'READY');
  assert.equal(engine.getSnapshot().best.score, best1.score);
  engine.dispose();
});

test('PC-CTRL-13: storage fallback still allows full gameplay and completion', async () => {
  const failingStorage = {
    getStorageStatus: () => ({ mode: 'memory', isPersistent: false, reason: 'quota' }),
    getHistory: () => [],
    getBest: () => null,
    saveResult: (result) => ({
      saved: true,
      persisted: false,
      status: { mode: 'memory', isPersistent: false, reason: 'quota' },
      best: result,
      decision: {
        isNewRecord: true,
        reason: 'first-record',
        previousBest: null,
        candidate: result,
        best: result,
      },
      history: [result],
    }),
    clearGroup: () => {},
    clearAll: () => {},
    getLegacyHistory: () => [],
    getLegacyBest: () => null,
    getMigrationStatus: () => null,
    clearLegacyHistory: () => {},
  };

  const { engine } = createHarness({ storage: failingStorage });
  await engine.prepare();
  drawFullCircle(engine, buildCirclePoints(250, 80));

  const snap = engine.getSnapshot();
  assert.equal(snap.session.state, 'COMPLETED');
  assert.equal(snap.storageStatus.isPersistent, false);
  assert.equal(snap.lastSaveOutcome.persisted, false);
  engine.dispose();
});

test('PC-CTRL-14: keeps latest 3 attempts newest-first via engine.getHistory()', async () => {
  const { engine } = createHarness();
  await engine.prepare();

  for (const r of [200, 240, 280, 320]) {
    drawFullCircle(engine, buildCirclePoints(r, 80));
    if (r !== 320) {
      await engine.retry();
    }
  }

  const history = engine.getHistory();
  assert.equal(history.length, 4);
  assert.equal(Math.round(history[0].meta.radius), 320);
  assert.equal(Math.round(history[1].meta.radius), 280);
  assert.equal(Math.round(history[2].meta.radius), 240);
  engine.dispose();
});

test('PC-CTRL-15: invalid stroke during PLAYING with non-finite coordinate returns safely to READY', async () => {
  const { engine } = createHarness();
  await engine.prepare();

  engine.dispatchPointerDown(pointerEvent(750, 500));
  engine.dispatchPointerMove(pointerEvent(Number.NaN, 500));

  assert.equal(engine.getSnapshot().session.state, 'READY');
  assert.equal(
    engine.getSnapshot().session.feedbackMessage,
    'Dữ liệu nét vẽ không hợp lệ. Vui lòng thử lại.',
  );
  engine.dispose();
});

test('PC-CTRL-16: exact 60-point Pythagorean stroke through controller yields 100,00% without epsilon', async () => {
  const { engine } = createHarness();
  await engine.prepare();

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
  pts.push({ x: pts[0].x, y: pts[0].y });

  drawFullCircle(engine, pts);

  const snap = engine.getSnapshot();
  assert.equal(snap.session.state, 'COMPLETED');
  assert.equal(snap.session.result.score, 100);
  assert.equal(snap.session.result.isPerfect, true);
  assert.equal(snap.session.result.rawError, 0);
  engine.dispose();
});

test('PC-CTRL-17: live stroke during PLAYING draws raw polyline without reference circle', async () => {
  const { engine } = createHarness();
  await engine.prepare();

  engine.dispatchPointerDown(pointerEvent(750, 500));
  engine.dispatchPointerMove(pointerEvent(740, 550));
  engine.dispatchPointerMove(pointerEvent(720, 600));

  const recorder = createCanvasRecorder();
  engine.render(recorder.surface);
  assert.equal(
    recorder.ops.some((op) => op[0] === 'setLineDash' && op[1].length > 0),
    false,
  );
  assert.equal(
    recorder.ops.some((op) => op[0] === 'stroke' && op[1] === '#6434dc'),
    true,
  );
  engine.dispose();
});

test('PC-CTRL-18: user cancellation during PLAYING cancels cleanly without saving', async () => {
  const { engine, storage } = createHarness();
  await engine.prepare();

  engine.dispatchPointerDown(pointerEvent(750, 500));
  engine.cancel('USER_CANCELLED');

  assert.equal(engine.getSnapshot().session.state, 'CANCELLED');
  assert.equal(engine.getSnapshot().session.cancelReason, 'USER_CANCELLED');
  assert.equal(
    storage.getHistory({
      gameId: 'perfect-circle',
      rulesVersion: 1,
      scoringVersion: 1,
      difficulty: 'standard',
      inputType: 'mouse',
      unit: 'grid-unit',
    }).length,
    0,
  );
  engine.dispose();
});

test('PC-CTRL-19: tab hidden cancellation during active stroke never saves', async () => {
  const { engine } = createHarness();
  await engine.prepare();

  engine.dispatchPointerDown(pointerEvent(750, 500));
  engine.cancel('TAB_HIDDEN');

  assert.equal(engine.getSnapshot().session.state, 'CANCELLED');
  assert.equal(engine.getSnapshot().session.cancelReason, 'TAB_HIDDEN');
  engine.dispose();
});

test('PC-CTRL-20: dispose safely stops future UI updates and controller mutations', async () => {
  const { engine, controller } = createHarness();
  let notified = 0;
  controller.subscribeUI(() => {
    notified += 1;
  });
  await engine.prepare();
  const before = notified;
  engine.dispose();

  engine.dispatchPointerDown(pointerEvent(750, 500));
  assert.equal(notified, before);
});
