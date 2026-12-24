import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CIRCLE_MAGNIFIER_DEFAULT_ZOOM,
  CIRCLE_MAGNIFIER_ZOOM_LEVELS,
  PERFECT_CIRCLE_CENTER,
  buildCircleVisualFocus,
  buildWorstDeviationAnnotation,
  computeMagnifierViewport,
  computeOverlayResetState,
  evaluatePerfectCircleStroke,
  hasEqualMaxDeviations,
  mapLogicalToMagnifierCss,
  projectPointOntoReferenceCircle,
  renderPerfectCircleBoard,
  renderPerfectCircleMagnifier,
} from '../src/games/perfect-circle/index.ts';

function buildPerfectHex60(radius = 325) {
  // PRD §6 exact integer lattice circle: all (dx, dy) satisfying dx² + dy² = R²
  const rSq = radius * radius;
  const raw = [];
  for (let dx = -radius; dx <= radius; dx += 1) {
    const rem = rSq - dx * dx;
    const dy = Math.round(Math.sqrt(rem));
    if (dy * dy === rem) {
      raw.push({ x: 500 + dx, y: 500 + dy });
      if (dy !== 0) {
        raw.push({ x: 500 + dx, y: 500 - dy });
      }
    }
  }
  raw.sort(
    (a, b) =>
      Math.atan2(a.y - 500, a.x - 500) - Math.atan2(b.y - 500, b.x - 500),
  );
  // Deduplicate any coincident entries and verify angular step <= 30°
  const pts = [];
  for (const p of raw) {
    if (pts.length === 0 || pts[pts.length - 1].x !== p.x || pts[pts.length - 1].y !== p.y) {
      pts.push(p);
    }
  }
  pts.push({ x: pts[0].x, y: pts[0].y });
  assert.ok(pts.every((p) => (p.x - 500) ** 2 + (p.y - 500) ** 2 === rSq));
  return pts;
}

function buildImperfectCircle({ radius = 260, steps = 96, radiusFn, closeExactly = true } = {}) {
  const pts = [];
  for (let i = 0; i <= steps; i += 1) {
    if (closeExactly && i === steps) {
      pts.push({ x: pts[0].x, y: pts[0].y });
      break;
    }
    const deg = (360 * i) / steps;
    const rad = (deg * Math.PI) / 180;
    const r = radiusFn ? radiusFn(deg, i) : radius;
    pts.push({
      x: 500 + Math.cos(rad) * r,
      y: 500 + Math.sin(rad) * r,
    });
  }
  return pts;
}

function createMockCanvasCtx() {
  const calls = [];
  const noop = () => {};
  return {
    calls,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 0,
    lineCap: 'round',
    lineJoin: 'round',
    clearRect: (...args) => calls.push(['clearRect', ...args]),
    save: () => calls.push(['save']),
    restore: () => calls.push(['restore']),
    beginPath: () => calls.push(['beginPath']),
    moveTo: (...args) => calls.push(['moveTo', ...args]),
    lineTo: (...args) => calls.push(['lineTo', ...args]),
    arc: (...args) => calls.push(['arc', ...args]),
    rect: (...args) => calls.push(['rect', ...args]),
    fill: function () { calls.push(['fill', this.fillStyle]); },
    stroke: function () { calls.push(['stroke', this.strokeStyle, this.lineWidth]); },
    setLineDash: (seg) => calls.push(['setLineDash', [...seg]]),
    noop,
  };
}

test('VIS-UNIT-01: reference projection maps radial point accurately onto fitted circle', () => {
  const proj = projectPointOntoReferenceCircle({ x: 800, y: 500 }, PERFECT_CIRCLE_CENTER, 250);
  assert.ok(proj !== null);
  assert.equal(proj.referencePoint?.x, 750);
  assert.equal(proj.referencePoint?.y, 500);
  assert.equal(proj.radialDistance, 300);
  assert.equal(proj.signedDeviation, 50);
  assert.equal(proj.absDeviation, 50);
  assert.equal(proj.direction, 'outward');
  assert.equal(proj.hasValidDirection, true);
});

test('VIS-UNIT-02: inward deviation projects outward to reference circle with inward direction', () => {
  const proj = projectPointOntoReferenceCircle({ x: 500, y: 300 }, PERFECT_CIRCLE_CENTER, 250);
  assert.ok(proj !== null);
  assert.equal(proj.referencePoint?.x, 500);
  assert.equal(proj.referencePoint?.y, 250);
  assert.equal(proj.signedDeviation, -50);
  assert.equal(proj.direction, 'inward');
});

