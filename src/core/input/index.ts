export {
  applyLogicalTransformToContext,
  computeCanvasBackingMetrics,
  mapClientPointToLogical,
  mapLocalPointToLogical,
  mapLogicalPointToCss,
} from './coordinates.ts';
export {
  attachCanvasInputAdapter,
  isEditableEventTarget,
  normalizePointerInputType,
} from './InputAdapter.ts';
export type { AttachedInputSession } from './InputAdapter.ts';
export type {
  CanvasBackingMetrics,
  CanvasBounds,
  CoordinateAspectMode,
  InputAdapterHandlers,
  InputAdapterOptions,
  InputKeyData,
  InputPointerCancelData,
  InputPointerData,
  LogicalDimensions,
  MappedCoordinateResult,
  Point2D,
} from './input.types.ts';
