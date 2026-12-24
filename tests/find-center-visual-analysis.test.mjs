import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FIND_CENTER_INITIAL_KEYBOARD_AIM,
  buildFindCenterVisualModel,
  chooseCenterMagnifierGridStep,
  computeArrowheadTriangle,
  computeCenterMagnifierViewport,
  createFindCenterController,
  evaluateFindCenterSelection,
  formatCenterZoomLabel,
  mapLogicalToCenterMagnifierCss,
  renderFindCenterBoard,
} from '../src/games/find-center/index.ts';

function makeMockCtx() {
  const calls = [];
  return {
    calls,
    strokeStyle: '',
    fillStyle: '',
    lineWidth: 1,
    lineCap: 'round',
    lineJoin: 'round',
    clearRect: (...a) => calls.push(['clearRect', ...a]),
    fillRect: (...a) => calls.push(['fillRect', ...a]),
    beginPath: () => calls.push(['beginPath']),
    moveTo: (...a) => calls.push(['moveTo', ...a]),
    lineTo: (...a) => calls.push(['lineTo', ...a]),
    closePath: () => calls.push(['closePath']),
    arc: (...a) => calls.push(['arc', ...a]),
    stroke: () => calls.push(['stroke']),
    fill: () => calls.push(['fill']),
    save: () => calls.push(['save']),
    restore: () => calls.push(['restore']),
    translate: (...a) => calls.push(['translate', ...a]),
    scale: (...a) => calls.push(['scale', ...a]),
    setLineDash: (s) => calls.push(['setLineDash', s]),
  };
}

function makeMockRoundCtx(state = 'PLAYING') {
  let currentState = state;
  let requestedRender = 0;
  let lastComplete = null;
  let cancelled = null;
  let inputType = 'keyboard';
  return {
    roundId: 1,
    get requestedRender() {
      return requestedRender;
    },
    get lastComplete() {
      return lastComplete;
    },
    get cancelled() {
      return cancelled;
    },
    get inputType() {
      return inputType;
    },
    setInputType(t) {
      inputType = t;
    },
    requestRender() {
      requestedRender += 1;
    },
    getSnapshot() {
      return {
        disposed: false,
        session: {
          state: currentState,
          roundId: 1,
          result: lastComplete ? { isPerfect: lastComplete.rawError === 0 } : null,
        },
      };
    },
    complete(payload) {
      lastComplete = payload;
      currentState = 'COMPLETED';
      return { accepted: true };
    },
    cancel(reason) {
      cancelled = reason;
      currentState = 'CANCELLED';
    },
  };
}

const baseChallenge = { seed: 'vis-seed', centerX: 500, centerY: 500, radius: 250 };

test('CENTER-VIS-01: horizontal left correction vector points left', () => {
  const model = buildFindCenterVisualModel({ ...baseChallenge, selectedX: 510, selectedY: 500 });
  assert.equal(model.correctionX, -10);
  assert.equal(model.correctionY, 0);
  assert.equal(model.hasHorizontalCorrection, true);
  assert.equal(model.hasVerticalCorrection, false);
  assert.match(model.correctionSummaryVi, /sang trái 10 đơn vị/);
});

test('CENTER-VIS-02: horizontal right correction vector points right', () => {
  const model = buildFindCenterVisualModel({ ...baseChallenge, selectedX: 485, selectedY: 500 });
  assert.equal(model.correctionX, 15);
  assert.equal(model.correctionY, 0);
  assert.match(model.correctionSummaryVi, /sang phải 15 đơn vị/);
});

test('CENTER-VIS-03: vertical up correction vector has negative correctionY', () => {
  const model = buildFindCenterVisualModel({ ...baseChallenge, selectedX: 500, selectedY: 520 });
  assert.equal(model.correctionX, 0);
  assert.equal(model.correctionY, -20);
  assert.match(model.correctionSummaryVi, /lên trên 20 đơn vị/);
});

