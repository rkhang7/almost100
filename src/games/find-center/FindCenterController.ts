import type {
  GameController,
  GameEngineSnapshot,
  GameKeyEvent,
  GameModuleContext,
  GamePointerEvent,
  GameRenderSurface,
} from '../../core/engine/index.ts';
import type { GameResultSeed, InputType } from '../../core/results/index.ts';
import {
  selectNextFindCenterChallenge,
  type FindCenterChallenge,
  type SeedProvider,
} from './challenge.ts';
import {
  FIND_CENTER_INITIAL_KEYBOARD_AIM,
  clampLogicalPoint,
  isInsideLogicalBoard,
  type LogicalPoint,
} from './geometry.ts';
import { renderFindCenterBoard, type Canvas2DLike } from './renderer.ts';
import {
  FIND_CENTER_UNIT,
  evaluateFindCenterSelection,
  type FindCenterEvaluation,
} from './rules.ts';

export interface FindCenterControllerOptions {
  readonly seedProvider?: SeedProvider;
}

export interface PointerAimState {
  readonly logicalX: number;
  readonly logicalY: number;
  readonly cssX: number;
  readonly cssY: number;
  readonly inputType: InputType;
  readonly isInsideBounds: boolean;
}

export interface TouchMagnifierState {
  readonly active: true;
  readonly logicalX: number;
  readonly logicalY: number;
  readonly cssX: number;
  readonly cssY: number;
  readonly challenge: FindCenterChallenge;
}

export interface FindCenterUIState {
  readonly boardMessage: string | null;
  readonly isPointerDragging: boolean;
  readonly isKeyboardAiming: boolean;
  readonly keyboardAim: LogicalPoint | null;
  readonly magnifier: TouchMagnifierState | null;
  readonly lastEvaluation: FindCenterEvaluation | null;
  readonly showOverlays: boolean;
}

const ARROW_STEP_DELTAS: Readonly<Record<string, Readonly<[number, number]>>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/**
 * Framework-independent controller for `find-center` (Tìm tâm).
 *
 * Input switching policy before submission:
 * - Keyboard aiming always initializes independently at `(200, 200)` and never
 *   inherits coordinates from pointer interactions or out-of-board pointer releases.
 * - Pressing keyboard gameplay keys (`Arrow*` or `Enter`) while an active pointer
 *   drag is in progress cancels the round with `INPUT_CHANGED` so pointer-assisted
 *   keyboard submissions can never be recorded as `inputType: 'keyboard'`.
 * - Starting a pointer gesture on the canvas while keyboard aim was active cleanly
 *   discards the keyboard aim and evaluates strictly from the pointer release point.
 */
export class FindCenterController implements GameController {
  private readonly seedProvider: SeedProvider | undefined;
  private readonly uiListeners = new Set<() => void>();

  private activeRoundId: number | null = null;
  private activeChallenge: FindCenterChallenge | null = null;
  private previousChallenge: FindCenterChallenge | null = null;
  private pointerAim: PointerAimState | null = null;
  private isPointerDragging = false;
  private keyboardAim: LogicalPoint | null = null;
  private boardMessage: string | null = null;
  private lastEvaluation: FindCenterEvaluation | null = null;
  private showOverlays = true;
  private disposed = false;

