import { formatCircleUnits } from './feedback.ts';
import {
  PERFECT_CIRCLE_CENTER,
  PERFECT_CIRCLE_LOGICAL_SIZE,
  normalizeZero,
  type CircleSector,
  type StrokePoint,
} from './geometry.ts';
import type { PerfectCircleEvaluation } from './rules.ts';

export const CIRCLE_MAGNIFIER_ZOOM_LEVELS = [2, 4, 8, 16, 32] as const;
export type CircleZoomLevel = (typeof CIRCLE_MAGNIFIER_ZOOM_LEVELS)[number];
export type CircleZoomMode = 'auto' | CircleZoomLevel;

export const CIRCLE_MAGNIFIER_DEFAULT_ZOOM: CircleZoomLevel = 8;
export const CIRCLE_MAGNIFIER_DEFAULT_MODE: CircleZoomMode = 'auto';

/** Logical units shown across the square magnifier viewport at theoretical 1× scale. */
export const CIRCLE_MAGNIFIER_BASE_SPAN = 240;

/**
 * Finite safe zoom bounds for automatic framing.
 * At 160 px CSS width, 16,384× yields logicalSpan ≈ 0.01465 units
 * (~10,923 px/unit), separating a 0.008-unit deviation by ~87.4 px.
 */
export const CIRCLE_MAGNIFIER_MIN_AUTO_ZOOM = 0.25;
export const CIRCLE_MAGNIFIER_MAX_AUTO_ZOOM = 16_384;

/** Target fraction of the smaller CSS dimension between actual and reference points in Auto mode. */
export const CIRCLE_MAGNIFIER_AUTO_TARGET_RATIO = 0.32;

/** Safe inner padding (CSS px) keeping both markers away from clipped canvas edges. */
export const CIRCLE_MAGNIFIER_MARKER_PADDING_PX = 16;

/** Minimum screen-pixel separation (CSS px) required to claim visual distinguishability. */
export const MIN_DISTINGUISHABLE_DEVIATION_PX = 1.5;

/** Distance from board edges (logical units) considered "near canvas edge". */
export const NEAR_EDGE_MARGIN = 40;

export type DeviationKind = 'outward' | 'inward' | 'exact';

export type MagnifierVisibilityStatus =
  | 'visible'
  | 'reference-offscreen'
  | 'actual-offscreen'
  | 'too-small'
  | 'max-zoom-too-small'
  | 'no-reference'
  | 'coincident';

export interface CircleReferenceProjection {
  readonly actualPoint: StrokePoint;
  readonly referencePoint: StrokePoint | null;
  readonly radialDistance: number;
  readonly signedDeviation: number;
  readonly absDeviation: number;
  readonly direction: DeviationKind;
  readonly hasValidDirection: boolean;
  readonly nearBoardEdge: boolean;
}

export interface CircleWorstDeviationAnnotation {
  readonly projection: CircleReferenceProjection;
  readonly sampleIndex: number;
  readonly sector: CircleSector;
  readonly sectorLabel: string;
  readonly directionLabel: string;
  readonly shortBadgeLabel: string;
  readonly magnitudeLabel: string;
  readonly isTiny: boolean;
  readonly hasEqualTies: boolean;
}

export interface CircleVisualFocus {
  readonly kind: 'worst-deviation' | 'closure-gap' | 'perfect' | 'none';
  readonly annotation: CircleWorstDeviationAnnotation | null;
  readonly focusPoint: StrokePoint | null;
  readonly gapLength: number;
  readonly isExactPerfect: boolean;
  readonly closureDominant: boolean;
  readonly summaryLabel: string;
}

export interface CircleMagnifierViewport {
  readonly mode: CircleZoomMode;
  readonly centerX: number;
  readonly centerY: number;
  readonly effectiveZoom: number;
  readonly zoom: number;
  readonly logicalSpan: number;
  readonly pixelsPerLogicalUnit: number;
  readonly cssSize: number;
  readonly backingWidth: number;
  readonly backingHeight: number;
  readonly dpr: number;
  readonly actualInViewport: boolean;
  readonly referenceInViewport: boolean;
  readonly bothMarkersInSafeViewport: boolean;
  readonly separationPx: number;
  readonly isDeviationDistinguishable: boolean;
  readonly maxSafeZoomReached: boolean;
  readonly visibilityStatus: MagnifierVisibilityStatus;
}