test('CENTER-VIS-04: vertical down correction vector has positive correctionY', () => {
  const model = buildFindCenterVisualModel({ ...baseChallenge, selectedX: 500, selectedY: 475 });
  assert.equal(model.correctionX, 0);
  assert.equal(model.correctionY, 25);
  assert.match(model.correctionSummaryVi, /xuống dưới 25 đơn vị/);
});

test('CENTER-VIS-05: all four diagonal directions map accurately', () => {
  const cases = [
    { sx: 510, sy: 510, cx: -10, cy: -10, rx: /sang trái/, ry: /lên trên/ },
    { sx: 490, sy: 510, cx: 10, cy: -10, rx: /sang phải/, ry: /lên trên/ },
    { sx: 510, sy: 490, cx: -10, cy: 10, rx: /sang trái/, ry: /xuống dưới/ },
    { sx: 490, sy: 490, cx: 10, cy: 10, rx: /sang phải/, ry: /xuống dưới/ },
  ];
  for (const c of cases) {
    const m = buildFindCenterVisualModel({ ...baseChallenge, selectedX: c.sx, selectedY: c.sy });
    assert.equal(m.correctionX, c.cx);
    assert.equal(m.correctionY, c.cy);
    assert.match(m.correctionSummaryVi, c.rx);
    assert.match(m.correctionSummaryVi, c.ry);
  }
});

test('CENTER-VIS-06: exact center has zero distance, null angle, and no correction text', () => {
  const m = buildFindCenterVisualModel({ ...baseChallenge, selectedX: 500, selectedY: 500 });
  assert.equal(m.isExactCenter, true);
  assert.equal(m.distance, 0);
  assert.equal(m.arrowAngleRad, null);
  assert.equal(m.hasHorizontalCorrection, false);
  assert.equal(m.hasVerticalCorrection, false);
  assert.match(m.correctionSummaryVi, /đúng tâm tuyệt đối/);
});

test('CENTER-VIS-07: one-unit deviation preserves exact distance 1', () => {
  const m = buildFindCenterVisualModel({ ...baseChallenge, selectedX: 501, selectedY: 500 });
  assert.equal(m.distance, 1);
  assert.equal(m.isExactCenter, false);
});

test('CENTER-VIS-08 & CENTER-VIS-09: zero horizontal and zero vertical omissions', () => {
  const vert = buildFindCenterVisualModel({ ...baseChallenge, selectedX: 500, selectedY: 503 });
  assert.equal(vert.hasHorizontalCorrection, false);
  assert.doesNotMatch(vert.correctionSummaryVi, /trái|phải/);

  const horiz = buildFindCenterVisualModel({ ...baseChallenge, selectedX: 504, selectedY: 500 });
  assert.equal(horiz.hasVerticalCorrection, false);
  assert.doesNotMatch(horiz.correctionSummaryVi, /lên|xuống/);
});

test('CENTER-VIS-10 & CENTER-VIS-11: Euclidean magnitude and midpoint calculation', () => {
  const m = buildFindCenterVisualModel({ ...baseChallenge, selectedX: 503, selectedY: 504 });
  assert.equal(m.distance, 5);
  assert.equal(m.midpoint.x, 501.5);
  assert.equal(m.midpoint.y, 502);
});

test('CENTER-VIS-12 & CENTER-VIS-13 & CENTER-VIS-14: auto framing fits both points for large and small deviations', () => {
  for (const selected of [
    { x: 950, y: 950 }, // large deviation outside circle
    { x: 501, y: 500 }, // 1-unit deviation
    { x: 500, y: 500 + 200 }, // axis-aligned large
  ]) {
    const m = buildFindCenterVisualModel({ ...baseChallenge, selectedX: selected.x, selectedY: selected.y });
    const vp = computeCenterMagnifierViewport({ model: m, cssWidth: 160, cssHeight: 160, mode: 'auto', dpr: 2 });
    assert.ok(vp !== null);
    assert.equal(vp.bothPointsInSafeViewport, true);
    assert.equal(vp.visibilityStatus, 'visible');
  }
});

