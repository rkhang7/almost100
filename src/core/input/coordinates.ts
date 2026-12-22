import type {
  CanvasBackingMetrics,
  CanvasBounds,
  CoordinateAspectMode,
  LogicalDimensions,
  MappedCoordinateResult,
  Point2D,
} from './input.types.ts';

function isPositiveFinite(value: number): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function isFiniteNum(value: number): boolean {
  return typeof value === 'number' && Number.isFinite(value);
}

function computeScaleAndOffset(
  cssWidth: number,
  cssHeight: number,
  logicalWidth: number,
  logicalHeight: number,
  aspectMode: CoordinateAspectMode,
): {
  readonly scaleX: number;
  readonly scaleY: number;
  readonly offsetX: number;
  readonly offsetY: number;
} {
  if (aspectMode === 'stretch') {
    return {
      scaleX: cssWidth / logicalWidth,
      scaleY: cssHeight / logicalHeight,
      offsetX: 0,
      offsetY: 0,
    };
  }

  const uniformScale = Math.min(
    cssWidth / logicalWidth,
    cssHeight / logicalHeight,
  );
  const renderedWidth = logicalWidth * uniformScale;
  const renderedHeight = logicalHeight * uniformScale;

  return {
    scaleX: uniformScale,
    scaleY: uniformScale,
    offsetX: (cssWidth - renderedWidth) / 2,
    offsetY: (cssHeight - renderedHeight) / 2,
  };
}

/**
 * Computes canvas backing-store dimensions and CSS-to-logical viewport metrics.
 * Safely returns zero-size metrics when CSS or logical dimensions are <= 0 or non-finite.
 */
export function computeCanvasBackingMetrics(
  cssWidth: number,
  cssHeight: number,
  dpr: number,
  logicalSize: LogicalDimensions,
  aspectMode: CoordinateAspectMode = 'contain',
): CanvasBackingMetrics {
  const validLogicalWidth = isPositiveFinite(logicalSize.width)
    ? logicalSize.width
    : 0;
  const validLogicalHeight = isPositiveFinite(logicalSize.height)
    ? logicalSize.height
    : 0;
  const validDpr = isPositiveFinite(dpr) ? dpr : 1;

  if (
    !isPositiveFinite(cssWidth) ||
    !isPositiveFinite(cssHeight) ||
    validLogicalWidth === 0 ||
    validLogicalHeight === 0
  ) {
    return {
      isZeroSize: true,
      cssWidth: 0,
      cssHeight: 0,
      dpr: validDpr,
      backingWidth: 0,
      backingHeight: 0,
      logicalWidth: validLogicalWidth,
      logicalHeight: validLogicalHeight,
      scaleX: 0,
      scaleY: 0,
      offsetX: 0,
      offsetY: 0,
      backingScaleX: 0,
      backingScaleY: 0,
    };
  }

  const backingWidth = Math.max(1, Math.round(cssWidth * validDpr));
  const backingHeight = Math.max(1, Math.round(cssHeight * validDpr));
  const backingScaleX = backingWidth / cssWidth;
  const backingScaleY = backingHeight / cssHeight;

  const { scaleX, scaleY, offsetX, offsetY } = computeScaleAndOffset(
    cssWidth,
    cssHeight,
    validLogicalWidth,
    validLogicalHeight,
    aspectMode,
  );

  return {
    isZeroSize: false,
    cssWidth,
    cssHeight,
    dpr: validDpr,
    backingWidth,
    backingHeight,
    logicalWidth: validLogicalWidth,
    logicalHeight: validLogicalHeight,
    scaleX,
    scaleY,
    offsetX,
    offsetY,
    backingScaleX,
    backingScaleY,
  };
}

/**
 * Maps a CSS pointer position relative to the canvas's top-left corner into
 * floating-point logical game coordinates.
 *
 * Out-of-bounds behavior:
 * - Coordinates outside `[0, logicalWidth] x [0, logicalHeight]` are preserved
 *   without clamping so captured drag gestures maintain exact trajectory math.
 * - `isInsideBounds` reports whether the point lies within the logical viewport,
 *   and `clampedLogicalX`/`clampedLogicalY` provide clamped alternatives.
 */
