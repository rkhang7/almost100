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
export const CIRCLE_MAGNIFIER_DEFAULT_ZOOM: CircleZoomLevel = 8;

/** Logical units shown across the square magnifier viewport at theoretical 1× scale. */
export const CIRCLE_MAGNIFIER_BASE_SPAN = 240;

/** Minimum screen-pixel separation (CSS px) required to claim visual distinguishability. */
export const MIN_DISTINGUISHABLE_DEVIATION_PX = 1.5;

/** Distance from board edges (logical units) considered "near canvas edge". */
export const NEAR_EDGE_MARGIN = 40;

export type DeviationKind = 'outward' | 'inward' | 'exact';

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
  readonly centerX: number;
  readonly centerY: number;
  readonly zoom: CircleZoomLevel;
  readonly logicalSpan: number;
  readonly pixelsPerLogicalUnit: number;
  readonly cssSize: number;
  readonly backingWidth: number;
  readonly backingHeight: number;
  readonly dpr: number;
  readonly isDeviationDistinguishable: boolean;
}

export interface CircleOverlayResetState {
  readonly showOverlays: true;
  readonly magnifierOpen: false;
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

/**
 * Computes an exact 1:1 aspect-ratio, high-DPI viewport for the vector precision
 * magnifier centered on `focusPoint`. Never alters or exaggerates coordinates.
 */
export function computeMagnifierViewport(params: {
  readonly focusPoint: StrokePoint | null | undefined;
  readonly cssWidth: number;
  readonly cssHeight: number;
  readonly zoom: CircleZoomLevel;
  readonly dpr: number;
  readonly absDeviation: number;
}): CircleMagnifierViewport | null {
  const { focusPoint, cssWidth, cssHeight, zoom, dpr, absDeviation } = params;
  if (
    !isFinitePoint(focusPoint) ||
    !isFinitePositive(cssWidth) ||
    !isFinitePositive(cssHeight) ||
    !CIRCLE_MAGNIFIER_ZOOM_LEVELS.includes(zoom)
  ) {
    return null;
  }

  const safeDpr = isFinitePositive(dpr) ? dpr : 1;
  const cssSize = Math.min(cssWidth, cssHeight);
  const backingSize = Math.max(1, Math.round(cssSize * safeDpr));
  const logicalSpan = CIRCLE_MAGNIFIER_BASE_SPAN / zoom;
  const pixelsPerLogicalUnit = cssSize / logicalSpan;
  const safeDeviation =
    typeof absDeviation === 'number' && Number.isFinite(absDeviation) && absDeviation >= 0
      ? absDeviation
      : 0;
  const isDeviationDistinguishable =
    safeDeviation > 0 &&
    safeDeviation * pixelsPerLogicalUnit >= MIN_DISTINGUISHABLE_DEVIATION_PX;

  return Object.freeze({
    centerX: normalizeZero(focusPoint.x),
    centerY: normalizeZero(focusPoint.y),
    zoom,
    logicalSpan,
    pixelsPerLogicalUnit,
    cssSize,
    backingWidth: backingSize,
    backingHeight: backingSize,
    dpr: safeDpr,
    isDeviationDistinguishable,
  });
}

/**
 * Maps a logical board coordinate (1000×1000) into CSS coordinates inside the
 * square precision magnifier viewport.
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
    zoomLevel: CIRCLE_MAGNIFIER_DEFAULT_ZOOM,
    expandedOpen: false,
  });
}