export interface CircleOverlayResetState {
  readonly showOverlays: true;
  readonly magnifierOpen: false;
  readonly zoomMode: CircleZoomMode;
  readonly zoomLevel: CircleZoomLevel;
  readonly expandedOpen: false;
}

const SECTOR_LABELS_VI: Readonly<Record<CircleSector, string>> = {
  top: 'phía trên',
  'top-right': 'phía trên bên phải',
  right: 'bên phải',
  'bottom-right': 'phía dưới bên phải',
  bottom: 'phía dưới',
  'bottom-left': 'phía dưới bên trái',
  left: 'bên trái',
  'top-left': 'phía trên bên trái',
};

const zoomIntFmt = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 0,
});

const zoomDec1Fmt = new Intl.NumberFormat('vi-VN', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const zoomDec2Fmt = new Intl.NumberFormat('vi-VN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function isFinitePositive(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function isFinitePoint(point: unknown): point is StrokePoint {
  if (point === null || typeof point !== 'object') {
    return false;
  }
  const p = point as { x?: unknown; y?: unknown };
  return (
    typeof p.x === 'number' &&
    typeof p.y === 'number' &&
    Number.isFinite(p.x) &&
    Number.isFinite(p.y)
  );
}

/**
 * Formats the effective magnification honestly using Vietnamese number formatting.
 */
export function formatMagnifierZoomLabel(
  mode: CircleZoomMode,
  effectiveZoom: number,
): string {
  const safeZoom =
    typeof effectiveZoom === 'number' && Number.isFinite(effectiveZoom) && effectiveZoom > 0
      ? effectiveZoom
      : CIRCLE_MAGNIFIER_DEFAULT_ZOOM;

  if (mode !== 'auto') {
    return `${zoomIntFmt.format(mode)}×`;
  }

  let formatted: string;
  if (safeZoom < 1) {
    formatted = zoomDec2Fmt.format(safeZoom);
  } else if (safeZoom < 10) {
    const rounded = Math.round(safeZoom * 10) / 10;
    formatted =
      Math.abs(rounded - Math.round(rounded)) < 1e-6
        ? zoomIntFmt.format(Math.round(rounded))
        : zoomDec1Fmt.format(rounded);
  } else {
    formatted = zoomIntFmt.format(Math.round(safeZoom));
  }
  return `Tự động · ${formatted}×`;
}

/**
 * Returns a power-of-10 nice grid step (`1, 2, 5 × 10^k`) yielding ~4–12 grid lines
 * across `logicalSpan` under any supported zoom level (finite iteration guarantee).
 */
export function chooseMagnifierGridStep(logicalSpan: number): number {
  if (!isFinitePositive(logicalSpan)) {
    return 10;
  }
  const target = logicalSpan / 6;
  const exponent = Math.floor(Math.log10(target));
  const power = Math.pow(10, exponent);
  const fraction = target / power;
  if (fraction <= 1) return power;
  if (fraction <= 2) return 2 * power;
  if (fraction <= 5) return 5 * power;
  return 10 * power;
}

/**
 * Projects a measured stroke point onto the authoritative fitted reference circle
 * without mutating the point or recalculating any score.
 *
 * Returns `null` when input geometry is invalid (NaN, Infinity, non-positive radius).
 * When the point sits directly on the center (`radialDistance === 0`), returns
 * `referencePoint: null` and `hasValidDirection: false` rather than inventing a direction.
 */
export function projectPointOntoReferenceCircle(
  point: StrokePoint | null | undefined,
  center: StrokePoint = PERFECT_CIRCLE_CENTER,
  targetRadius: number,
  signedDeviationHint?: number,
): CircleReferenceProjection | null {
  if (!isFinitePoint(point) || !isFinitePoint(center) || !isFinitePositive(targetRadius)) {
    return null;
  }

  const dx = point.x - center.x;
  const dy = point.y - center.y;
  const radialDistance = normalizeZero(Math.hypot(dx, dy));
  if (!Number.isFinite(radialDistance)) {
    return null;
  }

  const nearBoardEdge =
    point.x <= NEAR_EDGE_MARGIN ||
    point.x >= PERFECT_CIRCLE_LOGICAL_SIZE - NEAR_EDGE_MARGIN ||
    point.y <= NEAR_EDGE_MARGIN ||
    point.y >= PERFECT_CIRCLE_LOGICAL_SIZE - NEAR_EDGE_MARGIN;

  if (radialDistance === 0) {
    const fallbackSigned =
      typeof signedDeviationHint === 'number' && Number.isFinite(signedDeviationHint)
        ? normalizeZero(signedDeviationHint)
        : normalizeZero(-targetRadius);
    return Object.freeze({
      actualPoint: Object.freeze({ x: normalizeZero(point.x), y: normalizeZero(point.y) }),
      referencePoint: null,
      radialDistance: 0,
      signedDeviation: fallbackSigned,
      absDeviation: Math.abs(fallbackSigned),
      direction: fallbackSigned === 0 ? 'exact' : fallbackSigned > 0 ? 'outward' : 'inward',
      hasValidDirection: false,
      nearBoardEdge,
    });
  }

  const referencePoint: StrokePoint = Object.freeze({
    x: normalizeZero(center.x + (dx / radialDistance) * targetRadius),
    y: normalizeZero(center.y + (dy / radialDistance) * targetRadius),
  });

  const signedDeviation =
    typeof signedDeviationHint === 'number' && Number.isFinite(signedDeviationHint)
      ? normalizeZero(signedDeviationHint)
      : normalizeZero(radialDistance - targetRadius);
  const absDeviation = normalizeZero(Math.abs(signedDeviation));
  const direction: DeviationKind =
    absDeviation === 0 ? 'exact' : signedDeviation > 0 ? 'outward' : 'inward';

  return Object.freeze({
    actualPoint: Object.freeze({ x: normalizeZero(point.x), y: normalizeZero(point.y) }),
    referencePoint,
    radialDistance,
    signedDeviation,
    absDeviation,
    direction,
    hasValidDirection: true,
    nearBoardEdge,
  });
}

/**
 * Builds an immutable visual annotation describing the authoritative worst radial
 * deviation of a completed stroke. Returns `null` for exact perfect strokes or
 * missing/invalid geometry. Never mutates `evaluation.points`.
 */
export function buildWorstDeviationAnnotation(
  evaluation: PerfectCircleEvaluation | null | undefined,
  center: StrokePoint = PERFECT_CIRCLE_CENTER,
  hasEqualTies = false,
): CircleWorstDeviationAnnotation | null {
  if (!evaluation || evaluation.isExactPerfect || evaluation.worstDeviation === null) {
    return null;
  }

  const worst = evaluation.worstDeviation;
  if (!Number.isFinite(worst.absDeviation) || worst.absDeviation <= 0) {
    return null;
  }

  const projection = projectPointOntoReferenceCircle(
    worst.point,
    center,
    evaluation.radius,
    worst.signedDeviation,
  );
  if (projection === null || projection.direction === 'exact') {
    return null;
  }

  const isOutward = projection.direction === 'outward';
  const sectorLabel = SECTOR_LABELS_VI[worst.sector];
  const isTiny = projection.absDeviation < 0.01;
  const magnitudeLabel = `${formatCircleUnits(projection.absDeviation)} đơn vị`;

  return Object.freeze({
    projection,
    sampleIndex: worst.sampleIndex,
    sector: worst.sector,
    sectorLabel,
    directionLabel: isOutward ? 'Lệch ra ngoài' : 'Lõm vào trong',
    shortBadgeLabel: isOutward ? '▲ Lệch ra' : '▼ Lõm vào',
    magnitudeLabel,
    isTiny,
    hasEqualTies,
  });
}

/**
 * Detects whether more than one distinct measured sample in `points` shares the
 * exact maximum radial deviation distance from `center` relative to `radius`.
 */
export function hasEqualMaxDeviations(
  evaluation: PerfectCircleEvaluation | null | undefined,
  center: StrokePoint = PERFECT_CIRCLE_CENTER,
): boolean {
  if (!evaluation || evaluation.isExactPerfect || evaluation.worstDeviation === null) {
    return false;
  }
  const targetAbs = evaluation.worstDeviation.absDeviation;
  const targetIdx = evaluation.worstDeviation.sampleIndex;
  if (!Number.isFinite(targetAbs) || targetAbs <= 0) {
    return false;
  }
  const tol = Number.EPSILON * Math.max(1, targetAbs) * 4;
  for (let i = 0; i < evaluation.points.length; i += 1) {
    if (i === targetIdx) {
      continue;
    }
    const p = evaluation.points[i];
    const dist = Math.hypot(p.x - center.x, p.y - center.y);
    const absDev = Math.abs(dist - evaluation.radius);
    if (Math.abs(absDev - targetAbs) <= tol) {
      return true;
    }
  }
  return false;
}

/**
 * Resolves the single authoritative visual focus point for overlays, magnifier,
 * and expanded inspection. Never fabricates error markers on exact 100,00% strokes.
 */
export function buildCircleVisualFocus(
  evaluation: PerfectCircleEvaluation | null | undefined,
  center: StrokePoint = PERFECT_CIRCLE_CENTER,
): CircleVisualFocus {
  if (!evaluation || !Array.isArray(evaluation.points) || evaluation.points.length === 0) {
    return Object.freeze({
      kind: 'none',
      annotation: null,
      focusPoint: null,
      gapLength: 0,
      isExactPerfect: false,
      closureDominant: false,
      summaryLabel: 'Chưa có dữ liệu hình học để phân tích.',
    });
  }

  if (evaluation.isExactPerfect) {
    return Object.freeze({
      kind: 'perfect',
      annotation: null,
      focusPoint: null,
      gapLength: 0,
      isExactPerfect: true,
      closureDominant: false,
      summaryLabel: 'Đúng tâm và khép kín tuyệt đối — không có điểm lệch.',
    });
  }

  const closureDominant =
    evaluation.closureGap > 0 && 0.2 * evaluation.closureGap > 0.8 * evaluation.rmsError;

  const equalTies = hasEqualMaxDeviations(evaluation, center);
  const annotation = buildWorstDeviationAnnotation(evaluation, center, equalTies);

  if (annotation !== null) {
    const focusPoint = annotation.projection.actualPoint;
    const summaryLabel = `${annotation.directionLabel} (${annotation.magnitudeLabel}) tại ${annotation.sectorLabel}.`;
    return Object.freeze({
      kind: 'worst-deviation',
      annotation,
      focusPoint,
      gapLength: evaluation.closureGap,
      isExactPerfect: false,
      closureDominant,
      summaryLabel,
    });
  }

  // Closure-only remaining error (all samples on R^2, endpoints open)
  if (evaluation.closureGap > 0) {
    const first = evaluation.points[0];
    const last = evaluation.points[evaluation.points.length - 1];
    const mid: StrokePoint = Object.freeze({
      x: normalizeZero((first.x + last.x) / 2),
      y: normalizeZero((first.y + last.y) / 2),
    });
    return Object.freeze({
      kind: 'closure-gap',
      annotation: null,
      focusPoint: mid,
      gapLength: evaluation.closureGap,
      isExactPerfect: false,
      closureDominant: true,
      summaryLabel: `Hai đầu nét vẽ cách nhau ${formatCircleUnits(evaluation.closureGap)} đơn vị.`,
    });
  }

  return Object.freeze({
    kind: 'none',
    annotation: null,
    focusPoint: null,
    gapLength: 0,
    isExactPerfect: false,
    closureDominant: false,
    summaryLabel: 'Không tìm thấy điểm lệch đo được.',
  });
}

function isPointInsideRange(
  p: StrokePoint,
  minVal: number,
  maxVal: number,
): boolean {
  return p.x >= minVal && p.x <= maxVal && p.y >= minVal && p.y <= maxVal;
}

/**
 * Computes an exact 1:1 aspect-ratio, high-DPI viewport for the vector precision
 * magnifier. Never alters or exaggerates coordinates.
 *
 * - In `'auto'` mode (default), frames both `actualPoint` and `referencePoint`
 *   around their exact midpoint with target separation ~32% of `cssSize` and
 *   safe inner marker padding, clamped within `[0.25×, 16.384×]`.
 * - In manual zoom mode (`2×`, `4×`, `8×`, `16×`, `32×`), honors the exact user
 *   zoom and classifies offscreen actual/reference markers honestly.
 */
export function computeMagnifierViewport(params: {
  readonly focusPoint?: StrokePoint | null | undefined;
  readonly actualPoint?: StrokePoint | null | undefined;
  readonly referencePoint?: StrokePoint | null | undefined;
  readonly cssWidth: number;
  readonly cssHeight: number;
  readonly mode?: CircleZoomMode;
  readonly zoom?: CircleZoomLevel;
  readonly dpr: number;
  readonly absDeviation?: number;
}): CircleMagnifierViewport | null {
  const {
    focusPoint,
    actualPoint,
    referencePoint,
    cssWidth,
    cssHeight,
    dpr,
    absDeviation,
  } = params;

  const resolvedMode: CircleZoomMode =
    params.mode ?? params.zoom ?? CIRCLE_MAGNIFIER_DEFAULT_MODE;

  if (
    resolvedMode !== 'auto' &&
    !CIRCLE_MAGNIFIER_ZOOM_LEVELS.includes(resolvedMode)
  ) {
    return null;
  }

  if (!isFinitePositive(cssWidth) || !isFinitePositive(cssHeight)) {
    return null;
  }

  const hasActual = isFinitePoint(actualPoint);
  const hasRef = isFinitePoint(referencePoint);
  const hasFocus = isFinitePoint(focusPoint);

  if (!hasActual && !hasFocus) {
    return null;
  }

  const safeDpr = isFinitePositive(dpr) ? dpr : 1;
  const cssSize = Math.min(cssWidth, cssHeight);
  const backingSize = Math.max(1, Math.round(cssSize * safeDpr));

  const effectiveActual = hasActual ? actualPoint : (focusPoint as StrokePoint);
  const pairDistance =
    hasActual && hasRef
      ? normalizeZero(
          Math.hypot(
            effectiveActual.x - referencePoint.x,
            effectiveActual.y - referencePoint.y,
          ),
        )
      : typeof absDeviation === 'number' && Number.isFinite(absDeviation) && absDeviation >= 0
        ? normalizeZero(absDeviation)
        : 0;

  // Frame midpoint when both points are known and valid
  const centerX =
    hasActual && hasRef
      ? normalizeZero((effectiveActual.x + referencePoint.x) / 2)
      : normalizeZero(effectiveActual.x);
  const centerY =
    hasActual && hasRef
      ? normalizeZero((effectiveActual.y + referencePoint.y) / 2)
      : normalizeZero(effectiveActual.y);

  let effectiveZoom: number;
  let maxSafeZoomReached = false;

  if (resolvedMode === 'auto') {
    if (pairDistance <= 0) {
      effectiveZoom = CIRCLE_MAGNIFIER_DEFAULT_ZOOM;
    } else {
      const desiredSpan = pairDistance / CIRCLE_MAGNIFIER_AUTO_TARGET_RATIO;
      const safeSpanCss = Math.max(1, cssSize - 2 * CIRCLE_MAGNIFIER_MARKER_PADDING_PX);
      const minSpanForSafe = (pairDistance * cssSize) / safeSpanCss;
      const targetSpan = Math.max(desiredSpan, minSpanForSafe);
      const rawZoom = CIRCLE_MAGNIFIER_BASE_SPAN / targetSpan;
      if (rawZoom > CIRCLE_MAGNIFIER_MAX_AUTO_ZOOM) {
        effectiveZoom = CIRCLE_MAGNIFIER_MAX_AUTO_ZOOM;
        maxSafeZoomReached = true;
      } else if (rawZoom < CIRCLE_MAGNIFIER_MIN_AUTO_ZOOM) {
        effectiveZoom = CIRCLE_MAGNIFIER_MIN_AUTO_ZOOM;
      } else {
        effectiveZoom = rawZoom;
      }
    }
  } else {
    effectiveZoom = resolvedMode;
  }

  const logicalSpan = CIRCLE_MAGNIFIER_BASE_SPAN / effectiveZoom;
  const pixelsPerLogicalUnit = cssSize / logicalSpan;
  const separationPx = normalizeZero(pairDistance * pixelsPerLogicalUnit);
  const half = cssSize / 2;

  const actualCss: StrokePoint = {
    x: normalizeZero(half + (effectiveActual.x - centerX) * pixelsPerLogicalUnit),
    y: normalizeZero(half + (effectiveActual.y - centerY) * pixelsPerLogicalUnit),
  };
  const actualInViewport = isPointInsideRange(actualCss, 0, cssSize);

  let referenceInViewport = false;
  let bothMarkersInSafeViewport = false;
  let visibilityStatus: MagnifierVisibilityStatus;

  if (!hasRef) {
    visibilityStatus = pairDistance === 0 ? 'coincident' : 'no-reference';
  } else {
    const refCss: StrokePoint = {
      x: normalizeZero(half + (referencePoint.x - centerX) * pixelsPerLogicalUnit),
      y: normalizeZero(half + (referencePoint.y - centerY) * pixelsPerLogicalUnit),
    };
    referenceInViewport = isPointInsideRange(refCss, 0, cssSize);
    const pad = Math.min(CIRCLE_MAGNIFIER_MARKER_PADDING_PX, cssSize * 0.25);
    bothMarkersInSafeViewport =
      isPointInsideRange(actualCss, pad, cssSize - pad) &&
      isPointInsideRange(refCss, pad, cssSize - pad);

    if (pairDistance === 0) {
      visibilityStatus = 'coincident';
    } else if (!actualInViewport) {
      visibilityStatus = 'actual-offscreen';
    } else if (!referenceInViewport) {
      visibilityStatus = 'reference-offscreen';
    } else if (separationPx < MIN_DISTINGUISHABLE_DEVIATION_PX) {
      visibilityStatus = maxSafeZoomReached ? 'max-zoom-too-small' : 'too-small';
    } else {
      visibilityStatus = 'visible';
    }
  }

  const isDeviationDistinguishable = hasRef
    ? bothMarkersInSafeViewport && separationPx >= MIN_DISTINGUISHABLE_DEVIATION_PX
    : pairDistance > 0 && separationPx >= MIN_DISTINGUISHABLE_DEVIATION_PX;

  return Object.freeze({
    mode: resolvedMode,
    centerX,
    centerY,
    effectiveZoom,
    zoom: effectiveZoom,
    logicalSpan,
    pixelsPerLogicalUnit,
    cssSize,
    backingWidth: backingSize,
    backingHeight: backingSize,
    dpr: safeDpr,
    actualInViewport,
    referenceInViewport,
    bothMarkersInSafeViewport,
    separationPx,
    isDeviationDistinguishable,
    maxSafeZoomReached,
    visibilityStatus,
  });
}

/**
 * Maps a logical board coordinate (1000×1000) into CSS coordinates inside the
 * square precision magnifier viewport. Subtracts observation center before scaling
 * to preserve floating-point precision under extreme magnification.
 */
export function mapLogicalToMagnifierCss(
  point: StrokePoint | null | undefined,
  viewport: CircleMagnifierViewport | null | undefined,
): StrokePoint | null {
  if (!isFinitePoint(point) || !viewport || !isFinitePositive(viewport.pixelsPerLogicalUnit)) {
    return null;
  }
  const half = viewport.cssSize / 2;
  return Object.freeze({
    x: normalizeZero(half + (point.x - viewport.centerX) * viewport.pixelsPerLogicalUnit),
    y: normalizeZero(half + (point.y - viewport.centerY) * viewport.pixelsPerLogicalUnit),
  });
}

/**
 * Returns the canonical clean presentation reset state used on retry, new round,
 * and controller disposal.
 */
export function computeOverlayResetState(): CircleOverlayResetState {
  return Object.freeze({
    showOverlays: true,
    magnifierOpen: false,
    zoomMode: CIRCLE_MAGNIFIER_DEFAULT_MODE,
    zoomLevel: CIRCLE_MAGNIFIER_DEFAULT_ZOOM,
    expandedOpen: false,
  });
}
