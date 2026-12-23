import type { InputType } from '../results/index.ts';
import { mapClientPointToLogical } from './coordinates.ts';
import type {
  CoordinateAspectMode,
  InputAdapterHandlers,
  InputAdapterOptions,
  InputPointerData,
  LogicalDimensions,
} from './input.types.ts';

const EDITABLE_TAG_NAMES = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

/**
 * Normalizes a DOM PointerEvent `pointerType` string to the canonical `InputType` union.
 */
export function normalizePointerInputType(pointerType: string): InputType {
  if (pointerType === 'mouse' || pointerType === 'touch' || pointerType === 'pen') {
    return pointerType;
  }
  return 'unknown';
}

/**
 * Checks whether an event target belongs to an editable form control or contentEditable region
 * so gameplay shortcuts do not hijack typing.
 */
export function isEditableEventTarget(target: EventTarget | null): boolean {
  if (target === null || typeof target !== 'object') {
    return false;
  }

  const element = target as {
    tagName?: unknown;
    isContentEditable?: unknown;
    contentEditable?: unknown;
    closest?: unknown;
  };

  if (typeof element.tagName === 'string') {
    if (EDITABLE_TAG_NAMES.has(element.tagName.toUpperCase())) {
      return true;
    }
  }

  if (element.isContentEditable === true) {
    return true;
  }

  if (
    element.contentEditable === 'true' ||
    element.contentEditable === ''
  ) {
    return true;
  }

  if (typeof element.closest === 'function') {
    try {
      const editableAncestor = (element.closest as (sel: string) => unknown)(
        'input, textarea, select, [contenteditable="true"], [contenteditable=""]',
      );
      if (editableAncestor !== null && editableAncestor !== undefined) {
        return true;
      }
    } catch {
      // Ignore non-DOM mock targets without full selector support.
    }
  }

  return false;
}

export interface AttachedInputSession {
  releaseActivePointer(): void;
  updateLogicalSize(size: LogicalDimensions, aspectMode?: CoordinateAspectMode): void;
  detach(): void;
}

/**
 * Shared browser input adapter handling single-active-pointer tracking,
 * safe pointer capture/release, pointer cancellation, lost pointer capture,
 * and keyboard shortcuts with editable-target and repeat guards.
 */
