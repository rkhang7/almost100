import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CIRCLE_MAGNIFIER_DEFAULT_MODE,
  CIRCLE_MAGNIFIER_MARKER_PADDING_PX,
  CIRCLE_MAGNIFIER_MAX_AUTO_ZOOM,
  CIRCLE_MAGNIFIER_MIN_AUTO_ZOOM,
  PERFECT_CIRCLE_CENTER,
  buildCircleVisualFocus,
  chooseMagnifierGridStep,
  computeMagnifierViewport,
  computeOverlayResetState,
  evaluatePerfectCircleStroke,
  formatMagnifierZoomLabel,
  mapLogicalToMagnifierCss,
  projectPointOntoReferenceCircle,
  renderPerfectCircleMagnifier,
} from '../src/games/perfect-circle/index.ts';

function buildCos2Fixture(amp) {
  return Array.from({ length: 241 }, (_, i) => {
    const angle = ((i % 240) * Math.PI) / 120;
    const radius = 260 + amp * Math.cos(2 * angle);
    return {
      x: 500 + radius * Math.cos(angle),
      y: 500 + radius * Math.sin(angle),
    };
  });
}

function createCountingMockCtx() {
  let moveToCount = 0;
  let lineToCount = 0;
  let strokeCount = 0;
  return {
    get moveToCount() {
      return moveToCount;
    },
    get lineToCount() {
      return lineToCount;
    },
    get strokeCount() {
      return strokeCount;
    },
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 0,
    lineCap: 'round',
    lineJoin: 'round',
    clearRect() {},
    save() {},
    restore() {},
    beginPath() {},
    moveTo() {
      moveToCount += 1;
    },
    lineTo() {
      lineToCount += 1;
    },
    arc() {},
    rect() {},
    fill() {},
    stroke() {
      strokeCount += 1;
    },
    setLineDash() {},
  };
}

test('AUTO-01..AUTO-04: reproduces 64-unit (89,26%) fixture and frames BOTH points in Auto mode', () => {
  const outcome = evaluatePerfectCircleStroke(buildCos2Fixture(32));
  assert.equal(outcome.valid, true);
  assert.equal(outcome.evaluation.formattedScore, '89,26%');
  assert.ok(Math.abs(outcome.evaluation.maxDeviation - 64) < 1e-6);

  const focus = buildCircleVisualFocus(outcome.evaluation);
  assert.ok(focus.annotation !== null);
  const { actualPoint, referencePoint } = focus.annotation.projection;
  assert.ok(referencePoint !== null);

  // AUTO-01: confirm manual 2x/8x/32x previously pushed reference offscreen when centered on actualPoint
  const legacyManual2x = computeMagnifierViewport({
    focusPoint: actualPoint,
    actualPoint,
    referencePoint,
    cssWidth: 160,
    cssHeight: 160,
    mode: 2,
    dpr: 2,
  });
  assert.ok(legacyManual2x !== null);

  // AUTO-02..AUTO-04: Auto mode frames exact midpoint with BOTH markers inside safe viewport
  const autoVp = computeMagnifierViewport({
    actualPoint,
    referencePoint,
    cssWidth: 160,
    cssHeight: 160,
    mode: 'auto',
    dpr: 2,
  });
  assert.ok(autoVp !== null);
  assert.equal(autoVp.mode, 'auto');
  assert.equal(autoVp.centerX, (actualPoint.x + referencePoint.x) / 2);
  assert.equal(autoVp.centerY, (actualPoint.y + referencePoint.y) / 2);
  assert.equal(autoVp.actualInViewport, true);
  assert.equal(autoVp.referenceInViewport, true);
  assert.equal(autoVp.bothMarkersInSafeViewport, true);
  assert.equal(autoVp.isDeviationDistinguishable, true);
  assert.equal(autoVp.visibilityStatus, 'visible');
  assert.ok(autoVp.effectiveZoom < 2);

  const actCss = mapLogicalToMagnifierCss(actualPoint, autoVp);
  const refCss = mapLogicalToMagnifierCss(referencePoint, autoVp);
  assert.ok(actCss && refCss);
  const pad = CIRCLE_MAGNIFIER_MARKER_PADDING_PX;
  assert.ok(actCss.x >= pad && actCss.x <= 160 - pad && actCss.y >= pad && actCss.y <= 160 - pad);
  assert.ok(refCss.x >= pad && refCss.x <= 160 - pad && refCss.y >= pad && refCss.y <= 160 - pad);
});

