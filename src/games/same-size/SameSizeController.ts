import {
  createSystemClock,
  type GameClock,
  type GameController,
  type GameEngineSnapshot,
  type GameModuleContext,
  type GameRenderSurface,
} from '../../core/engine/index.ts';
import type { GameResultSeed, InputType } from '../../core/results/index.ts';
import {
  SAME_SIZE_MEMORIZE_DURATION_MS,
  generateSameSizeChallenge,
  type SameSizeChallenge,
} from './challenge.ts';
import { SAME_SIZE_UNIT } from './definition.ts';
import { getSameSizeFeedback } from './feedback.ts';
import { renderSameSizeSurface } from './renderer.ts';
import {
  clampLogicalRadius,
  evaluateSameSize,
  isMemorizePhaseElapsed,
  isValidLogicalRadius,
  type SameSizeEvaluation,
  type SameSizePhase,
} from './rules.ts';

export interface SameSizeUIState {
  readonly phase: SameSizePhase;
  /** Exposes ONLY the seed & initialRadius (never targetRadius while active). */
  readonly seed: string | null;
  readonly selectedRadius: number;
  readonly lastEvaluation: SameSizeEvaluation | null;
  readonly showOverlay: boolean;
  readonly cancelMessage: string | null;
}

export interface SameSizeControllerOptions {
  readonly clock?: GameClock;
}

export interface SameSizeController extends GameController {
  startRound(ctx: GameModuleContext, inputType?: InputType): void;
  setSelectedRadius(
    ctx: GameModuleContext,
    radius: number,
    inputType?: InputType,
  ): void;
  stepRadius(
    ctx: GameModuleContext,
    delta: number,
    inputType?: InputType,
  ): void;
  confirm(ctx: GameModuleContext, inputType?: InputType): void;
  cancelForResize(ctx: GameModuleContext): void;
  toggleOverlay(ctx: GameModuleContext): void;
  getUIState(snapshot: GameEngineSnapshot): SameSizeUIState;
  subscribeUI(listener: () => void): () => void;
}

