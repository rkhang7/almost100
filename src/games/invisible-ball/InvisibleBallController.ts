import type {
  GameController,
  GameEngineSnapshot,
  GameModuleContext,
  GameRenderSurface,
} from '../../core/engine/index.ts';
import type { GameResultSeed, InputType } from '../../core/results/index.ts';
import {
  generateInvisibleBallChallenge,
  type InvisibleBallChallenge,
} from './challenge.ts';
import {
  formatHiddenTimingMs,
  getInvisibleBallFeedback,
} from './feedback.ts';
import { renderInvisibleBallCanvas } from './renderer.ts';
import {
  evaluateInvisibleBallInput,
  getMotionPhase,
  getOcclusionTimestampMs,
  type InvisibleBallEvaluation,
  type InvisibleBallPhase,
} from './rules.ts';

export interface InvisibleBallUIState {
  readonly phase: InvisibleBallPhase;
  readonly challenge: InvisibleBallChallenge | null;
  readonly lastEvaluation: InvisibleBallEvaluation | null;
  readonly revealHidden: boolean;
  readonly isReplaying: boolean;
  readonly earlyCancelMessage: string | null;
}

export interface InvisibleBallController extends GameController {
  handleInputTrigger(
    ctx: GameModuleContext,
    inputType: InputType,
    eventTimestampMs?: number,
  ): void;
  startReplay(ctx: GameModuleContext): void;
  toggleReveal(ctx: GameModuleContext): void;
  getUIState(snapshot: GameEngineSnapshot): InvisibleBallUIState;
  subscribeUI(listener: () => void): () => void;
}

