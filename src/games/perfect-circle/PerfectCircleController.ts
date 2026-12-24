import type {
  GameController,
  GameEngineSnapshot,
  GameModuleContext,
  GamePointerEvent,
  GameRenderSurface,
} from '../../core/engine/index.ts';
import type { InputType } from '../../core/results/index.ts';
import { getInvalidStrokeMessage } from './feedback.ts';
import {
  PERFECT_CIRCLE_MAX_RADIUS,
  PERFECT_CIRCLE_MAX_SAMPLES,
  PERFECT_CIRCLE_MIN_RADIUS,
  computeDistance,
  isInsideBoard,
  normalizeZero,
  type StrokePoint,
} from './geometry.ts';
import { renderPerfectCircleBoard, type Canvas2DLike } from './renderer.ts';
import {
  PERFECT_CIRCLE_UNIT,
  evaluatePerfectCircleStroke,
  type PerfectCircleEvaluation,
} from './rules.ts';
import type { InvalidStrokeReason } from './validation.ts';

export interface PerfectCircleUIState {
  readonly isDrawing: boolean;
  readonly lastInvalidReason: InvalidStrokeReason | null;
  readonly lastEvaluation: PerfectCircleEvaluation | null;
  readonly showOverlays: boolean;
}

export interface PerfectCircleControllerOptions {
  readonly onInvalidStroke?: (
    reason: InvalidStrokeReason,
    inputType: InputType,
  ) => void;
}

/**
 * Framework-independent controller for `perfect-circle` (Vẽ vòng tròn).
 *
 * Key guarantees:
 * - Supports mouse, touch, and pen only (no keyboard drawing substitute).
 * - Preserves full floating-point coordinates without integer quantization.
 * - Deduplicates consecutive duplicate samples during capture and finalization.
 * - Rejects gestures exceeding `PERFECT_CIRCLE_MAX_SAMPLES` without truncating.
 * - Clears stroke buffers cleanly on retry, cancel, invalid stroke, and dispose.
 * - Never saves invalid or cancelled attempts.
 * - Never modifies previously measured coordinates on resize.
 */
export class PerfectCircleController implements GameController {
  private readonly onInvalidStroke?: (
    reason: InvalidStrokeReason,
    inputType: InputType,
  ) => void;
  private readonly uiListeners = new Set<() => void>();

  private activeRoundId: number | null = null;
  private activePointerId: number | null = null;
  private activeInputType: InputType = 'mouse';
  private strokePoints: StrokePoint[] = [];
  private isDrawing = false;
  private sampleOverflow = false;
  private lastInvalidReason: InvalidStrokeReason | null = null;
  private lastEvaluation: PerfectCircleEvaluation | null = null;
  private showOverlays = true;
  private lastRenderContext: GameModuleContext | null = null;
  private disposed = false;

  public constructor(options: PerfectCircleControllerOptions = {}) {
    this.onInvalidStroke = options.onInvalidStroke;
  }

  public subscribeUI(listener: () => void): () => void {
    if (this.disposed) {
      return () => {};
    }
    this.uiListeners.add(listener);
    return () => {
      this.uiListeners.delete(listener);
    };
  }

  private notifyUI(): void {
    if (this.disposed) {
      return;
    }
    for (const listener of Array.from(this.uiListeners)) {
      if (this.disposed) {
        break;
      }
      listener();
    }
  }

  private clearActiveStrokeBuffer(): void {
    this.strokePoints = [];
    this.activePointerId = null;
    this.isDrawing = false;
    this.sampleOverflow = false;
  }

  public prepare(ctx: GameModuleContext): void {
    this.activeRoundId = ctx.roundId;
    this.lastRenderContext = ctx;
    this.clearActiveStrokeBuffer();
    this.lastInvalidReason = null;
    this.lastEvaluation = null;
    this.showOverlays = true;
    this.notifyUI();
    ctx.requestRender();
  }

  public getShowOverlays(): boolean {
    return this.showOverlays;
  }

  public setShowOverlays(visible: boolean): void {
    if (this.disposed || this.showOverlays === visible) {
      return;
    }
    this.showOverlays = visible;
    this.notifyUI();
    this.lastRenderContext?.requestRender();
  }

  public toggleOverlays(): boolean {
    if (this.disposed) {
      return this.showOverlays;
    }
    this.showOverlays = !this.showOverlays;
    this.notifyUI();
    this.lastRenderContext?.requestRender();
    return this.showOverlays;
  }