test('CENTER-VIS-15: manual zoom classifies offscreen points accurately', () => {
  const m = buildFindCenterVisualModel({ ...baseChallenge, selectedX: 700, selectedY: 500 });
  const vp = computeCenterMagnifierViewport({ model: m, cssWidth: 160, cssHeight: 160, mode: 32, dpr: 1 });
  assert.equal(vp.bothPointsInSafeViewport, false);
  assert.equal(vp.visibilityStatus, 'both-offscreen');

  const mapped = mapLogicalToCenterMagnifierCss(m.center, vp);
  assert.ok(mapped.x < 0);
});

test('CENTER-VIS-16: exact-center magnifier uses stable framing with no division by zero', () => {
  const m = buildFindCenterVisualModel({ ...baseChallenge, selectedX: 500, selectedY: 500 });
  const vp = computeCenterMagnifierViewport({ model: m, cssWidth: 160, cssHeight: 160, mode: 'auto', dpr: 2 });
  assert.equal(vp.visibilityStatus, 'exact-center');
  assert.ok(Number.isFinite(vp.effectiveZoom));
  assert.ok(Number.isFinite(vp.pixelsPerLogicalUnit));
  assert.equal(formatCenterZoomLabel('auto', vp.effectiveZoom), 'Tự động · 8×');
});

test('CENTER-VIS-17 & CENTER-VIS-18 & CENTER-VIS-19: DPR 1, 2, 3 backing dimensions', () => {
  const m = buildFindCenterVisualModel({ ...baseChallenge, selectedX: 505, selectedY: 505 });
  for (const dpr of [1, 2, 3]) {
    const vp = computeCenterMagnifierViewport({ model: m, cssWidth: 160, cssHeight: 160, mode: 'auto', dpr });
    assert.equal(vp.backingWidth, 160 * dpr);
    assert.equal(vp.backingHeight, 160 * dpr);
  }
});

test('CENTER-VIS-20: invalid geometry returns null safely', () => {
  assert.equal(buildFindCenterVisualModel(null), null);
  assert.equal(buildFindCenterVisualModel({ centerX: NaN, centerY: 500, selectedX: 500, selectedY: 500, radius: 250 }), null);
  assert.equal(buildFindCenterVisualModel({ centerX: 500, centerY: 500, selectedX: 1200, selectedY: 500, radius: 250 }), null);
  assert.equal(buildFindCenterVisualModel({ centerX: 500, centerY: 500, selectedX: 500, selectedY: 500, radius: 50 }), null);
});

test('CENTER-VIS-21..25: keyboard Arrow step 1, Shift+Arrow step 10, clamping, modifiers, integers', () => {
  const ctrl = createFindCenterController({ seedProvider: () => 'kb-test' });
  const ctx = makeMockRoundCtx('PLAYING');
  ctrl.prepare(ctx);

  const keyEv = (key, extra = {}) => ({
    key,
    code: key,
    repeat: false,
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    ...extra,
  });

  ctrl.onKeyDown(keyEv('ArrowRight'), ctx);
  assert.deepEqual(ctrl.getUIState(ctx.getSnapshot()).keyboardAim, {
    x: FIND_CENTER_INITIAL_KEYBOARD_AIM.x + 1,
    y: FIND_CENTER_INITIAL_KEYBOARD_AIM.y,
  });

  ctrl.onKeyDown(keyEv('ArrowDown', { shiftKey: true }), ctx);
  assert.deepEqual(ctrl.getUIState(ctx.getSnapshot()).keyboardAim, {
    x: FIND_CENTER_INITIAL_KEYBOARD_AIM.x + 1,
    y: FIND_CENTER_INITIAL_KEYBOARD_AIM.y + 10,
  });

  // Modifier keys ignored
  ctrl.onKeyDown(keyEv('ArrowRight', { ctrlKey: true, shiftKey: true }), ctx);
  ctrl.onKeyDown(keyEv('ArrowRight', { metaKey: true }), ctx);
  ctrl.onKeyDown(keyEv('ArrowRight', { altKey: true }), ctx);
  assert.equal(ctrl.getUIState(ctx.getSnapshot()).keyboardAim.x, FIND_CENTER_INITIAL_KEYBOARD_AIM.x + 1);

  // Clamp at 0
  for (let i = 0; i < 30; i += 1) {
    ctrl.onKeyDown(keyEv('ArrowLeft', { shiftKey: true }), ctx);
    ctrl.onKeyDown(keyEv('ArrowUp', { shiftKey: true }), ctx);
  }
  const clamped = ctrl.getUIState(ctx.getSnapshot()).keyboardAim;
  assert.equal(clamped.x, 0);
  assert.equal(clamped.y, 0);
  assert.equal(Number.isInteger(clamped.x), true);
  assert.equal(Number.isInteger(clamped.y), true);
  ctrl.dispose();
});

