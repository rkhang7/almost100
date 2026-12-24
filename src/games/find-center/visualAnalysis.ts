import {
  FIND_CENTER_LOGICAL_SIZE,
  FIND_CENTER_MAX_RADIUS,
  FIND_CENTER_MIN_RADIUS,
  isInsideLogicalBoard,
  normalizeZero,
  type LogicalPoint,
} from './geometry.ts';

export const CENTER_MAGNIFIER_ZOOM_LEVELS = [2, 4, 8, 16, 32] as const;
export type CenterZoomLevel = (typeof CENTER_MAGNIFIER_ZOOM_LEVELS)[number];
export type CenterZoomMode = 'auto' | CenterZoomLevel;
export const CENTER_MAGNIFIER_DEFAULT_MODE: CenterZoomMode = 'auto';

/** Logical units shown across the square magnifier viewport at theoretical 1x scale. */
export const CENTER_MAGNIFIER_BASE_SPAN = 240;
export const CENTER_MAGNIFIER_MIN_AUTO_ZOOM = 0.1;
export const CENTER_MAGNIFIER_MAX_AUTO_ZOOM = 256;
export const CENTER_MAGNIFIER_AUTO_TARGET_RATIO = 0.36;
export const CENTER_MAGNIFIER_MARKER_PADDING_PX = 16;
export const CENTER_MAGNIFIER_EXACT_DEFAULT_ZOOM = 8;

export type CenterMagnifierVisibilityStatus =
  | 'visible'
  | 'center-offscreen'
  | 'selected-offscreen'
  | 'both-offscreen'
  | 'exact-center'
  | 'invalid';

export interface FindCenterVisualInput {
  readonly centerX: number;
  readonly centerY: number;
  readonly selectedX: number;
  readonly selectedY: number;
  readonly radius: number;
}

export interface FindCenterVisualModel {
  readonly center: LogicalPoint;
  readonly selected: LogicalPoint;
  readonly radius: number;
  readonly offsetX: number;
  readonly offsetY: number;
  readonly correctionX: number;
  readonly correctionY: number;
  readonly distance: number;
  readonly isExactCenter: boolean;
  readonly midpoint: LogicalPoint;
  readonly arrowAngleRad: number | null;
  readonly hasHorizontalCorrection: boolean;
  readonly hasVerticalCorrection: boolean;
  readonly projectionCorner: LogicalPoint;
  readonly isSelectedOutsideCircle: boolean;
  readonly correctionSummaryVi: string;
}

export interface CenterMagnifierViewportParams {
  readonly model: FindCenterVisualModel | null;
  readonly cssWidth: number;
  readonly cssHeight: number;
  readonly mode: CenterZoomMode;
  readonly dpr?: number;
  readonly paddingPx?: number;
}

export interface CenterMagnifierViewport {
  readonly mode: CenterZoomMode;
  readonly centerX: number;
  readonly centerY: number;
  readonly effectiveZoom: number;
  readonly logicalSpan: number;
  readonly pixelsPerLogicalUnit: number;
  readonly cssWidth: number;
  readonly cssHeight: number;
  readonly backingWidth: number;
  readonly backingHeight: number;
  readonly dpr: number;
  readonly centerInSafeViewport: boolean;
  readonly selectedInSafeViewport: boolean;
  readonly bothPointsInSafeViewport: boolean;
  readonly separationPx: number;
  readonly visibilityStatus: CenterMagnifierVisibilityStatus;
}

export interface ArrowheadTriangle {
  readonly tip: LogicalPoint;
  readonly left: LogicalPoint;
  readonly right: LogicalPoint;
}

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
const unitIntFmt = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 0,
});

