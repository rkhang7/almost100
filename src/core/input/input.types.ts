import type { InputType } from '../results/index.ts';

export interface Point2D {
  readonly x: number;
  readonly y: number;
}

export interface CanvasBounds {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface LogicalDimensions {
  readonly width: number;
  readonly height: number;
}

export type CoordinateAspectMode = 'contain' | 'stretch';

export interface CanvasBackingMetrics {
  readonly isZeroSize: boolean;
  readonly cssWidth: number;
  readonly cssHeight: number;
  readonly dpr: number;
  readonly backingWidth: number;
  readonly backingHeight: number;
  readonly logicalWidth: number;
  readonly logicalHeight: number;
  readonly scaleX: number;
  readonly scaleY: number;
  readonly offsetX: number;
  readonly offsetY: number;
  readonly backingScaleX: number;
  readonly backingScaleY: number;
}

export type MappedCoordinateResult =
  | {
      readonly ok: true;
      readonly logicalX: number;
      readonly logicalY: number;
      readonly cssX: number;
      readonly cssY: number;
      readonly isInsideBounds: boolean;
      readonly clampedLogicalX: number;
      readonly clampedLogicalY: number;
    }
  | {
      readonly ok: false;
      readonly reason: 'zero-size' | 'invalid-input';
    };

export interface InputPointerData {
  readonly logicalX: number;
  readonly logicalY: number;
  readonly cssX: number;
  readonly cssY: number;
  readonly inputType: InputType;
  readonly pointerId: number;
  readonly isInsideBounds: boolean;
}

export interface InputPointerCancelData {
  readonly pointerId: number;
  readonly inputType: InputType;
  readonly reason: 'pointercancel' | 'lostpointercapture';
}

export interface InputKeyData {
  readonly key: string;
  readonly code: string;
  readonly repeat: boolean;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
}

export interface InputAdapterHandlers {
  onPointerDown?(event: InputPointerData): void;
  onPointerMove?(event: InputPointerData): void;
  onPointerUp?(event: InputPointerData): void;
  onPointerCancel?(event: InputPointerCancelData): void;
  onKeyDown?(event: InputKeyData): void;
}

export interface InputAdapterOptions {
  readonly logicalSize: LogicalDimensions;
  readonly aspectMode?: CoordinateAspectMode;
  readonly ignoreRepeatKeys?: boolean;
  readonly repeatAllowedKeys?: readonly string[];
  readonly capturePointer?: boolean;
  readonly useCoalescedEvents?: boolean;
  readonly keyboardTarget?: EventTarget | null;
  readonly preventDefaultKeys?: readonly string[];
  readonly shouldHandleKeyDown?: (event: KeyboardEvent) => boolean;
}