export function createInvisibleBallController(): InvisibleBallController {
  let activeChallenge: InvisibleBallChallenge | null = null;
  let phase: InvisibleBallPhase = 'READY';
  let startTimestampMs: number | null = null;
  let lastEvaluation: InvisibleBallEvaluation | null = null;
  let revealHidden = false;
  let earlyCancelMessage: string | null = null;
  let hasCompletedOrCancelled = false;

  let isReplaying = false;
  let replayStartMs = 0;
  let replayElapsedMs = 0;

  let rafId: number | null = null;
  let activeCtx: GameModuleContext | null = null;

  const uiListeners = new Set<() => void>();
  const notifyUI = (): void => {
    for (const listener of uiListeners) {
      listener();
    }
  };

  const stopRaf = (): void => {
    if (rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafId);
    }
    rafId = null;
  };

  const drawFrame = (_nowMs: number): void => {
    activeCtx?.requestRender();
  };

  const tick = (nowMs: number): void => {
    if (!activeChallenge) {
      stopRaf();
      return;
    }

    if (phase === 'VISIBLE_MOTION' || phase === 'OCCLUDED_MOTION') {
      if (startTimestampMs !== null && activeCtx) {
        const elapsed = Math.max(0, nowMs - startTimestampMs);
        const nextMotionPhase = getMotionPhase(activeChallenge, elapsed);
        if (nextMotionPhase !== phase) {
          phase = nextMotionPhase;
          notifyUI();
        }
        const timeoutAtMs =
          activeChallenge.visibleDurationMs +
          activeChallenge.targetHiddenMs +
          activeChallenge.timeoutAfterTargetMs;
        if (elapsed >= timeoutAtMs && !hasCompletedOrCancelled) {
          hasCompletedOrCancelled = true;
          phase = 'CANCELLED';
          earlyCancelMessage = 'Hết thời gian chờ. Lượt chơi đã bị hủy và không lưu điểm.';
          stopRaf();
          activeCtx.cancel('USER_CANCELLED');
          notifyUI();
          return;
        }
      }
      drawFrame(nowMs);
      rafId = requestAnimationFrame(tick);
      return;
    }

    if (isReplaying && lastEvaluation !== null) {
      replayElapsedMs = Math.max(0, nowMs - replayStartMs);
      drawFrame(nowMs);
      if (replayElapsedMs >= lastEvaluation.elapsedFromStartMs) {
        isReplaying = false;
        notifyUI();
        stopRaf();
        return;
      }
      rafId = requestAnimationFrame(tick);
      return;
    }

    drawFrame(nowMs);
    stopRaf();
  };

  const startRaf = (): void => {
    if (typeof requestAnimationFrame !== 'function') {
      return;
    }
    if (rafId === null) {
      rafId = requestAnimationFrame(tick);
    }
  };

  const now = (): number =>
    typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? performance.now()
      : Date.now();

  const deriveSeed = (ctx: GameModuleContext, seed?: GameResultSeed): number => {
    if (typeof seed === 'string' && seed.length > 0) {
      let hash = 2166136261;
      for (let i = 0; i < seed.length; i += 1) {
        hash ^= seed.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
      }
      return hash >>> 0;
    }
    return (ctx.roundId * 2654435761) >>> 0;
  };

  const resetRound = (ctx: GameModuleContext, seed?: GameResultSeed): void => {
    activeCtx = ctx;
    activeChallenge = generateInvisibleBallChallenge(deriveSeed(ctx, seed));
    phase = 'READY';
    startTimestampMs = null;
    lastEvaluation = null;
    revealHidden = false;
    earlyCancelMessage = null;
    hasCompletedOrCancelled = false;
    isReplaying = false;
    replayElapsedMs = 0;
    stopRaf();
    drawFrame(now());
    notifyUI();
  };

  const startBall = (ctx: GameModuleContext, inputType: InputType): void => {
    activeCtx = ctx;
    if (!activeChallenge) {
      activeChallenge = generateInvisibleBallChallenge(deriveSeed(ctx));
    }
    startTimestampMs = now();
    phase = 'VISIBLE_MOTION';
    lastEvaluation = null;
    revealHidden = false;
    earlyCancelMessage = null;
    hasCompletedOrCancelled = false;
    isReplaying = false;
    ctx.setInputType?.(inputType);
    ctx.start();
    drawFrame(startTimestampMs);
    startRaf();
    notifyUI();
  };

  return {
    prepare(ctx: GameModuleContext, seed?: GameResultSeed): void {
      resetRound(ctx, seed);
    },

    render(surface: GameRenderSurface, _snapshot: GameEngineSnapshot): void {
      if (!activeChallenge) {
        return;
      }
      const elapsed =
        startTimestampMs !== null ? Math.max(0, now() - startTimestampMs) : 0;
      const ctx2d = surface.context as CanvasRenderingContext2D | null;
      if (!ctx2d) return;
      renderInvisibleBallCanvas(ctx2d, {
        challenge: activeChallenge,
        phase,
        elapsedFromStartMs: elapsed,
        evaluation: lastEvaluation,
        revealHidden: phase === 'COMPLETED' ? revealHidden : false,
        isReplaying,
        replayElapsedMs,
      });
    },

    dispose(): void {
      stopRaf();
      activeCtx = null;
      uiListeners.clear();
    },

    handleInputTrigger(
      ctx: GameModuleContext,
      inputType: InputType,
      eventTimestampMs?: number,
    ): void {
      activeCtx = ctx;
      const snapshot = ctx.getSnapshot();
      const ts = eventTimestampMs ?? now();

      if (snapshot.session.state === 'READY') {
        startBall(ctx, inputType);
        return;
      }

      if (snapshot.session.state !== 'PLAYING' || hasCompletedOrCancelled) {
        return;
      }

      if (!activeChallenge || startTimestampMs === null) {
        return;
      }

      // Check input modality change
      const currentInput = snapshot.session.inputType;
      if (currentInput !== 'unknown' && currentInput !== inputType) {
        hasCompletedOrCancelled = true;
        phase = 'CANCELLED';
        stopRaf();
        ctx.cancel('INPUT_CHANGED');
        notifyUI();
        return;
      }

      const occlusionTs = getOcclusionTimestampMs(startTimestampMs, activeChallenge);
      const timeoutAtMs =
        startTimestampMs +
        activeChallenge.visibleDurationMs +
        activeChallenge.targetHiddenMs +
        activeChallenge.timeoutAfterTargetMs;
      if (ts >= timeoutAtMs) {
        hasCompletedOrCancelled = true;
        phase = 'CANCELLED';
        earlyCancelMessage =
          'Hết thời gian chờ. Lượt chơi đã bị hủy và không lưu điểm.';
        stopRaf();
        ctx.cancel('USER_CANCELLED');
        notifyUI();
        return;
      }
      if (ts < occlusionTs) {
        hasCompletedOrCancelled = true;
        phase = 'CANCELLED';
        earlyCancelMessage =
          'Bạn đã nhấn trước khi bóng đi vào vùng che. Hãy đợi bóng khuất rồi mới nhấn!';
        stopRaf();
        ctx.cancel('USER_CANCELLED');
        notifyUI();
        return;
      }

      hasCompletedOrCancelled = true;
      const evaluation = evaluateInvisibleBallInput(
        activeChallenge,
        startTimestampMs,
        ts,
      );
      lastEvaluation = evaluation;
      phase = 'COMPLETED';
      revealHidden = true;
      stopRaf();
      drawFrame(ts);

      const directionLabel = evaluation.isPerfect
        ? 'chính xác'
        : evaluation.signedErrorMs < 0
          ? `sớm ${formatHiddenTimingMs(evaluation.rawErrorMs)}`
          : `muộn ${formatHiddenTimingMs(evaluation.rawErrorMs)}`;

      ctx.complete({
        rawError: evaluation.rawErrorMs,
        scale: evaluation.scaleMs,
        inputType,
        summaryText: getInvisibleBallFeedback(
          evaluation.signedErrorMs,
          evaluation.targetHiddenMs,
        ),
      });
      notifyUI();
    },

    startReplay(_ctx: GameModuleContext): void {
      if (phase !== 'COMPLETED' || !lastEvaluation || !activeChallenge) {
        return;
      }
      isReplaying = true;
      revealHidden = true;
      replayStartMs = now();
      replayElapsedMs = 0;
      startRaf();
      notifyUI();
    },

    toggleReveal(_ctx: GameModuleContext): void {
      if (phase !== 'COMPLETED') {
        return;
      }
      revealHidden = !revealHidden;
      drawFrame(now());
      notifyUI();
    },

    getUIState(_snapshot: GameEngineSnapshot): InvisibleBallUIState {
      return {
        phase,
        challenge: activeChallenge,
        lastEvaluation,
        revealHidden,
        isReplaying,
        earlyCancelMessage,
      };
    },

    subscribeUI(listener: () => void): () => void {
      uiListeners.add(listener);
      return () => {
        uiListeners.delete(listener);
      };
    },

    getActivePrompt(snapshot: GameEngineSnapshot): string {
      if (snapshot.session.state === 'READY') {
        return 'Bóng sẽ lăn ngang rồi đi vào vùng che. Nhấn dừng khi tâm bóng chạm vạch đích.';
      }
      return phase === 'OCCLUDED_MOTION'
        ? 'Bóng đang sau màn che — nhấn ngay khi tâm bóng chạm vạch!'
        : 'Quan sát kỹ tốc độ của quả bóng...';
    },

    getActiveActionLabel(snapshot: GameEngineSnapshot): string {
      if (snapshot.session.state === 'READY') {
        return 'Bắt đầu';
      }
      return 'Dừng bóng';
    },
  };
}