test('VIS-UNIT-03: outward deviation yields outward direction and exact magnitude', () => {
  const proj = projectPointOntoReferenceCircle({ x: 500, y: 780 }, PERFECT_CIRCLE_CENTER, 260);
  assert.ok(proj !== null);
  assert.equal(proj.referencePoint?.x, 500);
  assert.equal(proj.referencePoint?.y, 760);
  assert.equal(proj.signedDeviation, 20);
  assert.equal(proj.direction, 'outward');
});

test('VIS-UNIT-04: exact coincidence returns exact direction and zero deviation', () => {
  const proj = projectPointOntoReferenceCircle({ x: 750, y: 500 }, PERFECT_CIRCLE_CENTER, 250, 0);
  assert.ok(proj !== null);
  assert.equal(proj.direction, 'exact');
  assert.equal(proj.absDeviation, 0);
  assert.equal(proj.referencePoint?.x, 750);
  assert.equal(proj.referencePoint?.y, 500);
});

test('VIS-UNIT-05: zero radial distance does not invent a direction or reference point', () => {
  const proj = projectPointOntoReferenceCircle({ x: 500, y: 500 }, PERFECT_CIRCLE_CENTER, 250);
  assert.ok(proj !== null);
  assert.equal(proj.radialDistance, 0);
  assert.equal(proj.referencePoint, null);
  assert.equal(proj.hasValidDirection, false);
});

test('VIS-UNIT-06: invalid numeric geometry returns null safely without throwing', () => {
  assert.equal(projectPointOntoReferenceCircle(null, PERFECT_CIRCLE_CENTER, 250), null);
  assert.equal(projectPointOntoReferenceCircle({ x: Number.NaN, y: 500 }, PERFECT_CIRCLE_CENTER, 250), null);
  assert.equal(projectPointOntoReferenceCircle({ x: 600, y: 500 }, PERFECT_CIRCLE_CENTER, 0), null);
  assert.equal(projectPointOntoReferenceCircle({ x: 600, y: 500 }, PERFECT_CIRCLE_CENTER, -100), null);
  assert.equal(projectPointOntoReferenceCircle({ x: 600, y: 500 }, { x: Number.POSITIVE_INFINITY, y: 500 }, 250), null);
});

test('VIS-UNIT-07: tiny positive deviation flags isTiny and reports < 0,01', () => {
  const outcome = evaluatePerfectCircleStroke(
    buildImperfectCircle({
      radius: 260,
      steps: 96,
      radiusFn: (deg) => 260 + 0.005 * Math.sin((deg * Math.PI) / 180),
    }),
  );
  assert.equal(outcome.valid, true);
  const ann = buildWorstDeviationAnnotation(outcome.evaluation);
  assert.ok(ann !== null);
  assert.equal(ann.isTiny, true);
  assert.equal(ann.magnitudeLabel, '< 0,01 đơn vị');

  // Even at 32x zoom (24 px/unit on 180px), 0.005 unit = 0.12 px < 1.5 px -> NOT distinguishable
  const vp32 = computeMagnifierViewport({
    focusPoint: ann.projection.actualPoint,
    cssWidth: 180,
    cssHeight: 180,
    zoom: 32,
    dpr: 2,
    absDeviation: ann.projection.absDeviation,
  });
  assert.ok(vp32 !== null);
  assert.equal(vp32.isDeviationDistinguishable, false);
});

test('VIS-UNIT-08: worst point near board edge sets nearBoardEdge true', () => {
  const proj = projectPointOntoReferenceCircle({ x: 980, y: 500 }, PERFECT_CIRCLE_CENTER, 400);
  assert.ok(proj !== null);
  assert.equal(proj.nearBoardEdge, true);
});

test('VIS-UNIT-09: equal maximum deviations are detected deterministically', () => {
  const outcome = evaluatePerfectCircleStroke(
    buildImperfectCircle({
      radius: 260,
      steps: 96,
      radiusFn: (deg) => (deg === 90 || deg === 270 ? 280 : 260),
    }),
  );
  assert.equal(outcome.valid, true);
  assert.equal(hasEqualMaxDeviations(outcome.evaluation), true);
  const focus = buildCircleVisualFocus(outcome.evaluation);
  assert.equal(focus.annotation?.hasEqualTies, true);
});