  public getActivePrompt(snapshot: GameEngineSnapshot): string {
    if (snapshot.session.state === 'PLAYING') {
      return 'Giữ nét vẽ quanh chấm giữa rồi thả tay.';
    }
    return 'Nhấn giữ và vẽ một vòng quanh chấm giữa. Thả tay để xem kết quả.';
  }

  public getActiveActionLabel(_snapshot: GameEngineSnapshot): string | null {
    return null;
  }

  public getUIState(snapshot: GameEngineSnapshot): PerfectCircleUIState {
    const isCompleted =
      !this.disposed &&
      !snapshot.disposed &&
      snapshot.session.state === 'COMPLETED';
    const isReady =
      !this.disposed && !snapshot.disposed && snapshot.session.state === 'READY';

    return Object.freeze({
      isDrawing: !this.disposed && this.isDrawing && snapshot.session.state === 'PLAYING',
      lastInvalidReason: isReady ? this.lastInvalidReason : null,
      lastEvaluation: isCompleted ? this.lastEvaluation : null,
      showOverlays: isCompleted ? this.showOverlays : false,
    });
  }

  private rejectStroke(
    ctx: GameModuleContext,
    reason: InvalidStrokeReason,
    inputType: InputType,
  ): void {
    this.clearActiveStrokeBuffer();
    this.lastInvalidReason = reason;
    this.lastEvaluation = null;
    this.onInvalidStroke?.(reason, inputType);

    const message = getInvalidStrokeMessage(reason);
    const snapshot = ctx.getSnapshot();
    if (snapshot.session.state === 'PLAYING') {
      if (ctx.invalidateToReady(message)) {
        this.activeRoundId = ctx.getSnapshot().session.roundId;
      }
      this.notifyUI();
      ctx.requestRender();
    } else {
      this.notifyUI();
      ctx.requestRender();
    }
  }