  public constructor(options: FindCenterControllerOptions = {}) {
    this.seedProvider = options.seedProvider;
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

  public prepare(ctx: GameModuleContext, seed?: GameResultSeed): void {
    this.activeRoundId = ctx.roundId;
    this.pointerAim = null;
    this.isPointerDragging = false;
    this.keyboardAim = null;
    this.boardMessage = null;
    this.lastEvaluation = null;
    this.showOverlays = true;

    const challenge = selectNextFindCenterChallenge({
      seed,
      seedProvider: this.seedProvider,
      previousChallenge: this.previousChallenge,
    });
    this.activeChallenge = challenge;
    this.previousChallenge = challenge;

    this.notifyUI();
    ctx.requestRender();
  }

  public getActivePrompt(snapshot: GameEngineSnapshot): string {
    if (this.boardMessage) {
      return this.boardMessage;
    }
    if (snapshot.session.state === 'PLAYING') {
      return 'Hãy chạm hoặc kéo để chọn tâm. Thả tay để xác nhận.';
    }
    return 'Bạn có thể tìm chính xác tâm hình tròn?';
  }

  public getActiveActionLabel(_snapshot: GameEngineSnapshot): string | null {
    return null;
  }

  public getUIState(snapshot: GameEngineSnapshot): FindCenterUIState {
    const isPlaying =
      !this.disposed &&
      !snapshot.disposed &&
      snapshot.session.state === 'PLAYING' &&
      snapshot.session.roundId === this.activeRoundId;

    const magnifierActive =
      isPlaying &&
      this.isPointerDragging &&
      this.pointerAim !== null &&
      this.activeChallenge !== null &&
      (this.pointerAim.inputType === 'touch' ||
        this.pointerAim.inputType === 'pen');

    return Object.freeze({
      boardMessage: isPlaying ? this.boardMessage : null,
      isPointerDragging: isPlaying && this.isPointerDragging,
      isKeyboardAiming: isPlaying && this.keyboardAim !== null,
      keyboardAim: isPlaying ? this.keyboardAim : null,
      magnifier: magnifierActive
        ? Object.freeze({
            active: true as const,
            logicalX: this.pointerAim!.logicalX,
            logicalY: this.pointerAim!.logicalY,
            cssX: this.pointerAim!.cssX,
            cssY: this.pointerAim!.cssY,
            challenge: this.activeChallenge!,
          })
        : null,
      lastEvaluation:
        snapshot.session.state === 'COMPLETED' ? this.lastEvaluation : null,
      showOverlays: this.showOverlays,
    });
  }

  public getShowOverlays(): boolean {
    return this.showOverlays;
  }

  public setShowOverlays(show: boolean, ctx?: GameModuleContext): void {
    const next = Boolean(show);
    if (this.showOverlays === next) {
      return;
    }
    this.showOverlays = next;
    this.notifyUI();
    ctx?.requestRender();
  }

  public toggleOverlays(ctx?: GameModuleContext): boolean {
    this.showOverlays = !this.showOverlays;
    this.notifyUI();
    ctx?.requestRender();
    return this.showOverlays;
  }

  public activateKeyboardAim(ctx: GameModuleContext): boolean {
    if (this.disposed || this.activeRoundId !== ctx.roundId) {
      return false;
    }
    const snapshot = ctx.getSnapshot();
    if (
      snapshot.disposed ||
      snapshot.session.state !== 'PLAYING' ||
      snapshot.session.roundId !== ctx.roundId
    ) {
      return false;
    }
    if (this.isPointerDragging) {
      return false;
    }
    if (this.keyboardAim === null) {
      this.keyboardAim = { ...FIND_CENTER_INITIAL_KEYBOARD_AIM };
      this.boardMessage = null;
      ctx.setInputType?.('keyboard');
      this.notifyUI();
      ctx.requestRender();
    }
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
      snapshot.session.state !== 'PLAYING' ||
      snapshot.session.roundId !== ctx.roundId
    ) {
      return;
    }
    if (!isInsideLogicalBoard(event.logicalX, event.logicalY)) {
      return;
    }

    // Pointer interaction clears keyboard aim rather than mixing modalities.
    this.keyboardAim = null;
    this.boardMessage = null;
    this.isPointerDragging = true;
    this.pointerAim = {
      logicalX: event.logicalX,
      logicalY: event.logicalY,
      cssX: event.cssX,
      cssY: event.cssY,
      inputType: event.inputType,
      isInsideBounds: event.isInsideBounds,
    };

    ctx.setInputType?.(event.inputType);
    this.notifyUI();
    ctx.requestRender();
  }