export function mapLocalPointToLogical(
  cssX: number,
  cssY: number,
  cssWidth: number,
  cssHeight: number,
  logicalSize: LogicalDimensions,
  aspectMode: CoordinateAspectMode = 'contain',
): MappedCoordinateResult {
  if (
    !isFiniteNum(cssX) ||
    !isFiniteNum(cssY) ||
    !isFiniteNum(cssWidth) ||
    !isFiniteNum(cssHeight) ||
    !isFiniteNum(logicalSize.width) ||
    !isFiniteNum(logicalSize.height)
  ) {
    return { ok: false, reason: 'invalid-input' };
  }

  if (
    cssWidth <= 0 ||
    cssHeight <= 0 ||
    logicalSize.width <= 0 ||
    logicalSize.height <= 0
  ) {
    return { ok: false, reason: 'zero-size' };
  }

  const { scaleX, scaleY, offsetX, offsetY } = computeScaleAndOffset(
    cssWidth,
    cssHeight,
    logicalSize.width,
    logicalSize.height,
    aspectMode,
  );

  const logicalX = (cssX - offsetX) / scaleX;
  const logicalY = (cssY - offsetY) / scaleY;
  const isInsideBounds =
    logicalX >= 0 &&
    logicalX <= logicalSize.width &&
    logicalY >= 0 &&
    logicalY <= logicalSize.height;

  const clampedLogicalX = Math.min(logicalSize.width, Math.max(0, logicalX));
  const clampedLogicalY = Math.min(logicalSize.height, Math.max(0, logicalY));

  return {
    ok: true,
    logicalX,
    logicalY,
    cssX,
    cssY,
    isInsideBounds,
    clampedLogicalX,
    clampedLogicalY,
  };
}

/**
 * Maps viewport client coordinates (`clientX`, `clientY`) and canvas bounding rect
 * into floating-point logical game coordinates.
 */
export function mapClientPointToLogical(
  clientX: number,
  clientY: number,
  bounds: CanvasBounds,
  logicalSize: LogicalDimensions,
  aspectMode: CoordinateAspectMode = 'contain',
): MappedCoordinateResult {
  if (
    !isFiniteNum(clientX) ||
    !isFiniteNum(clientY) ||
    !isFiniteNum(bounds.left) ||
    !isFiniteNum(bounds.top)
  ) {
    return { ok: false, reason: 'invalid-input' };
  }

  return mapLocalPointToLogical(
    clientX - bounds.left,
    clientY - bounds.top,
    bounds.width,
    bounds.height,
    logicalSize,
    aspectMode,
  );
}

/**
 * Maps logical game coordinates back into CSS local and viewport client coordinates.
 */
export function mapLogicalPointToCss(
  logicalX: number,
  logicalY: number,
  bounds: CanvasBounds,
  logicalSize: LogicalDimensions,
  aspectMode: CoordinateAspectMode = 'contain',
): Point2D | null {
  if (
    !isFiniteNum(logicalX) ||
    !isFiniteNum(logicalY) ||
    !isFiniteNum(bounds.left) ||
    !isFiniteNum(bounds.top) ||
    !isPositiveFinite(bounds.width) ||
    !isPositiveFinite(bounds.height) ||
    !isPositiveFinite(logicalSize.width) ||
    !isPositiveFinite(logicalSize.height)
  ) {
    return null;
  }

  const { scaleX, scaleY, offsetX, offsetY } = computeScaleAndOffset(
    bounds.width,
    bounds.height,
    logicalSize.width,
    logicalSize.height,
    aspectMode,
  );

  return {
    x: bounds.left + offsetX + logicalX * scaleX,
    y: bounds.top + offsetY + logicalY * scaleY,
  };
}

/**
 * Applies the logical-to-backing transform onto a 2D canvas rendering context.
 */
export function applyLogicalTransformToContext(
  ctx: {
    setTransform(
      a: number,
      b: number,
      c: number,
      d: number,
      e: number,
      f: number,
    ): void;
  },
  metrics: CanvasBackingMetrics,
): void {
  if (metrics.isZeroSize) {
    return;
  }
  ctx.setTransform(
    metrics.backingScaleX * metrics.scaleX,
    0,
    0,
    metrics.backingScaleY * metrics.scaleY,
    metrics.backingScaleX * metrics.offsetX,
    metrics.backingScaleY * metrics.offsetY,
  );
}