  private appendSample(x: number, y: number): boolean {
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      return false;
    }
    const nx = normalizeZero(x);
    const ny = normalizeZero(y);
    const len = this.strokePoints.length;
    if (len > 0) {
      const prev = this.strokePoints[len - 1];
      if (prev.x === nx && prev.y === ny) {
        return true;
      }
    }
    if (len >= PERFECT_CIRCLE_MAX_SAMPLES) {
      this.sampleOverflow = true;
      return false;
    }
    this.strokePoints.push({ x: nx, y: ny });
    return true;
  }

  public onPointerDown(
    event: GamePointerEvent,
    ctx: GameModuleContext,
  ): void {
    if (this.disposed || this.activeRoundId !== ctx.roundId) {
      return;
    }
    const snapshot = ctx.getSnapshot();
    if (
      snapshot.disposed ||
      snapshot.session.state !== 'READY' ||
      snapshot.session.roundId !== ctx.roundId
    ) {
      return;
    }
    if (this.isDrawing) {
      return;
    }

    const inputType: InputType =
      event.inputType === 'mouse' ||
      event.inputType === 'touch' ||
      event.inputType === 'pen'
        ? event.inputType
        : 'mouse';

    // Validate starting point location & radius before committing stroke
    if (!Number.isFinite(event.logicalX) || !Number.isFinite(event.logicalY)) {
      this.rejectStroke(ctx, 'INVALID_COORDINATE', inputType);
      return;
    }
    if (!isInsideBoard(event.logicalX, event.logicalY)) {
      this.rejectStroke(ctx, 'OUTSIDE_BOARD', inputType);
      return;
    }

    const startRadius = computeDistance(
      { x: event.logicalX, y: event.logicalY },
      { x: 500, y: 500 },
    );
    if (startRadius === 0) {
      this.rejectStroke(ctx, 'CENTER_CROSSING', inputType);
      return;
    }
    if (startRadius < PERFECT_CIRCLE_MIN_RADIUS) {
      this.rejectStroke(ctx, 'RADIUS_TOO_SMALL', inputType);
      return;
    }
    if (startRadius > PERFECT_CIRCLE_MAX_RADIUS) {
      this.rejectStroke(ctx, 'RADIUS_TOO_LARGE', inputType);
      return;
    }

    ctx.setInputType?.(inputType);
    if (!ctx.start()) {
      return;
    }

    this.lastInvalidReason = null;
    this.lastEvaluation = null;
    this.activePointerId = event.pointerId;
    this.activeInputType = inputType;
    this.isDrawing = true;
    this.sampleOverflow = false;
    this.strokePoints = [
      { x: normalizeZero(event.logicalX), y: normalizeZero(event.logicalY) },
    ];

    this.notifyUI();
    ctx.requestRender();
  }

  public onPointerMove(
    event: GamePointerEvent,
    ctx: GameModuleContext,
  ): void {
    if (
      this.disposed ||
      !this.isDrawing ||
      this.activeRoundId !== ctx.roundId ||
      this.activePointerId !== event.pointerId
    ) {
      return;
    }
    const snapshot = ctx.getSnapshot();
    if (
      snapshot.disposed ||
      snapshot.session.state !== 'PLAYING' ||
      snapshot.session.roundId !== ctx.roundId
    ) {
      return;
    }

    if (!Number.isFinite(event.logicalX) || !Number.isFinite(event.logicalY)) {
      this.rejectStroke(ctx, 'INVALID_COORDINATE', this.activeInputType);
      return;
    }

    const ok = this.appendSample(event.logicalX, event.logicalY);
    if (!ok && this.sampleOverflow) {
      this.rejectStroke(ctx, 'MAX_SAMPLES_EXCEEDED', this.activeInputType);
      return;
    }

    ctx.requestRender();
  }

  public onPointerUp(event: GamePointerEvent, ctx: GameModuleContext): void {
    if (
      this.disposed ||
      !this.isDrawing ||
      this.activeRoundId !== ctx.roundId ||
      this.activePointerId !== event.pointerId
    ) {
      return;
    }
    const snapshot = ctx.getSnapshot();
    if (
      snapshot.disposed ||
      snapshot.session.state !== 'PLAYING' ||
      snapshot.session.roundId !== ctx.roundId
    ) {
      return;
    }

    const inputType = this.activeInputType;

    // Append final measured endpoint (deduplicated if identical to previous sample)
    if (!Number.isFinite(event.logicalX) || !Number.isFinite(event.logicalY)) {
      this.rejectStroke(ctx, 'INVALID_COORDINATE', inputType);
      return;
    }

    const ok = this.appendSample(event.logicalX, event.logicalY);
    if (!ok && this.sampleOverflow) {
      this.rejectStroke(ctx, 'MAX_SAMPLES_EXCEEDED', inputType);
      return;
    }

    const capturedPoints = this.strokePoints;
    this.clearActiveStrokeBuffer();

    const outcome = evaluatePerfectCircleStroke(capturedPoints);
    if (!outcome.valid) {
      this.rejectStroke(ctx, outcome.reason, inputType);
      return;
    }

    const { evaluation } = outcome;
    const result = ctx.complete({
      rawError: evaluation.rawError,
      scale: evaluation.scale,
      unit: PERFECT_CIRCLE_UNIT,
      inputType,
      summaryText: evaluation.summaryText,
      meta: {
        radius: evaluation.meta.radius,
        rmsError: evaluation.meta.rmsError,
        closureGap: evaluation.meta.closureGap,
        maxDeviation: evaluation.meta.maxDeviation,
        signedMaxDeviation: evaluation.meta.signedMaxDeviation,
        occupiedBins: evaluation.meta.occupiedBins,
        sampleCount: evaluation.meta.sampleCount,
        netAngleDegrees: evaluation.meta.netAngleDegrees,
        totalAngularMovementDegrees: evaluation.meta.totalAngularMovementDegrees,
      },
    });

    if (result.accepted) {
      this.lastRenderContext = ctx;
      this.lastInvalidReason = null;
      this.lastEvaluation = evaluation;
      this.notifyUI();
      ctx.requestRender();
    } else {
      ctx.requestRender();
    }
  }

  public onPointerCancel(
    _event: GamePointerEvent,
    ctx: GameModuleContext,
  ): void {
    if (this.disposed || this.activeRoundId !== ctx.roundId) {
      return;
    }
    this.clearActiveStrokeBuffer();
    this.lastInvalidReason = null;
    this.lastEvaluation = null;
    this.notifyUI();
    ctx.cancel('POINTER_CANCELLED');
  }

  public render(
    surface: GameRenderSurface,
    snapshot: GameEngineSnapshot,
  ): void {
    const ctx = surface.context as Canvas2DLike | null;
    if (!ctx) {
      return;
    }

    renderPerfectCircleBoard(ctx, {
      state: snapshot.session.state,
      activeStroke: this.strokePoints,
      evaluation:
        snapshot.session.state === 'COMPLETED' ? this.lastEvaluation : null,
      showOverlays:
        snapshot.session.state === 'COMPLETED' ? this.showOverlays : false,
    });
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.activeRoundId = null;
    this.lastRenderContext = null;
    this.clearActiveStrokeBuffer();
    this.lastInvalidReason = null;
    this.lastEvaluation = null;
    this.showOverlays = true;
    this.uiListeners.clear();
  }
}

export function createPerfectCircleController(
  options: PerfectCircleControllerOptions = {},
): PerfectCircleController {
  return new PerfectCircleController(options);
}
