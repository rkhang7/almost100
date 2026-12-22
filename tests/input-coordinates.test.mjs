import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyLogicalTransformToContext,
  attachCanvasInputAdapter,
  computeCanvasBackingMetrics,
  isEditableEventTarget,
  mapClientPointToLogical,
  mapLocalPointToLogical,
  mapLogicalPointToCss,
  normalizePointerInputType,
} from '../src/core/input/index.ts';

function createFakeElement(bounds = { left: 10, top: 20, width: 450, height: 450 }) {
  const listeners = new Map();
  const captured = new Set();
  return {
    captured,
    getBoundingClientRect() {
      return bounds;
    },
    setPointerCapture(id) {
      captured.add(id);
    },
    hasPointerCapture(id) {
      return captured.has(id);
    },
    releasePointerCapture(id) {
      captured.delete(id);
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    dispatch(type, event) {
      for (const fn of Array.from(listeners.get(type) ?? [])) {
        fn(event);
      }
    },
    listenerCount(type) {
      return listeners.get(type)?.size ?? 0;
    },
  };
}

test('COORD-01: desktop 600x600 CSS maps to 900x900 logical center and corners', () => {
  const bounds = { left: 100, top: 50, width: 600, height: 600 };
  const logical = { width: 900, height: 900 };

  const center = mapClientPointToLogical(400, 350, bounds, logical);
  assert.equal(center.ok, true);
  assert.equal(center.logicalX, 450);
  assert.equal(center.logicalY, 450);
  assert.equal(center.isInsideBounds, true);

  const bottomRight = mapClientPointToLogical(700, 650, bounds, logical);
  assert.equal(bottomRight.ok, true);
  assert.equal(bottomRight.logicalX, 900);
  assert.equal(bottomRight.logicalY, 900);
});

test('COORD-02: mobile 362x362 CSS maps to 900x900 logical coordinates', () => {
  const bounds = { left: 14, top: 80, width: 362, height: 362 };
  const logical = { width: 900, height: 900 };

  const mapped = mapClientPointToLogical(14 + 181, 80 + 181, bounds, logical);
  assert.equal(mapped.ok, true);
  assert.equal(mapped.logicalX, 450);
  assert.equal(mapped.logicalY, 450);
});

test('COORD-03: backing store computes exact pixels for DPR 1, 2, and 3', () => {
  const logical = { width: 900, height: 900 };

  const m1 = computeCanvasBackingMetrics(450, 450, 1, logical);
  assert.equal(m1.backingWidth, 450);
  assert.equal(m1.backingHeight, 450);

  const m2 = computeCanvasBackingMetrics(450, 450, 2, logical);
  assert.equal(m2.backingWidth, 900);
  assert.equal(m2.backingHeight, 900);

  const m3 = computeCanvasBackingMetrics(362.5, 362.5, 3, logical);
  assert.equal(m3.backingWidth, 1088);
  assert.equal(m3.backingHeight, 1088);
  assert.equal(m3.cssWidth, 362.5);
});

test('COORD-04: preserves floating-point precision without premature rounding', () => {
  const mapped = mapLocalPointToLogical(
    123.456,
    234.567,
    500,
    500,
    { width: 900, height: 900 },
  );
  assert.equal(mapped.ok, true);
  assert.ok(Math.abs(mapped.logicalX - 123.456 * 1.8) < 1e-12);
  assert.ok(Math.abs(mapped.logicalY - 234.567 * 1.8) < 1e-12);
});

test('COORD-05: non-square presentation in contain mode avoids geometry distortion', () => {
  const bounds = { left: 0, top: 0, width: 600, height: 400 };
  const logical = { width: 900, height: 900 };

  const metrics = computeCanvasBackingMetrics(600, 400, 2, logical, 'contain');
  assert.equal(metrics.scaleX, metrics.scaleY);
  assert.equal(metrics.offsetX, 100);
  assert.equal(metrics.offsetY, 0);

  const mappedCenter = mapClientPointToLogical(300, 200, bounds, logical, 'contain');
  assert.equal(mappedCenter.ok, true);
  assert.equal(mappedCenter.logicalX, 450);
  assert.equal(mappedCenter.logicalY, 450);

  const mappedLeftEdgeOfSquare = mapClientPointToLogical(100, 0, bounds, logical, 'contain');
  assert.equal(mappedLeftEdgeOfSquare.ok, true);
  assert.equal(mappedLeftEdgeOfSquare.logicalX, 0);
  assert.equal(mappedLeftEdgeOfSquare.logicalY, 0);
});

test('COORD-06: resize updates mapping consistently and round-trips with mapLogicalPointToCss', () => {
  const logical = { width: 900, height: 900 };
  const boundsBefore = { left: 20, top: 40, width: 600, height: 600 };
  const boundsAfter = { left: 10, top: 60, width: 300, height: 300 };

  const cssAfter = mapLogicalPointToCss(225, 675, boundsAfter, logical);
  assert.deepEqual(cssAfter, { x: 10 + 75, y: 60 + 225 });

  const backToLogical = mapClientPointToLogical(
    cssAfter.x,
    cssAfter.y,
    boundsAfter,
    logical,
  );
  assert.equal(backToLogical.ok, true);
  assert.equal(backToLogical.logicalX, 225);
  assert.equal(backToLogical.logicalY, 675);

  const before = mapClientPointToLogical(170, 490, boundsBefore, logical);
  assert.equal(before.ok, true);
  assert.equal(before.logicalX, 225);
  assert.equal(before.logicalY, 675);
});

test('COORD-07: zero and non-finite dimensions are handled safely without division by zero', () => {
  const logical = { width: 900, height: 900 };

  const zeroMetrics = computeCanvasBackingMetrics(0, 0, 2, logical);
  assert.equal(zeroMetrics.isZeroSize, true);
  assert.equal(zeroMetrics.backingWidth, 0);

  const zeroMap = mapClientPointToLogical(10, 10, { left: 0, top: 0, width: 0, height: 300 }, logical);
  assert.deepEqual(zeroMap, { ok: false, reason: 'zero-size' });

  const nanMap = mapClientPointToLogical(NaN, 10, { left: 0, top: 0, width: 300, height: 300 }, logical);
  assert.deepEqual(nanMap, { ok: false, reason: 'invalid-input' });

  assert.equal(mapLogicalPointToCss(100, 100, { left: 0, top: 0, width: 0, height: 300 }, logical), null);
});

test('COORD-08: out-of-bounds input preserves unclamped coords and provides clamped coords', () => {
  const bounds = { left: 0, top: 0, width: 450, height: 450 };
  const logical = { width: 900, height: 900 };

  const outside = mapClientPointToLogical(-25, 500, bounds, logical);
  assert.equal(outside.ok, true);
  assert.equal(outside.logicalX, -50);
  assert.equal(outside.logicalY, 1000);
  assert.equal(outside.isInsideBounds, false);
  assert.equal(outside.clampedLogicalX, 0);
  assert.equal(outside.clampedLogicalY, 900);
});

test('COORD-09: applyLogicalTransformToContext sets exact 2D transform matrix', () => {
  const calls = [];
  const fakeCtx = {
    setTransform(...args) {
      calls.push(args);
    },
  };
  const metrics = computeCanvasBackingMetrics(600, 400, 2, { width: 900, height: 900 }, 'contain');
  applyLogicalTransformToContext(fakeCtx, metrics);

  assert.equal(calls.length, 1);
  const [a, b, c, d, e, f] = calls[0];
  assert.ok(Math.abs(a - (800 / 900)) < 1e-12);
  assert.equal(b, 0);
  assert.equal(c, 0);
  assert.ok(Math.abs(d - (800 / 900)) < 1e-12);
  assert.equal(e, 200);
  assert.equal(f, 0);
});

test('INPUT-01: tracks activePointerId, captures pointer, and ignores secondary pointers', () => {
  const el = createFakeElement();
  const keyTarget = createFakeElement();
  const events = [];

  const session = attachCanvasInputAdapter(
    el,
    {
      onPointerDown: (e) => events.push(['down', e.pointerId, e.logicalX]),
      onPointerMove: (e) => events.push(['move', e.pointerId, e.logicalX]),
      onPointerUp: (e) => events.push(['up', e.pointerId, e.logicalX]),
    },
    { logicalSize: { width: 900, height: 900 }, keyboardTarget: keyTarget },
  );

  el.dispatch('pointerdown', { isPrimary: true, pointerId: 10, pointerType: 'touch', clientX: 235, clientY: 245 });
  assert.equal(el.captured.has(10), true);

  // Secondary pointer must be ignored
  el.dispatch('pointerdown', { isPrimary: false, pointerId: 11, pointerType: 'touch', clientX: 100, clientY: 100 });
  el.dispatch('pointermove', { isPrimary: true, pointerId: 11, pointerType: 'touch', clientX: 110, clientY: 110 });
  el.dispatch('pointerup', { isPrimary: true, pointerId: 11, pointerType: 'touch', clientX: 110, clientY: 110 });

  // Active pointer completes and releases capture
  el.dispatch('pointermove', { isPrimary: true, pointerId: 10, pointerType: 'touch', clientX: 245, clientY: 245 });
  el.dispatch('pointerup', { isPrimary: true, pointerId: 10, pointerType: 'touch', clientX: 245, clientY: 245 });
  // Post-up lostpointercapture must be ignored
  el.dispatch('lostpointercapture', { pointerId: 10 });

  assert.equal(el.captured.has(10), false);
  assert.deepEqual(events, [
    ['down', 10, 450],
    ['move', 10, 470],
    ['up', 10, 470],
  ]);

  session.detach();
});

test('INPUT-02: pointercancel and unexpected lostpointercapture trigger cancel cleanly', () => {
  const el = createFakeElement();
  const cancels = [];

  const session = attachCanvasInputAdapter(
    el,
    {
      onPointerCancel: (c) => cancels.push(c),
    },
    { logicalSize: { width: 900, height: 900 }, keyboardTarget: null },
  );

  el.dispatch('pointerdown', { isPrimary: true, pointerId: 5, pointerType: 'pen', clientX: 235, clientY: 245 });
  el.dispatch('pointercancel', { isPrimary: true, pointerId: 5, pointerType: 'pen' });

  el.dispatch('pointerdown', { isPrimary: true, pointerId: 6, pointerType: 'mouse', button: 0, clientX: 235, clientY: 245 });
  el.dispatch('lostpointercapture', { pointerId: 6 });

  assert.deepEqual(cancels, [
    { pointerId: 5, inputType: 'pen', reason: 'pointercancel' },
    { pointerId: 6, inputType: 'mouse', reason: 'lostpointercapture' },
  ]);
  session.detach();
});

test('INPUT-03: ignores repeat keydown, ignores editable controls, and detaches all listeners', () => {
  const el = createFakeElement();
  const keyTarget = createFakeElement();
  const keys = [];

  const session = attachCanvasInputAdapter(
    el,
    {
      onKeyDown: (k) => keys.push(k.key),
    },
    {
      logicalSize: { width: 900, height: 900 },
      keyboardTarget: keyTarget,
      ignoreRepeatKeys: true,
    },
  );

  keyTarget.dispatch('keydown', { key: ' ', code: 'Space', repeat: false, target: { tagName: 'BODY' } });
  keyTarget.dispatch('keydown', { key: ' ', code: 'Space', repeat: true, target: { tagName: 'BODY' } });
  keyTarget.dispatch('keydown', { key: 'Enter', code: 'Enter', repeat: false, target: { tagName: 'INPUT' } });
  keyTarget.dispatch('keydown', { key: 'Enter', code: 'Enter', repeat: false, target: { tagName: 'DIV', isContentEditable: true } });

  assert.deepEqual(keys, [' ']);
  assert.equal(isEditableEventTarget({ tagName: 'TEXTAREA' }), true);
  assert.equal(normalizePointerInputType('stylus'), 'unknown');

  session.detach();
  assert.equal(el.listenerCount('pointerdown'), 0);
  assert.equal(el.listenerCount('pointermove'), 0);
  assert.equal(el.listenerCount('pointerup'), 0);
  assert.equal(el.listenerCount('pointercancel'), 0);
  assert.equal(el.listenerCount('lostpointercapture'), 0);
  assert.equal(keyTarget.listenerCount('keydown'), 0);
});

test('COORD-10: stretch aspectMode maps non-square container directly without letterboxing', () => {
  const bounds = { left: 0, top: 0, width: 600, height: 300 };
  const logical = { width: 900, height: 900 };

  const metrics = computeCanvasBackingMetrics(600, 300, 1, logical, 'stretch');
  assert.equal(metrics.offsetX, 0);
  assert.equal(metrics.offsetY, 0);
  assert.equal(metrics.scaleX, 600 / 900);
  assert.equal(metrics.scaleY, 300 / 900);

  const mapped = mapClientPointToLogical(300, 150, bounds, logical, 'stretch');
  assert.equal(mapped.ok, true);
  assert.equal(mapped.logicalX, 450);
  assert.equal(mapped.logicalY, 450);
});

test('INPUT-04: ignores non-primary mouse buttons and events after detach', () => {
  const el = createFakeElement();
  const hits = [];

  const session = attachCanvasInputAdapter(
    el,
    {
      onPointerDown: (e) => hits.push(e.pointerId),
    },
    { logicalSize: { width: 900, height: 900 }, keyboardTarget: null },
  );

  // Right-click (button = 2) ignored
  el.dispatch('pointerdown', {
    isPrimary: true, pointerId: 1, pointerType: 'mouse', button: 2, clientX: 100, clientY: 100,
  });
  assert.deepEqual(hits, []);

  // Left-click (button = 0) accepted
  el.dispatch('pointerdown', {
    isPrimary: true, pointerId: 2, pointerType: 'mouse', button: 0, clientX: 100, clientY: 100,
  });
  assert.deepEqual(hits, [2]);

  session.detach();
  el.dispatch('pointerdown', {
    isPrimary: true, pointerId: 3, pointerType: 'mouse', button: 0, clientX: 100, clientY: 100,
  });
  assert.deepEqual(hits, [2]);
});