test('CENTER-VIS-26: overlay toggle resets to true on retry/prepare and cancel', () => {
  const ctrl = createFindCenterController({ seedProvider: () => 'ov-test' });
  const ctx = makeMockRoundCtx('PLAYING');
  ctrl.prepare(ctx);
  assert.equal(ctrl.getShowOverlays(), true);
  ctrl.toggleOverlays(ctx);
  assert.equal(ctrl.getShowOverlays(), false);
  ctrl.prepare(ctx);
  assert.equal(ctrl.getShowOverlays(), true);
  ctrl.setShowOverlays(false, ctx);
  assert.equal(ctrl.getShowOverlays(), false);
  ctrl.onPointerCancel({ pointerId: 1, inputType: 'touch', reason: 'pointercancel' }, ctx);
  assert.equal(ctrl.getShowOverlays(), true);
  ctrl.dispose();
});

test('CENTER-VIS-27: visual model does not mutate source input', () => {
  const source = Object.freeze({ centerX: 500, centerY: 500, selectedX: 512, selectedY: 492, radius: 250 });
  const model = buildFindCenterVisualModel(source);
  assert.equal(source.selectedX, 512);
  assert.equal(Object.isFrozen(model), true);
});

test('CENTER-VIS-28 & CENTER-VIS-29: arrowhead triangle direction and zero-length safety', () => {
  const right = computeArrowheadTriangle(0, 0, 100, 0, 10, 5);
  assert.ok(right.tip.x > right.left.x);
  assert.equal(right.left.y, 5);
  assert.equal(right.right.y, -5);

  const zero = computeArrowheadTriangle(50, 50, 50, 50, 10, 5);
  assert.equal(zero, null);
});

test('CENTER-VIS-30: score unchanged when rendering with overlays hidden vs visible', () => {
  const evalResult = evaluateFindCenterSelection(baseChallenge, 503, 504);
  assert.equal(evalResult.rawError, 5);
  const ctxHidden = makeMockCtx();
  const ctxVisible = makeMockCtx();
  renderFindCenterBoard(ctxHidden, {
    state: 'COMPLETED',
    challenge: baseChallenge,
    aimPoint: null,
    completedSelection: { x: 503, y: 504 },
    isPerfect: false,
    showOverlays: false,
  });
  renderFindCenterBoard(ctxVisible, {
    state: 'COMPLETED',
    challenge: baseChallenge,
    aimPoint: null,
    completedSelection: { x: 503, y: 504 },
    isPerfect: false,
    showOverlays: true,
    showProjectionGuides: true,
  });
  assert.ok(ctxVisible.calls.length > ctxHidden.calls.length);
  assert.equal(chooseCenterMagnifierGridStep(100), 20);
});