export function attachCanvasInputAdapter(
  element: HTMLElement,
  handlers: InputAdapterHandlers,
  options: InputAdapterOptions,
): AttachedInputSession {
  let logicalSize: LogicalDimensions = options.logicalSize;
  let aspectMode: CoordinateAspectMode = options.aspectMode ?? 'contain';
  const ignoreRepeatKeys = options.ignoreRepeatKeys !== false;
  const repeatAllowedKeys = new Set(options.repeatAllowedKeys ?? []);
  const capturePointer = options.capturePointer !== false;
  const useCoalescedEvents = options.useCoalescedEvents === true;
  const keyboardTarget =
    options.keyboardTarget !== undefined
      ? options.keyboardTarget
      : typeof window !== 'undefined'
        ? window
        : null;
  const preventDefaultKeys = new Set(options.preventDefaultKeys ?? []);
  const shouldHandleKeyDown = options.shouldHandleKeyDown;

  let activePointerId: number | null = null;
  let activeInputType: InputType = 'unknown';
  let detached = false;

  const releaseActivePointer = (): void => {
    const pointerId = activePointerId;
    activePointerId = null;
    activeInputType = 'unknown';
    if (pointerId === null) {
      return;
    }
    try {
      if (
        typeof element.hasPointerCapture === 'function' &&
        element.hasPointerCapture(pointerId)
      ) {
        element.releasePointerCapture(pointerId);
      }
    } catch {
      // Ignore capture release errors on detached or synthetic elements.
    }
  };

  const mapPointerEvent = (event: PointerEvent): InputPointerData | null => {
    const rect = element.getBoundingClientRect();
    const mapped = mapClientPointToLogical(
      event.clientX,
      event.clientY,
      rect,
      logicalSize,
      aspectMode,
    );
    if (!mapped.ok) {
      return null;
    }
    return {
      logicalX: mapped.logicalX,
      logicalY: mapped.logicalY,
      cssX: mapped.cssX,
      cssY: mapped.cssY,
      inputType: normalizePointerInputType(event.pointerType),
      pointerId: event.pointerId,
      isInsideBounds: mapped.isInsideBounds,
    };
  };

  const onPointerDown = (event: Event): void => {
    if (detached) {
      return;
    }
    const pointerEvent = event as PointerEvent;
    if (!pointerEvent.isPrimary) {
      return;
    }
    if (activePointerId !== null) {
      return;
    }
    if (
      pointerEvent.pointerType === 'mouse' &&
      typeof pointerEvent.button === 'number' &&
      pointerEvent.button !== 0
    ) {
      return;
    }

    const mapped = mapPointerEvent(pointerEvent);
    if (mapped === null) {
      return;
    }

    activePointerId = pointerEvent.pointerId;
    activeInputType = mapped.inputType;

    if (capturePointer && typeof element.setPointerCapture === 'function') {
      try {
        element.setPointerCapture(pointerEvent.pointerId);
      } catch {
        // Ignore synthetic pointer events that cannot be captured.
      }
    }

    handlers.onPointerDown?.(mapped);
  };

  const onPointerMove = (event: Event): void => {
    if (detached || activePointerId === null) {
      return;
    }
    const pointerEvent = event as PointerEvent;
    if (pointerEvent.pointerId !== activePointerId) {
      return;
    }
    if (
      useCoalescedEvents &&
      typeof pointerEvent.getCoalescedEvents === 'function'
    ) {
      let coalesced: readonly PointerEvent[] = [];
      try {
        coalesced = pointerEvent.getCoalescedEvents();
      } catch {
        coalesced = [];
      }
      if (Array.isArray(coalesced) && coalesced.length > 0) {
        let emitted = false;
        for (const subEvent of coalesced) {
          if (detached || activePointerId === null) {
            return;
          }
          if (
            subEvent.pointerId !== undefined &&
            subEvent.pointerId !== activePointerId
          ) {
            continue;
          }
          const mappedSub = mapPointerEvent(subEvent);
          if (mappedSub !== null) {
            emitted = true;
            handlers.onPointerMove?.(mappedSub);
          }
        }
        if (emitted) {
          return;
        }
      }
    }
    const mapped = mapPointerEvent(pointerEvent);
    if (mapped === null) {
      return;
    }
    handlers.onPointerMove?.(mapped);
  };

  const onPointerUp = (event: Event): void => {
    if (detached || activePointerId === null) {
      return;
    }
    const pointerEvent = event as PointerEvent;
    if (pointerEvent.pointerId !== activePointerId) {
      return;
    }
    const mapped = mapPointerEvent(pointerEvent);
    releaseActivePointer();
    if (mapped !== null) {
      handlers.onPointerUp?.(mapped);
    }
  };

  const onPointerCancel = (event: Event): void => {
    if (detached || activePointerId === null) {
      return;
    }
    const pointerEvent = event as PointerEvent;
    if (pointerEvent.pointerId !== activePointerId) {
      return;
    }
    const pointerId = activePointerId;
    const inputType = activeInputType;
    releaseActivePointer();
    handlers.onPointerCancel?.({
      pointerId,
      inputType,
      reason: 'pointercancel',
    });
  };

  const onLostPointerCapture = (event: Event): void => {
    if (detached || activePointerId === null) {
      return;
    }
    const pointerEvent = event as PointerEvent;
    if (pointerEvent.pointerId !== activePointerId) {
      return;
    }
    const pointerId = activePointerId;
    const inputType = activeInputType;
    activePointerId = null;
    activeInputType = 'unknown';
    handlers.onPointerCancel?.({
      pointerId,
      inputType,
      reason: 'lostpointercapture',
    });
  };

  const onKeyDown = (event: Event): void => {
    if (detached) {
      return;
    }
    const keyEvent = event as KeyboardEvent;
    if (isEditableEventTarget(keyEvent.target)) {
      return;
    }
    if (shouldHandleKeyDown && !shouldHandleKeyDown(keyEvent)) {
      return;
    }
    if (
      ignoreRepeatKeys &&
      keyEvent.repeat &&
      !repeatAllowedKeys.has(keyEvent.key)
    ) {
      return;
    }
    if (
      preventDefaultKeys.has(keyEvent.key) &&
      !keyEvent.ctrlKey &&
      !keyEvent.metaKey &&
      !keyEvent.altKey
    ) {
      keyEvent.preventDefault();
    }
    handlers.onKeyDown?.({
      key: keyEvent.key,
      code: keyEvent.code,
      repeat: keyEvent.repeat,
      shiftKey: keyEvent.shiftKey,
      altKey: keyEvent.altKey,
      ctrlKey: keyEvent.ctrlKey,
      metaKey: keyEvent.metaKey,
    });
  };

  element.addEventListener('pointerdown', onPointerDown);
  element.addEventListener('pointermove', onPointerMove);
  element.addEventListener('pointerup', onPointerUp);
  element.addEventListener('pointercancel', onPointerCancel);
  element.addEventListener('lostpointercapture', onLostPointerCapture);

  if (keyboardTarget !== null && handlers.onKeyDown) {
    keyboardTarget.addEventListener('keydown', onKeyDown);
  }

  return {
    releaseActivePointer,
    updateLogicalSize(size: LogicalDimensions, nextAspectMode?: CoordinateAspectMode): void {
      logicalSize = size;
      if (nextAspectMode !== undefined) {
        aspectMode = nextAspectMode;
      }
    },
    detach(): void {
      if (detached) {
        return;
      }
      detached = true;
      releaseActivePointer();
      element.removeEventListener('pointerdown', onPointerDown);
      element.removeEventListener('pointermove', onPointerMove);
      element.removeEventListener('pointerup', onPointerUp);
      element.removeEventListener('pointercancel', onPointerCancel);
      element.removeEventListener('lostpointercapture', onLostPointerCapture);
      if (keyboardTarget !== null && handlers.onKeyDown) {
        keyboardTarget.removeEventListener('keydown', onKeyDown);
      }
    },
  };
}
