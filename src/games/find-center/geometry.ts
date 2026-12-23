export const FIND_CENTER_LOGICAL_SIZE = 1000;
export const FIND_CENTER_MIN_COORD = 0;
export const FIND_CENTER_MAX_COORD = 1000;
export const FIND_CENTER_MIN_RADIUS = 200;
export const FIND_CENTER_MAX_RADIUS = 350;
export const FIND_CENTER_STROKE_WIDTH = 10;
/**
 * Edge margin in logical grid units ensuring the full circle including its
 * stroke width (10) and anti-aliased border remains safely inside [0, 1000].
 */
export const FIND_CENTER_EDGE_MARGIN = 16;
export const FIND_CENTER_ZOOM_MAX_RAW_ERROR = 15;

/**
 * Fixed initial keyboard aiming coordinates. Strictly below the minimum valid
 * circle center coordinate (200 + 16 = 216) so initial keyboard aim is always
 * independent of and never initialized directly at the hidden circle center.
 */
export const FIND_CENTER_INITIAL_KEYBOARD_AIM: Readonly<{
  x: number;
  y: number;
}> = Object.freeze({ x: 200, y: 200 });

export interface LogicalPoint {
  readonly x: number;
  readonly y: number;
}

export interface CenterBounds {
  readonly min: number;
  readonly max: number;
}

export interface MagnifierPlacementInput {
  readonly pointerCssX: number;
  readonly pointerCssY: number;
  readonly pointerLogicalX: number;
  readonly pointerLogicalY: number;
  readonly stageLeft: number;
  readonly stageTop: number;
  readonly stageWidth: number;
  readonly stageHeight: number;
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  readonly size?: number;
  readonly fingerOffset?: number;
  readonly viewportPadding?: number;
  readonly zoomFactor?: number;
}

export interface MagnifierPlacement {
  readonly leftCss: number;
  readonly topCss: number;
  readonly size: number;
  readonly zoomFactor: number;
  readonly focusLogicalX: number;
  readonly focusLogicalY: number;
}

export interface ZoomDetailViewport {
  readonly centerLogicalX: number;
  readonly centerLogicalY: number;
  readonly halfSpan: number;
  readonly dx: number;
  readonly dy: number;
}

export function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

/**
 * Checks whether coordinates lie within the inclusive [0, 1000] logical board.
 */
export function isInsideLogicalBoard(x: number, y: number): boolean {
  return (
    typeof x === 'number' &&
    typeof y === 'number' &&
    Number.isFinite(x) &&
    Number.isFinite(y) &&
    x >= FIND_CENTER_MIN_COORD &&
    x <= FIND_CENTER_MAX_COORD &&
    y >= FIND_CENTER_MIN_COORD &&
    y <= FIND_CENTER_MAX_COORD
  );
}

/**
 * Clamps a logical point into [0, 1000] x [0, 1000] (used for keyboard stepping).
 */
export function clampLogicalPoint(x: number, y: number): LogicalPoint {
  if (
    typeof x !== 'number' ||
    typeof y !== 'number' ||
    !Number.isFinite(x) ||
    !Number.isFinite(y)
  ) {
    throw new TypeError('Coordinates must be finite numbers');
  }
  return {
    x: normalizeZero(
      Math.min(FIND_CENTER_MAX_COORD, Math.max(FIND_CENTER_MIN_COORD, x)),
    ),
    y: normalizeZero(
      Math.min(FIND_CENTER_MAX_COORD, Math.max(FIND_CENTER_MIN_COORD, y)),
    ),
  };
}

/**
 * Deterministic rounding rule applied once at submission for non-negative
 * logical coordinates, normalizing -0 to +0.
 */
export function roundLogicalCoordinate(value: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError('Coordinate must be a finite number');
  }
  return normalizeZero(Math.round(value));
}

export function roundLogicalPoint(x: number, y: number): LogicalPoint {
  return {
    x: roundLogicalCoordinate(x),
    y: roundLogicalCoordinate(y),
  };
}

/**
 * Returns inclusive integer bounds for valid circle center placement given a radius.
 */
export function getValidCenterBounds(radius: number): CenterBounds {
  if (
    typeof radius !== 'number' ||
    !Number.isSafeInteger(radius) ||
    radius < FIND_CENTER_MIN_RADIUS ||
    radius > FIND_CENTER_MAX_RADIUS
  ) {
    throw new RangeError(
      `radius must be an integer in [${FIND_CENTER_MIN_RADIUS}, ${FIND_CENTER_MAX_RADIUS}]`,
    );
  }
  const min = radius + FIND_CENTER_EDGE_MARGIN;
  const max = FIND_CENTER_LOGICAL_SIZE - radius - FIND_CENTER_EDGE_MARGIN;
  return { min, max };
}