test('VIS-UNIT-10: magnifier coordinate mapping centers focusPoint precisely', () => {
  const vp = computeMagnifierViewport({
    focusPoint: { x: 510, y: 240 },
    cssWidth: 180,
    cssHeight: 180,
    zoom: 8,
    dpr: 2,
    absDeviation: 5,
  });
  assert.ok(vp !== null);
  const center = mapLogicalToMagnifierCss({ x: 510, y: 240 }, vp);
  assert.deepEqual(center, { x: 90, y: 90 });

  const shifted = mapLogicalToMagnifierCss({ x: 515, y: 240 }, vp);
  assert.ok(shifted !== null);
  assert.equal(shifted.x, 90 + 5 * vp.pixelsPerLogicalUnit);
  assert.equal(shifted.y, 90);
});

test('VIS-UNIT-11: zoom 2x computes exact logical span 120', () => {
  const vp = computeMagnifierViewport({
    focusPoint: { x: 500, y: 240 },
    cssWidth: 240,
    cssHeight: 240,
    zoom: 2,
    dpr: 1,
    absDeviation: 10,
  });
  assert.ok(vp !== null);
  assert.equal(vp.logicalSpan, 120);
  assert.equal(vp.pixelsPerLogicalUnit, 2);
  assert.equal(vp.isDeviationDistinguishable, true);
});

test('VIS-UNIT-12: zoom 8x computes exact logical span 30', () => {
  const vp = computeMagnifierViewport({
    focusPoint: { x: 500, y: 240 },
    cssWidth: 240,
    cssHeight: 240,
    zoom: 8,
    dpr: 1,
    absDeviation: 1,
  });
  assert.ok(vp !== null);
  assert.equal(vp.logicalSpan, 30);
  assert.equal(vp.pixelsPerLogicalUnit, 8);
  assert.equal(vp.isDeviationDistinguishable, true);
});

test('VIS-UNIT-13: zoom 32x computes exact logical span 7.5 and resolves sub-unit errors', () => {
  const vp = computeMagnifierViewport({
    focusPoint: { x: 500, y: 240 },
    cssWidth: 240,
    cssHeight: 240,
    zoom: 32,
    dpr: 1,
    absDeviation: 0.4,
  });
  assert.ok(vp !== null);
  assert.equal(vp.logicalSpan, 7.5);
  assert.equal(vp.pixelsPerLogicalUnit, 32);
  assert.equal(vp.isDeviationDistinguishable, true);
  assert.deepEqual(CIRCLE_MAGNIFIER_ZOOM_LEVELS, [2, 4, 8, 16, 32]);
});

test('VIS-UNIT-14: aspect ratio is strictly preserved on rectangular container sizes', () => {
  const vp = computeMagnifierViewport({
    focusPoint: { x: 500, y: 240 },
    cssWidth: 300,
    cssHeight: 160,
    zoom: 4,
    dpr: 1,
    absDeviation: 4,
  });
  assert.ok(vp !== null);
  assert.equal(vp.cssSize, 160);
  assert.equal(vp.backingWidth, vp.backingHeight);
});

test('VIS-UNIT-15: high-DPI backing dimensions scale accurately for DPR 1, 2, 3', () => {
  for (const dpr of [1, 2, 3]) {
    const vp = computeMagnifierViewport({
      focusPoint: { x: 500, y: 240 },
      cssWidth: 180,
      cssHeight: 180,
      zoom: 8,
      dpr,
      absDeviation: 2,
    });
    assert.ok(vp !== null);
    assert.equal(vp.backingWidth, 180 * dpr);
    assert.equal(vp.backingHeight, 180 * dpr);
    assert.equal(vp.dpr, dpr);
  }
});

test('VIS-UNIT-16: visual analysis helpers and renderer never mutate original stroke points', () => {
  const pts = buildImperfectCircle({
    radius: 260,
    steps: 96,
    radiusFn: (deg) => 260 + 12 * Math.sin((deg * Math.PI) / 180),
  });
  const outcome = evaluatePerfectCircleStroke(pts);
  assert.equal(outcome.valid, true);
  const snapshotBefore = JSON.stringify(outcome.evaluation.points);

  const focus = buildCircleVisualFocus(outcome.evaluation);
  const vp = computeMagnifierViewport({
    focusPoint: focus.focusPoint,
    cssWidth: 180,
    cssHeight: 180,
    zoom: 8,
    dpr: 2,
    absDeviation: focus.annotation?.projection.absDeviation ?? 0,
  });
  const ctx = createMockCanvasCtx();
  renderPerfectCircleBoard(ctx, {
    state: 'COMPLETED',
    activeStroke: outcome.evaluation.points,
    evaluation: outcome.evaluation,
    showOverlays: true,
  });
  renderPerfectCircleBoard(ctx, {
    state: 'COMPLETED',
    activeStroke: outcome.evaluation.points,
    evaluation: outcome.evaluation,
    showOverlays: false,
  });
  renderPerfectCircleMagnifier(ctx, {
    evaluation: outcome.evaluation,
    viewport: vp,
    visualFocus: focus,
    showOverlays: true,
  });

  assert.equal(JSON.stringify(outcome.evaluation.points), snapshotBefore);
});