export function createSameSizeController(
  options: SameSizeControllerOptions = {},
): SameSizeController {
  const clock = options.clock ?? createSystemClock();

  let challenge: SameSizeChallenge | null = null;
  let phase: SameSizePhase = 'READY';
  let memorizeStartMs: number | null = null;
  let selectedRadius = 200;
  let lastEvaluation: SameSizeEvaluation | null = null;
  let showOverlay = true;
  let cancelMessage: string | null = null;
  let hasFinishedOrCancelled = false;

  let rafId: number | null = null;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  let activeCtx: GameModuleContext | null = null;

  const uiListeners = new Set<() => void>();
  const notifyUI = (): void => {
    for (const listener of uiListeners) {
      listener();
    }
  };

  const stopTimers = (): void => {
    if (rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafId);
    }
    rafId = null;
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
  };

  const checkMemorizeTransition = (nowMs: number): void => {
    if (phase !== 'MEMORIZING' || memorizeStartMs === null || hasFinishedOrCancelled) {
      return;
    }
    const elapsed = nowMs - memorizeStartMs;
    if (isMemorizePhaseElapsed(elapsed)) {
      phase = 'ADJUSTING';
      stopTimers();
      activeCtx?.requestRender();
      notifyUI();
    }
  };

  const tick = (): void => {
    if (phase !== 'MEMORIZING' || hasFinishedOrCancelled) {
      stopTimers();
      return;
    }
    checkMemorizeTransition(clock.now());
    if (phase === 'MEMORIZING' && typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(tick);
    }
  };

  const startMemorizeTimers = (): void => {
    stopTimers();
    if (typeof setTimeout === 'function') {
      timeoutId = setTimeout(() => {
        timeoutId = null;
        checkMemorizeTransition(clock.now());
      }, SAME_SIZE_MEMORIZE_DURATION_MS);
    }
    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(tick);
    }
  };

  const resetRound = (ctx: GameModuleContext, seed?: GameResultSeed): void => {
    stopTimers();
    activeCtx = ctx;
    challenge = generateSameSizeChallenge(seed);
    phase = 'READY';
    memorizeStartMs = null;
    selectedRadius = challenge.initialRadius;
    lastEvaluation = null;
    showOverlay = true;
    cancelMessage = null;
    hasFinishedOrCancelled = false;
    ctx.requestRender();
    notifyUI();
  };

  return {
    prepare(ctx: GameModuleContext, seed?: GameResultSeed): void {
      resetRound(ctx, seed);
    },

    render(surface: GameRenderSurface, snapshot: GameEngineSnapshot): void {
      if (!challenge) return;
      if (snapshot.session.state === 'CANCELLED' && phase !== 'CANCELLED') {
        phase = 'CANCELLED';
        stopTimers();
      }
      renderSameSizeSurface(surface, {
        phase,
        // Never pass targetRadius during ADJUSTING (defense in depth)
        targetRadius: phase === 'ADJUSTING' ? 0 : challenge.targetRadius,
        selectedRadius,
        evaluation: lastEvaluation,
        showOverlay: phase === 'COMPLETED' ? showOverlay : false,
      });
    },

    startRound(ctx: GameModuleContext, inputType?: InputType): void {
      activeCtx = ctx;
      if (!challenge || phase !== 'READY' || hasFinishedOrCancelled) {
        return;
      }
      if (inputType) {
        ctx.setInputType?.(inputType);
      }
      if (!ctx.start()) {
        return;
      }
      memorizeStartMs = clock.now();
      phase = 'MEMORIZING';
      cancelMessage = null;
      lastEvaluation = null;
      ctx.requestRender();
      startMemorizeTimers();
      notifyUI();
    },

    setSelectedRadius(
      ctx: GameModuleContext,
      radius: number,
      inputType?: InputType,
    ): void {
      activeCtx = ctx;
      checkMemorizeTransition(clock.now());
      if (phase !== 'ADJUSTING' || hasFinishedOrCancelled) {
        return;
      }
      if (!isValidLogicalRadius(radius)) {
        return;
      }
      if (inputType) {
        ctx.setInputType?.(inputType);
      }
      selectedRadius = radius;
      ctx.requestRender();
      notifyUI();
    },

    stepRadius(
      ctx: GameModuleContext,
      delta: number,
      inputType?: InputType,
    ): void {
      activeCtx = ctx;
      checkMemorizeTransition(clock.now());
      if (phase !== 'ADJUSTING' || hasFinishedOrCancelled) {
        return;
      }
      if (!Number.isFinite(delta)) return;
      if (inputType) {
        ctx.setInputType?.(inputType);
      }
      selectedRadius = clampLogicalRadius(selectedRadius + delta);
      ctx.requestRender();
      notifyUI();
    },

    confirm(ctx: GameModuleContext, inputType?: InputType): void {
      activeCtx = ctx;
      if (!challenge || hasFinishedOrCancelled) {
        return;
      }
      checkMemorizeTransition(clock.now());
      if (phase !== 'ADJUSTING') {
        return;
      }
      if (ctx.getSnapshot().session.state !== 'PLAYING') {
        return;
      }

      hasFinishedOrCancelled = true;
      stopTimers();

      const resolvedInput =
        inputType ??
        (ctx.getSnapshot().session.inputType === 'unknown'
          ? 'mouse'
          : ctx.getSnapshot().session.inputType);

      const evaluation = evaluateSameSize(challenge.targetRadius, selectedRadius);
      lastEvaluation = evaluation;
      phase = 'COMPLETED';
      showOverlay = true;
      ctx.requestRender();

      ctx.complete({
        rawError: evaluation.rawError,
        scale: evaluation.scale,
        unit: SAME_SIZE_UNIT,
        inputType: resolvedInput,
        summaryText: getSameSizeFeedback(evaluation.signedDiff),
        rawErrorDescription: evaluation.isPerfect
          ? 'Sai số bán kính: 0 đơn vị'
          : `Sai số bán kính: ${evaluation.rawError} đơn vị`,
        seed: challenge.seed,
        meta: {
          targetRadius: evaluation.targetRadius,
          selectedRadius: evaluation.selectedRadius,
          signedDiff: evaluation.signedDiff,
        },
      });
      notifyUI();
    },

    cancelForResize(ctx: GameModuleContext): void {
      activeCtx = ctx;
      if (
        hasFinishedOrCancelled ||
        (phase !== 'MEMORIZING' && phase !== 'ADJUSTING')
      ) {
        return;
      }
      hasFinishedOrCancelled = true;
      phase = 'CANCELLED';
      cancelMessage =
        'Kích thước vùng vẽ đã thay đổi trong khi chơi. Lượt chơi đã bị hủy để giữ công bằng.';
      stopTimers();
      ctx.cancel('USER_CANCELLED');
      ctx.requestRender();
      notifyUI();
    },

    toggleOverlay(ctx: GameModuleContext): void {
      if (phase !== 'COMPLETED') return;
      showOverlay = !showOverlay;
      ctx.requestRender();
      notifyUI();
    },

    getUIState(snapshot: GameEngineSnapshot): SameSizeUIState {
      const effectivePhase: SameSizePhase =
        snapshot.session.state === 'CANCELLED' ? 'CANCELLED' : phase;
      return {
        phase: effectivePhase,
        seed: challenge?.seed ?? null,
        selectedRadius,
        lastEvaluation: effectivePhase === 'COMPLETED' ? lastEvaluation : null,
        showOverlay,
        cancelMessage,
      };
    },

    subscribeUI(listener: () => void): () => void {
      uiListeners.add(listener);
      return () => {
        uiListeners.delete(listener);
      };
    },

    getActivePrompt(): string {
      if (phase === 'MEMORIZING') {
        return 'Ghi nhớ thật kỹ kích thước hình tròn mẫu...';
      }
      if (phase === 'ADJUSTING') {
        return 'Kéo thanh chỉnh để tạo lại hình tròn bằng đúng kích thước mẫu.';
      }
      return 'Xem hình tròn mẫu trong 2 giây rồi chỉnh lại đúng kích thước từ trí nhớ.';
    },

    getActiveActionLabel(snapshot: GameEngineSnapshot): string | null {
      if (snapshot.session.state === 'READY') {
        return 'Bắt đầu';
      }
      if (phase === 'ADJUSTING' && snapshot.session.state === 'PLAYING') {
        return 'Xác nhận kích thước';
      }
      return null;
    },

    dispose(): void {
      stopTimers();
      activeCtx = null;
      uiListeners.clear();
    },
  };
}