function isFinitePositive(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function formatCorrectionSummaryVi(
  correctionX: number,
  correctionY: number,
): string {
  if (correctionX === 0 && correctionY === 0) {
    return 'Bạn đã chọn đúng tâm tuyệt đối.';
  }
  const parts: string[] = [];
  if (correctionX < 0) {
    parts.push(`sang trái ${unitIntFmt.format(Math.abs(correctionX))} đơn vị`);
  } else if (correctionX > 0) {
    parts.push(`sang phải ${unitIntFmt.format(Math.abs(correctionX))} đơn vị`);
  }
  if (correctionY < 0) {
    parts.push(`lên trên ${unitIntFmt.format(Math.abs(correctionY))} đơn vị`);
  } else if (correctionY > 0) {
    parts.push(`xuống dưới ${unitIntFmt.format(Math.abs(correctionY))} đơn vị`);
  }
  return `Dịch ${parts.join(' và ')}.`;
}

/**
 * Pure presentation model derived from canonical Find the Center coordinates.
 * Never mutates the input object or alters scoring rules.
 *
 * Sign convention (canvas +Y points downward):
 *   offsetX = selectedX - centerX
 *   offsetY = selectedY - centerY
 *   correctionX = centerX - selectedX (move from selected toward actual center)
 *   correctionY = centerY - selectedY
 */
export function buildFindCenterVisualModel(
  input: FindCenterVisualInput | null | undefined,
): FindCenterVisualModel | null {
  if (!input || typeof input !== 'object') {
    return null;
  }
  const { centerX, centerY, selectedX, selectedY, radius } = input;
  if (
    typeof centerX !== 'number' ||
    !Number.isFinite(centerX) ||
    typeof centerY !== 'number' ||
    !Number.isFinite(centerY) ||
    typeof selectedX !== 'number' ||
    !Number.isFinite(selectedX) ||
    typeof selectedY !== 'number' ||
    !Number.isFinite(selectedY) ||
    typeof radius !== 'number' ||
    !Number.isFinite(radius)
  ) {
    return null;
  }
  if (radius < FIND_CENTER_MIN_RADIUS || radius > FIND_CENTER_MAX_RADIUS) {
    return null;
  }
  if (
    !isInsideLogicalBoard(centerX, centerY) ||
    !isInsideLogicalBoard(selectedX, selectedY)
  ) {
    return null;
  }

  const cx = normalizeZero(centerX);
  const cy = normalizeZero(centerY);
  const sx = normalizeZero(selectedX);
  const sy = normalizeZero(selectedY);

  const offsetX = normalizeZero(sx - cx);
  const offsetY = normalizeZero(sy - cy);
  const correctionX = normalizeZero(cx - sx);
  const correctionY = normalizeZero(cy - sy);

  const isExactCenter = correctionX === 0 && correctionY === 0;
  const distance = isExactCenter ? 0 : Math.hypot(correctionX, correctionY);
  const midpoint: LogicalPoint = Object.freeze({
    x: normalizeZero((cx + sx) / 2),
    y: normalizeZero((cy + sy) / 2),
  });
  const arrowAngleRad = isExactCenter
    ? null
    : Math.atan2(correctionY, correctionX);

  return Object.freeze({
    center: Object.freeze({ x: cx, y: cy }),
    selected: Object.freeze({ x: sx, y: sy }),
    radius,
    offsetX,
    offsetY,
    correctionX,
    correctionY,
    distance,
    isExactCenter,
    midpoint,
    arrowAngleRad,
    hasHorizontalCorrection: correctionX !== 0,
    hasVerticalCorrection: correctionY !== 0,
    projectionCorner: Object.freeze({ x: cx, y: sy }),
    isSelectedOutsideCircle: distance > radius,
    correctionSummaryVi: formatCorrectionSummaryVi(correctionX, correctionY),
  });
}

/**
 * Formats the zoom label honestly using Vietnamese decimal conventions.
 */
export function formatCenterZoomLabel(
  mode: CenterZoomMode,
  effectiveZoom: number,
): string {
  const safeZoom = isFinitePositive(effectiveZoom)
    ? effectiveZoom
    : CENTER_MAGNIFIER_EXACT_DEFAULT_ZOOM;
  if (mode !== 'auto') {
    return `${zoomIntFmt.format(mode)}×`;
  }
  if (safeZoom < 1) {
    return `Tự động · ${zoomDec2Fmt.format(safeZoom)}×`;
  }
  if (safeZoom < 10) {
    const rounded = Math.round(safeZoom * 10) / 10;
    const text =
      Math.abs(rounded - Math.round(rounded)) < 1e-6
        ? zoomIntFmt.format(Math.round(rounded))
        : zoomDec1Fmt.format(rounded);
    return `Tự động · ${text}×`;
  }
  return `Tự động · ${zoomIntFmt.format(Math.round(safeZoom))}×`;
}

/**
 * Returns a power-of-10 nice grid step (`1, 2, 5 × 10^k`) yielding ~4–12 grid lines
 * across `logicalSpan` under any supported zoom level.
 */
export function chooseCenterMagnifierGridStep(logicalSpan: number): number {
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
 * Maps a logical board coordinate into CSS pixel coordinates inside a magnifier viewport.
 */
export function mapLogicalToCenterMagnifierCss(
  point: LogicalPoint,
  viewport: Pick<
    CenterMagnifierViewport,
    'centerX' | 'centerY' | 'cssWidth' | 'cssHeight' | 'pixelsPerLogicalUnit'
  >,
): LogicalPoint {
  return {
    x:
      viewport.cssWidth / 2 +
      (point.x - viewport.centerX) * viewport.pixelsPerLogicalUnit,
    y:
      viewport.cssHeight / 2 +
      (point.y - viewport.centerY) * viewport.pixelsPerLogicalUnit,
  };
}

function isPointInsideSafeRect(
  pt: LogicalPoint,
  cssWidth: number,
  cssHeight: number,
  paddingPx: number,
): boolean {
  const safePad = Math.min(paddingPx, Math.max(0, Math.min(cssWidth, cssHeight) / 4));
  return (
    pt.x >= safePad &&
    pt.x <= cssWidth - safePad &&
    pt.y >= safePad &&
    pt.y <= cssHeight - safePad
  );
}

/**
 * Computes an adaptive precision magnifier viewport centered on the midpoint
 * between the actual center and the player-selected point.
 */
export function computeCenterMagnifierViewport(
  params: CenterMagnifierViewportParams,
): CenterMagnifierViewport | null {
  const { model, cssWidth, cssHeight, mode } = params;
  if (!model || !isFinitePositive(cssWidth) || !isFinitePositive(cssHeight)) {
    return null;
  }

  const dpr =
    typeof params.dpr === 'number' &&
    Number.isFinite(params.dpr) &&
    params.dpr > 0
      ? params.dpr
      : 1;
  const paddingPx =
    typeof params.paddingPx === 'number' &&
    Number.isFinite(params.paddingPx) &&
    params.paddingPx >= 0
      ? params.paddingPx
      : CENTER_MAGNIFIER_MARKER_PADDING_PX;

  const backingWidth = Math.max(1, Math.round(cssWidth * dpr));
  const backingHeight = Math.max(1, Math.round(cssHeight * dpr));
  const minCss = Math.min(cssWidth, cssHeight);

  let effectiveZoom: number;
  if (mode === 'auto') {
    if (model.isExactCenter) {
      effectiveZoom = CENTER_MAGNIFIER_EXACT_DEFAULT_ZOOM;
    } else {
      const targetPx = Math.max(
        24,
        Math.min(
          minCss * CENTER_MAGNIFIER_AUTO_TARGET_RATIO,
          minCss - paddingPx * 2,
        ),
      );
      const desiredLogicalSpan =
        (model.distance * minCss) / Math.max(1, targetPx);
      const safeSpan = Math.min(
        FIND_CENTER_LOGICAL_SIZE * 2,
        Math.max(0.5, desiredLogicalSpan),
      );
      const rawZoom = CENTER_MAGNIFIER_BASE_SPAN / safeSpan;
      effectiveZoom = Math.min(
        CENTER_MAGNIFIER_MAX_AUTO_ZOOM,
        Math.max(CENTER_MAGNIFIER_MIN_AUTO_ZOOM, rawZoom),
      );

      // Guarantee both points fit inside the safe padded box even for large axis-aligned offsets.
      const maxAxisSpan = Math.max(
        Math.abs(model.correctionX),
        Math.abs(model.correctionY),
      );
      const availableCss = Math.max(16, minCss - paddingPx * 2);
      const maxZoomForFit =
        (CENTER_MAGNIFIER_BASE_SPAN * availableCss) /
        Math.max(0.5, maxAxisSpan * minCss);
      effectiveZoom = Math.min(effectiveZoom, Math.max(CENTER_MAGNIFIER_MIN_AUTO_ZOOM, maxZoomForFit));
    }
  } else {
    effectiveZoom = mode;
  }

  const logicalSpan = CENTER_MAGNIFIER_BASE_SPAN / effectiveZoom;
  const pixelsPerLogicalUnit = minCss / logicalSpan;
  const centerX = model.isExactCenter ? model.center.x : model.midpoint.x;
  const centerY = model.isExactCenter ? model.center.y : model.midpoint.y;

  const projectedCenter = mapLogicalToCenterMagnifierCss(model.center, {
    centerX,
    centerY,
    cssWidth,
    cssHeight,
    pixelsPerLogicalUnit,
  });
  const projectedSelected = mapLogicalToCenterMagnifierCss(model.selected, {
    centerX,
    centerY,
    cssWidth,
    cssHeight,
    pixelsPerLogicalUnit,
  });

  const centerInSafeViewport = isPointInsideSafeRect(
    projectedCenter,
    cssWidth,
    cssHeight,
    paddingPx,
  );
  const selectedInSafeViewport = isPointInsideSafeRect(
    projectedSelected,
    cssWidth,
    cssHeight,
    paddingPx,
  );
  const bothPointsInSafeViewport =
    centerInSafeViewport && selectedInSafeViewport;

  const separationPx = model.isExactCenter
    ? 0
    : Math.hypot(
        projectedCenter.x - projectedSelected.x,
        projectedCenter.y - projectedSelected.y,
      );

  let visibilityStatus: CenterMagnifierVisibilityStatus;
  if (model.isExactCenter) {
    visibilityStatus = 'exact-center';
  } else if (bothPointsInSafeViewport) {
    visibilityStatus = 'visible';
  } else if (!centerInSafeViewport && !selectedInSafeViewport) {
    visibilityStatus = 'both-offscreen';
  } else if (!centerInSafeViewport) {
    visibilityStatus = 'center-offscreen';
  } else {
    visibilityStatus = 'selected-offscreen';
  }

  return Object.freeze({
    mode,
    centerX,
    centerY,
    effectiveZoom,
    logicalSpan,
    pixelsPerLogicalUnit,
    cssWidth,
    cssHeight,
    backingWidth,
    backingHeight,
    dpr,
    centerInSafeViewport,
    selectedInSafeViewport,
    bothPointsInSafeViewport,
    separationPx,
    visibilityStatus,
  });
}

/**
 * Pure geometry helper computing a triangle arrowhead pointing from `(fromX, fromY)`
 * toward `(toX, toY)`. Returns `null` for zero-length or invalid vectors.
 */
export function computeArrowheadTriangle(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  headLength: number,
  headHalfWidth: number,
): ArrowheadTriangle | null {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const len = Math.hypot(dx, dy);
  if (!Number.isFinite(len) || len <= 1e-6) {
    return null;
  }
  const ux = dx / len;
  const uy = dy / len;
  const baseX = toX - ux * headLength;
  const baseY = toY - uy * headLength;
  const perpX = -uy;
  const perpY = ux;

  return Object.freeze({
    tip: Object.freeze({ x: toX, y: toY }),
    left: Object.freeze({
      x: baseX + perpX * headHalfWidth,
      y: baseY + perpY * headHalfWidth,
    }),
    right: Object.freeze({
      x: baseX - perpX * headHalfWidth,
      y: baseY - perpY * headHalfWidth,
    }),
  });
}