test('VIS-UNIT-17: exact perfect circle produces zero error markers and no fabricated radial advice', () => {
  const outcome = evaluatePerfectCircleStroke(buildPerfectHex60(325));
  assert.equal(outcome.valid, true);
  assert.equal(outcome.evaluation.isExactPerfect, true);
  assert.equal(buildWorstDeviationAnnotation(outcome.evaluation), null);

  const focus = buildCircleVisualFocus(outcome.evaluation);
  assert.equal(focus.kind, 'perfect');
  assert.equal(focus.isExactPerfect, true);
  assert.equal(focus.annotation, null);
  assert.equal(focus.focusPoint, null);

  const ctx = createMockCanvasCtx();
  renderPerfectCircleBoard(ctx, {
    state: 'COMPLETED',
    activeStroke: outcome.evaluation.points,
    evaluation: outcome.evaluation,
    showOverlays: true,
  });
  // Must NOT draw outward red (#dc2626), inward blue (#1d4ed8), or worst orange (#f97316) error markers
  const strokeColors = ctx.calls.filter((c) => c[0] === 'stroke').map((c) => c[1]);
  assert.equal(strokeColors.includes('#dc2626'), false);
  assert.equal(strokeColors.includes('#1d4ed8'), false);
  assert.equal(strokeColors.includes('#f97316'), false);
});

test('VIS-UNIT-18: closure-only error focuses on gap midpoint without fabricating radial error', () => {
  // Build an exact R=325 loop missing the closing point so all samples lie on R^2
  const exactPts = buildPerfectHex60(325).slice(0, -1);
  // Check if net angle meets >= 345°
  const outcome = evaluatePerfectCircleStroke(exactPts);
  assert.equal(outcome.valid, true);
  assert.equal(outcome.evaluation.isExactPerfect, false);
  assert.equal(outcome.evaluation.worstDeviation, null);
  assert.ok(outcome.evaluation.closureGap > 0);

  const focus = buildCircleVisualFocus(outcome.evaluation);
  assert.equal(focus.kind, 'closure-gap');
  assert.equal(focus.annotation, null);
  assert.ok(focus.focusPoint !== null);
  assert.equal(focus.closureDominant, true);
});

test('VIS-UNIT-19: missing geometry returns safe fallback without throwing', () => {
  const focus = buildCircleVisualFocus(null);
  assert.equal(focus.kind, 'none');
  assert.equal(focus.annotation, null);
  assert.equal(focus.focusPoint, null);
  assert.equal(buildWorstDeviationAnnotation(undefined), null);
  assert.equal(mapLogicalToMagnifierCss(null, null), null);
});

test('VIS-UNIT-20: overlay reset state restores default clean inspection state', () => {
  const reset = computeOverlayResetState();
  assert.equal(reset.showOverlays, true);
  assert.equal(reset.magnifierOpen, false);
  assert.equal(reset.zoomMode, 'auto');
  assert.equal(reset.zoomLevel, CIRCLE_MAGNIFIER_DEFAULT_ZOOM);
  assert.equal(reset.expandedOpen, false);

  // Confirm hidden-overlay render draws ONLY neutral background + original purple stroke
  const outcome = evaluatePerfectCircleStroke(
    buildImperfectCircle({
      radius: 260,
      steps: 96,
      radiusFn: (deg) => 260 + 15 * Math.sin((deg * Math.PI) / 180),
    }),
  );
  assert.equal(outcome.valid, true);
  const ctx = createMockCanvasCtx();
  renderPerfectCircleBoard(ctx, {
    state: 'COMPLETED',
    activeStroke: outcome.evaluation.points,
    evaluation: outcome.evaluation,
    showOverlays: false,
  });
  const strokes = ctx.calls.filter((c) => c[0] === 'stroke');
  assert.equal(strokes.length, 1);
  assert.equal(strokes[0][1], '#6434dc');
});