  public onPointerMove(
    event: GamePointerEvent,
    ctx: GameModuleContext,
  ): void {
    if (
      this.disposed ||
      !this.isPointerDragging ||
      this.activeRoundId !== ctx.roundId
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

    this.pointerAim = {
      logicalX: event.logicalX,
      logicalY: event.logicalY,
      cssX: event.cssX,
      cssY: event.cssY,
      inputType: this.pointerAim?.inputType ?? event.inputType,
      isInsideBounds: event.isInsideBounds,
    };

    this.notifyUI();
    ctx.requestRender();
  }

  public onPointerUp(event: GamePointerEvent, ctx: GameModuleContext): void {
    if (
      this.disposed ||
      !this.isPointerDragging ||
      this.activeRoundId !== ctx.roundId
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

    const challenge = this.activeChallenge;
    const submitInputType = this.pointerAim?.inputType ?? event.inputType;

    this.isPointerDragging = false;
    this.pointerAim = null;

    if (!isInsideLogicalBoard(event.logicalX, event.logicalY)) {
      this.boardMessage =
        'Vị trí thả nằm ngoài bảng chơi. Hãy chọn một điểm bên trong khung hình vuông.';
      this.notifyUI();
      ctx.requestRender();
      return;
    }

    if (!challenge) {
      this.notifyUI();
      ctx.requestRender();
      return;
    }

    this.submitSelection(
      ctx,
      challenge,
      event.logicalX,
      event.logicalY,
      submitInputType,
    );
  }

  public onPointerCancel(
    _event: GamePointerEvent,
    ctx: GameModuleContext,
  ): void {
    if (this.disposed || this.activeRoundId !== ctx.roundId) {
      return;
    }
    this.isPointerDragging = false;
    this.pointerAim = null;
    this.keyboardAim = null;
    this.boardMessage = null;
    this.showOverlays = true;
    this.notifyUI();
    ctx.cancel('POINTER_CANCELLED');
  }

  public onKeyDown(event: GameKeyEvent, ctx: GameModuleContext): void {
    if (this.disposed || this.activeRoundId !== ctx.roundId) {
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) {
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

    const isArrow = Object.hasOwn(ARROW_STEP_DELTAS, event.key);
    const isEnter = event.key === 'Enter';
    if (!isArrow && !isEnter) {
      return;
    }

    // Block pointer-assisted keyboard submission / mid-drag modality switching
    if (this.isPointerDragging) {
      this.isPointerDragging = false;
      this.pointerAim = null;
      this.keyboardAim = null;
      this.boardMessage = null;
      this.notifyUI();
      ctx.cancel('INPUT_CHANGED');
      return;
    }

    const challenge = this.activeChallenge;
    if (!challenge) {
      return;
    }

    if (isEnter) {
      if (event.repeat || this.keyboardAim === null) {
        return;
      }
      this.submitSelection(
        ctx,
        challenge,
        this.keyboardAim.x,
        this.keyboardAim.y,
        'keyboard',
      );
      return;
    }

    const delta = ARROW_STEP_DELTAS[event.key];
    if (!delta) {
      return;
    }

    ctx.setInputType?.('keyboard');
    this.boardMessage = null;

    const current = this.keyboardAim ?? FIND_CENTER_INITIAL_KEYBOARD_AIM;
    const step = event.shiftKey ? 10 : 1;
    this.keyboardAim = clampLogicalPoint(
      current.x + delta[0] * step,
      current.y + delta[1] * step,
    );

    this.notifyUI();
    ctx.requestRender();
  }

  private submitSelection(
    ctx: GameModuleContext,
    challenge: FindCenterChallenge,
    logicalX: number,
    logicalY: number,
    inputType: InputType,
  ): boolean {
    let evaluation: FindCenterEvaluation;
    try {
      evaluation = evaluateFindCenterSelection(challenge, logicalX, logicalY);
    } catch {
      return false;
    }

    const outcome = ctx.complete({
      rawError: evaluation.rawError,
      scale: evaluation.scale,
      unit: FIND_CENTER_UNIT,
      inputType,
      summaryText: evaluation.summaryText,
      rawErrorDescription: evaluation.rawErrorDescription,
      seed: challenge.seed,
      meta: {
        centerX: evaluation.centerX,
        centerY: evaluation.centerY,
        selectedX: evaluation.selectedX,
        selectedY: evaluation.selectedY,
        radius: evaluation.radius,
        dx: evaluation.dx,
        dy: evaluation.dy,
      },
    });

    if (outcome.accepted) {
      this.boardMessage = null;
      this.lastEvaluation = evaluation;
      this.notifyUI();
      ctx.requestRender();
      return true;
    }

    return false;
  }

  public render(
    surface: GameRenderSurface,
    snapshot: GameEngineSnapshot,
  ): void {
    const ctx = surface.context as Canvas2DLike | null;
    if (!ctx) {
      return;
    }

    const state = snapshot.session.state;
    let aimPoint: LogicalPoint | null = null;
    if (state === 'PLAYING') {
      if (this.isPointerDragging && this.pointerAim !== null) {
        aimPoint = {
          x: this.pointerAim.logicalX,
          y: this.pointerAim.logicalY,
        };
      } else if (this.keyboardAim !== null) {
        aimPoint = this.keyboardAim;
      }
    }

    const completedSelection: LogicalPoint | null =
      state === 'COMPLETED' && this.lastEvaluation !== null
        ? {
            x: this.lastEvaluation.selectedX,
            y: this.lastEvaluation.selectedY,
          }
        : null;

    renderFindCenterBoard(ctx, {
      state,
      challenge: this.activeChallenge,
      aimPoint,
      completedSelection,
      isPerfect:
        state === 'COMPLETED' && snapshot.session.result?.isPerfect === true,
      showOverlays: this.showOverlays,
    });
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.activeRoundId = null;
    this.activeChallenge = null;
    this.pointerAim = null;
    this.isPointerDragging = false;
    this.keyboardAim = null;
    this.boardMessage = null;
    this.lastEvaluation = null;
    this.showOverlays = true;
    this.uiListeners.clear();
  }
}

export function createFindCenterController(
  options: FindCenterControllerOptions = {},
): FindCenterController {
  return new FindCenterController(options);
}