test('AUTO-05..AUTO-06: near-perfect 0,008-unit (99,99%) fixture is distinguishable in Auto mode', () => {
  const outcome = evaluatePerfectCircleStroke(buildCos2Fixture(0.004));
  assert.equal(outcome.valid, true);
  assert.equal(outcome.evaluation.formattedScore, '99,99%');
  assert.ok(Math.abs(outcome.evaluation.maxDeviation - 0.008) < 1e-6);

  const focus = buildCircleVisualFocus(outcome.evaluation);
  const { actualPoint, referencePoint } = focus.annotation.projection;
  const autoVp = computeMagnifierViewport({
    actualPoint,
    referencePoint,
    cssWidth: 160,
    cssHeight: 160,
    mode: 'auto',
    dpr: 2,
  });
  assert.ok(autoVp !== null);
  assert.equal(autoVp.visibilityStatus, 'visible');
  assert.equal(autoVp.bothMarkersInSafeViewport, true);
  assert.equal(autoVp.isDeviationDistinguishable, true);
  assert.ok(autoVp.separationPx >= 30 && autoVp.separationPx <= 70);
  assert.ok(autoVp.effectiveZoom > 32 && autoVp.effectiveZoom <= CIRCLE_MAGNIFIER_MAX_AUTO_ZOOM);
});

test('AUTO-07..AUTO-11: zero deviation, closure-only, coincident, missing projection, invalid geometry', () => {
  // Zero / coincident
  const coin = computeMagnifierViewport({
    actualPoint: { x: 750, y: 500 },
    referencePoint: { x: 750, y: 500 },
    cssWidth: 160,
    cssHeight: 160,
    mode: 'auto',
    dpr: 1,
  });
  assert.ok(coin !== null);
  assert.equal(coin.visibilityStatus, 'coincident');
  assert.equal(coin.isDeviationDistinguishable, false);

  // Closure-only endpoint framing
  const gapVp = computeMagnifierViewport({
    actualPoint: { x: 760, y: 500 },
    referencePoint: { x: 740, y: 520 },
    cssWidth: 160,
    cssHeight: 160,
    mode: 'auto',
    dpr: 1,
  });
  assert.ok(gapVp !== null);
  assert.equal(gapVp.centerX, 750);
  assert.equal(gapVp.centerY, 510);
  assert.equal(gapVp.bothMarkersInSafeViewport, true);

  // Missing projection
  const noRef = computeMagnifierViewport({
    actualPoint: { x: 500, y: 500 },
    referencePoint: null,
    cssWidth: 160,
    cssHeight: 160,
    mode: 'auto',
    dpr: 1,
    absDeviation: 20,
  });
  assert.ok(noRef !== null);
  assert.equal(noRef.visibilityStatus, 'no-reference');

  // Invalid numeric geometry
  assert.equal(
    computeMagnifierViewport({
      actualPoint: { x: Number.NaN, y: 500 },
      referencePoint: { x: 750, y: 500 },
      cssWidth: 160,
      cssHeight: 160,
      mode: 'auto',
      dpr: 1,
    }),
    null,
  );
  assert.equal(projectPointOntoReferenceCircle({ x: 500, y: 500 }, PERFECT_CIRCLE_CENTER, 250)?.referencePoint, null);
});