/**
 * Validates that circle geometry uses integer coordinates, radius in [200, 350],
 * and keeps the full circle inside the board with stroke margin.
 */
export function isValidCircleChallengeGeometry(
  centerX: number,
  centerY: number,
  radius: number,
): boolean {
  if (
    !Number.isSafeInteger(centerX) ||
    !Number.isSafeInteger(centerY) ||
    !Number.isSafeInteger(radius)
  ) {
    return false;
  }
  if (radius < FIND_CENTER_MIN_RADIUS || radius > FIND_CENTER_MAX_RADIUS) {
    return false;
  }
  const bounds = getValidCenterBounds(radius);
  return (
    centerX >= bounds.min &&
    centerX <= bounds.max &&
    centerY >= bounds.min &&
    centerY <= bounds.max
  );
}

/**
 * Computes touch magnifier screen placement away from the finger and clamped
 * within viewport boundaries without altering logical aiming coordinates.
 */
export function computeMagnifierPlacement(
  input: MagnifierPlacementInput,
): MagnifierPlacement {
  const {
    pointerCssX,
    pointerCssY,
    pointerLogicalX,
    pointerLogicalY,
    stageLeft,
    stageTop,
    stageWidth,
    stageHeight,
    viewportWidth,
    viewportHeight,
  } = input;

  const padding = input.viewportPadding ?? 8;
  const rawSize = input.size ?? Math.min(124, Math.max(88, stageWidth * 0.28));
  const maxAllowedSize = Math.max(
    72,
    Math.min(viewportWidth - padding * 2, viewportHeight - padding * 2),
  );
  const size = Math.round(Math.min(rawSize, maxAllowedSize));
  const fingerOffset = input.fingerOffset ?? 44;
  const zoomFactor = input.zoomFactor ?? 2.6;

  // Center horizontally above pointer in viewport coordinates
  const pointerViewportX = stageLeft + pointerCssX;
  const pointerViewportY = stageTop + pointerCssY;

  let viewportLeft = pointerViewportX - size / 2;
  let viewportTop = pointerViewportY - fingerOffset - size;

  // Flip below the finger when near the top viewport or stage edge
  const minViewportTop = Math.max(padding, stageTop - size * 0.25);
  if (viewportTop < minViewportTop) {
    viewportTop = pointerViewportY + fingerOffset;
  }

  // Clamp inside viewport boundaries
  const maxViewportLeft = Math.max(padding, viewportWidth - size - padding);
  const maxViewportTop = Math.max(padding, viewportHeight - size - padding);

  viewportLeft = Math.min(maxViewportLeft, Math.max(padding, viewportLeft));
  viewportTop = Math.min(maxViewportTop, Math.max(padding, viewportTop));

  // Keep within reasonable stage height if viewport is much taller
  const maxStageRelativeTop = Math.max(-size * 0.25, stageHeight - size * 0.75);
  const stageRelativeTop = Math.min(
    maxStageRelativeTop,
    viewportTop - stageTop,
  );
  const clampedViewportTop = Math.min(
    maxViewportTop,
    Math.max(padding, stageTop + stageRelativeTop),
  );

  return {
    leftCss: Math.round(viewportLeft - stageLeft),
    topCss: Math.round(clampedViewportTop - stageTop),
    size,
    zoomFactor,
    focusLogicalX: pointerLogicalX,
    focusLogicalY: pointerLogicalY,
  };
}

/**
 * Computes a square 1:1 magnified viewport enclosing both true center and
 * player selection while preserving the exact relative direction and dx:dy ratio.
 */
export function computeZoomDetailViewport(
  centerX: number,
  centerY: number,
  selectedX: number,
  selectedY: number,
): ZoomDetailViewport {
  const dx = normalizeZero(selectedX - centerX);
  const dy = normalizeZero(selectedY - centerY);
  const maxAxis = Math.max(Math.abs(dx), Math.abs(dy), 1);
  const halfSpan = Math.max(4, Math.ceil(maxAxis * 1.45) + 1);

  return {
    centerLogicalX: (centerX + selectedX) / 2,
    centerLogicalY: (centerY + selectedY) / 2,
    halfSpan,
    dx,
    dy,
  };
}