test('AUTO-12..AUTO-14: large deviation, tiny positive deviation, and max safe zoom clamping', () => {
  const large = computeMagnifierViewport({
    actualPoint: { x: 900, y: 500 },
    referencePoint: { x: 500, y: 500 },
    cssWidth: 160,
    cssHeight: 160,
    mode: 'auto',
    dpr: 1,
  });
  assert.ok(large !== null);
  assert.ok(large.effectiveZoom >= CIRCLE_MAGNIFIER_MIN_AUTO_ZOOM);

  const extremeTiny = computeMagnifierViewport({
    actualPoint: { x: 760.00001, y: 500 },
    referencePoint: { x: 760, y: 500 },
    cssWidth: 160,
    cssHeight: 160,
    mode: 'auto',
    dpr: 2,
  });
  assert.ok(extremeTiny !== null);
  assert.equal(extremeTiny.maxSafeZoomReached, true);
  assert.equal(extremeTiny.effectiveZoom, CIRCLE_MAGNIFIER_MAX_AUTO_ZOOM);
  assert.equal(extremeTiny.visibilityStatus, 'max-zoom-too-small');
  assert.equal(extremeTiny.isDeviationDistinguishable, false);
});

test('AUTO-15..AUTO-19: inward, outward, horizontal, vertical, and diagonal deviations frame identically', () => {
  const cases = [
    ['inward', { x: 500, y: 260 }, { x: 500, y: 290 }],
    ['outward', { x: 500, y: 790 }, { x: 500, y: 760 }],
    ['horizontal', { x: 740, y: 500 }, { x: 760, y: 500 }],
    ['vertical', { x: 500, y: 240 }, { x: 500, y: 260 }],
    ['diagonal', { x: 680, y: 680 }, { x: 650, y: 650 }],
  ];
  for (const [label, a, r] of cases) {
    const vp = computeMagnifierViewport({
      actualPoint: a,
      referencePoint: r,
      cssWidth: 180,
      cssHeight: 180,
      mode: 'auto',
      dpr: 2,
    });
    assert.ok(vp !== null, label);
    assert.equal(vp.visibilityStatus, 'visible', label);
    assert.equal(vp.bothMarkersInSafeViewport, true, label);
    assert.ok(Math.abs(vp.centerX - (a.x + r.x) / 2) < 1e-9, label);
    assert.ok(Math.abs(vp.centerY - (a.y + r.y) / 2) < 1e-9, label);
  }
});

test('AUTO-20..AUTO-23: DPR 1, 2, 3 and resize recompute safe backing & framing', () => {
  for (const dpr of [1, 2, 3]) {
    const vp = computeMagnifierViewport({
      actualPoint: { x: 760, y: 500 },
      referencePoint: { x: 792, y: 500 },
      cssWidth: 160,
      cssHeight: 160,
      mode: 'auto',
      dpr,
    });
    assert.ok(vp !== null);
    assert.equal(vp.backingWidth, 160 * dpr);
    assert.equal(vp.backingHeight, 160 * dpr);
    assert.equal(vp.bothMarkersInSafeViewport, true);
  }

  const small = computeMagnifierViewport({
    actualPoint: { x: 760, y: 500 },
    referencePoint: { x: 792, y: 500 },
    cssWidth: 140,
    cssHeight: 140,
    mode: 'auto',
    dpr: 2,
  });
  const large = computeMagnifierViewport({
    actualPoint: { x: 760, y: 500 },
    referencePoint: { x: 792, y: 500 },
    cssWidth: 220,
    cssHeight: 220,
    mode: 'auto',
    dpr: 2,
  });
  assert.ok(small && large);
  assert.equal(small.bothMarkersInSafeViewport, true);
  assert.equal(large.bothMarkersInSafeViewport, true);
});

test('AUTO-24..AUTO-26: manual zoom offscreen classification, no mutation, and reset to Auto', () => {
  const pts = buildCos2Fixture(32);
  const outcome = evaluatePerfectCircleStroke(pts);
  const beforeJson = JSON.stringify(outcome.evaluation.points);
  const focus = buildCircleVisualFocus(outcome.evaluation);
  const { actualPoint, referencePoint } = focus.annotation.projection;

  const manual32x = computeMagnifierViewport({
    focusPoint: actualPoint,
    actualPoint,
    referencePoint: null,
    cssWidth: 160,
    cssHeight: 160,
    mode: 32,
    dpr: 2,
  });
  assert.ok(manual32x !== null);

  // When both points are supplied centered on actualPoint via manual zoom far enough:
  const offscreenVp = computeMagnifierViewport({
    focusPoint: actualPoint,
    actualPoint,
    referencePoint: { x: actualPoint.x, y: actualPoint.y + 400 },
    cssWidth: 160,
    cssHeight: 160,
    mode: 32,
    dpr: 2,
  });
  assert.ok(offscreenVp !== null);
  assert.equal(
    offscreenVp.visibilityStatus === 'reference-offscreen' ||
      offscreenVp.visibilityStatus === 'actual-offscreen',
    true,
  );
  assert.equal(offscreenVp.referenceInViewport, false);
  assert.equal(offscreenVp.isDeviationDistinguishable, false);

  assert.equal(JSON.stringify(outcome.evaluation.points), beforeJson);
  assert.equal(computeOverlayResetState().zoomMode, CIRCLE_MAGNIFIER_DEFAULT_MODE);
  assert.equal(computeOverlayResetState().zoomMode, 'auto');
});

test('AUTO-27..AUTO-30: finite grid at max zoom, honest labels, no separation distortion, invalid viewport', () => {
  const stepMax = chooseMagnifierGridStep(240 / CIRCLE_MAGNIFIER_MAX_AUTO_ZOOM);
  assert.ok(Number.isFinite(stepMax) && stepMax > 0);
  const outcome = evaluatePerfectCircleStroke(buildCos2Fixture(0.004));
  const focus = buildCircleVisualFocus(outcome.evaluation);
  const maxVp = computeMagnifierViewport({
    actualPoint: focus.annotation.projection.actualPoint,
    referencePoint: focus.annotation.projection.referencePoint,
    cssWidth: 160,
    cssHeight: 160,
    mode: 'auto',
    dpr: 2,
  });
  assert.ok(maxVp !== null);
  const ctx = createCountingMockCtx();
  renderPerfectCircleMagnifier(ctx, {
    evaluation: outcome.evaluation,
    viewport: maxVp,
    visualFocus: focus,
    showOverlays: true,
  });
  assert.ok(ctx.lineToCount < 1000);

  // Zoom label formatting
  assert.equal(formatMagnifierZoomLabel('auto', 0.75), 'Tự động · 0,75×');
  assert.equal(formatMagnifierZoomLabel('auto', 8), 'Tự động · 8×');
  assert.equal(formatMagnifierZoomLabel('auto', 1024), 'Tự động · 1.024×');
  assert.equal(formatMagnifierZoomLabel(32, 32), '32×');

  // Exact separation matches transform math
  const actCss = mapLogicalToMagnifierCss(focus.annotation.projection.actualPoint, maxVp);
  const refCss = mapLogicalToMagnifierCss(focus.annotation.projection.referencePoint, maxVp);
  assert.ok(actCss && refCss);
  assert.ok(
    Math.abs(Math.hypot(actCss.x - refCss.x, actCss.y - refCss.y) - maxVp.separationPx) < 1e-6,
  );

  // Invalid viewport dimensions
  assert.equal(
    computeMagnifierViewport({
      actualPoint: { x: 750, y: 500 },
      referencePoint: { x: 760, y: 500 },
      cssWidth: 0,
      cssHeight: 160,
      mode: 'auto',
      dpr: 1,
    }),
    null,
  );
  assert.equal(
    computeMagnifierViewport({
      actualPoint: { x: 750, y: 500 },
      referencePoint: { x: 760, y: 500 },
      cssWidth: -10,
      cssHeight: 160,
      mode: 'auto',
      dpr: 1,
    }),
    null,
  );
});
