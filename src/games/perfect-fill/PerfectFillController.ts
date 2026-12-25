import type {
  GameController,
  GameEngineSnapshot,
  GameModuleContext,
  GameRenderSurface,
} from '../../core/engine/index.ts';
import type { GameResultSeed, InputType } from '../../core/results/index.ts';
import {
  formatVolumePercent,
  generatePerfectFillChallenge,
  type PerfectFillChallenge,
} from './challenge.ts';
import {
  formatPercentagePointDiff,
  getPerfectFillFeedback,
} from './feedback.ts';
import { renderPerfectFillCanvas } from './renderer.ts';
import {
  PERFECT_FILL_FULL_DURATION_MS,
  computeFilledUnits,
  evaluatePerfectFill,
  type PerfectFillEvaluation,
} from './rules.ts';
import { getVesselProfileById, type VesselProfile } from './vessels.ts';

export interface PerfectFillUIState {
  readonly challenge: PerfectFillChallenge | null;
  readonly vessel: VesselProfile | null;
  readonly isFilling: boolean;
  readonly lastEvaluation: PerfectFillEvaluation | null;
  readonly cancelMessage: string | null;
}

export interface PerfectFillController extends GameController {
  startFilling(
    ctx: GameModuleContext,
    inputType: InputType,
    eventTimestampMs?: number,
  ): void;
  stopFilling(
    ctx: GameModuleContext,
    eventTimestampMs?: number,
  ): void;
  getUIState(snapshot: GameEngineSnapshot): PerfectFillUIState;
  subscribeUI(listener: () => void): () => void;
}

export function createPerfectFillController(): PerfectFillController {
  let activeChallenge: PerfectFillChallenge | null = null;
  let activeVessel: VesselProfile | null = null;
  let fillStartMs: number | null = null;
  let isFilling = false;
  let hasFinished = false;
  let lastEvaluation: PerfectFillEvaluation | null = null;
  let cancelMessage: string | null = null;
  let currentDisplayedUnits = 0;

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

  const drawFrame = (): void => {
    activeCtx?.requestRender();
  };

  const finalizeRound = (
    ctx: GameModuleContext,
    endTimestampMs: number,
  ): void => {
    if (hasFinished || !activeChallenge || fillStartMs === null) {
      return;
    }
    hasFinished = true;
    isFilling = false;
    stopRaf();

    const elapsedMs = Math.max(0, endTimestampMs - fillStartMs);
    const evaluation = evaluatePerfectFill(activeChallenge.targetUnits, elapsedMs);
    lastEvaluation = evaluation;
    currentDisplayedUnits = evaluation.filledUnits;
    drawFrame();

    const directionLabel = evaluation.isPerfect
      ? 'chính xác'
      : evaluation.signedErrorUnits < 0
        ? `thiếu ${formatPercentagePointDiff(evaluation.rawErrorUnits)}`
        : `dư ${formatPercentagePointDiff(evaluation.rawErrorUnits)}`;

    ctx.complete({
      rawError: evaluation.rawErrorUnits,
      scale: evaluation.scaleUnits,
      inputType: ctx.getSnapshot().session.inputType,
      summaryText: getPerfectFillFeedback(
        evaluation.signedErrorUnits,
        evaluation.filledUnits,
        evaluation.targetUnits,
      ),
    });
    notifyUI();
  };

  const tick = (nowMs: number): void => {
    if (!isFilling || fillStartMs === null || !activeChallenge || !activeCtx) {
      stopRaf();
      return;
    }
    const elapsedMs = Math.max(0, nowMs - fillStartMs);
    currentDisplayedUnits = computeFilledUnits(elapsedMs);
    drawFrame();

    if (elapsedMs >= PERFECT_FILL_FULL_DURATION_MS) {
      finalizeRound(activeCtx, fillStartMs + PERFECT_FILL_FULL_DURATION_MS);
      return;
    }

    rafId = requestAnimationFrame(tick);
  };

  const startRaf = (): void => {
    if (typeof requestAnimationFrame !== 'function') return;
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
    activeChallenge = generatePerfectFillChallenge(deriveSeed(ctx, seed));
    activeVessel = getVesselProfileById(activeChallenge.vesselId);
    fillStartMs = null;
    isFilling = false;
    hasFinished = false;
    lastEvaluation = null;
    cancelMessage = null;
    currentDisplayedUnits = 0;
    stopRaf();
    drawFrame();
    notifyUI();
  };

  return {
    prepare(ctx: GameModuleContext, seed?: GameResultSeed): void {
      resetRound(ctx, seed);
    },

    render(surface: GameRenderSurface, _snapshot: GameEngineSnapshot): void {
      if (!activeChallenge || !activeVessel) return;
      const ctx2d = surface.context as CanvasRenderingContext2D | null;
      if (!ctx2d) return;
      renderPerfectFillCanvas(ctx2d, {
        vessel: activeVessel,
        filledUnits: currentDisplayedUnits,
        targetUnits: activeChallenge.targetUnits,
        showTargetLine: lastEvaluation !== null,
        isFilling,
      });
    },

    dispose(): void {
      stopRaf();
      activeCtx = null;
      uiListeners.clear();
    },

    startFilling(
      ctx: GameModuleContext,
      inputType: InputType,
      eventTimestampMs?: number,
    ): void {
      activeCtx = ctx;
      const snapshot = ctx.getSnapshot();
      if (snapshot.session.state !== 'READY' || isFilling || hasFinished) {
        return;
      }
      fillStartMs = eventTimestampMs ?? now();
      currentDisplayedUnits = 0;
      isFilling = true;
      hasFinished = false;
      lastEvaluation = null;
      cancelMessage = null;
      ctx.setInputType?.(inputType);
      ctx.start();
      drawFrame();
      startRaf();
      notifyUI();
    },

    stopFilling(
      ctx: GameModuleContext,
      eventTimestampMs?: number,
    ): void {
      activeCtx = ctx;
      if (!isFilling || hasFinished) {
        return;
      }
      const ts = eventTimestampMs ?? now();
      finalizeRound(ctx, ts);
    },

    getUIState(_snapshot: GameEngineSnapshot): PerfectFillUIState {
      return {
        challenge: activeChallenge,
        vessel: activeVessel,
        isFilling,
        lastEvaluation,
        cancelMessage,
      };
    },

    subscribeUI(listener: () => void): () => void {
      uiListeners.add(listener);
      return () => {
        uiListeners.delete(listener);
      };
    },

    getActivePrompt(_snapshot: GameEngineSnapshot): string {
      if (!activeChallenge) {
        return 'Nhấn giữ để đổ nước vào bình và thả đúng lúc.';
      }
      return `Hãy đổ đầy ${formatVolumePercent(activeChallenge.targetUnits)} thể tích bình.`;
    },

    getActiveActionLabel(snapshot: GameEngineSnapshot): string {
      return snapshot.session.state === 'PLAYING'
        ? 'Đang đổ... Thả để dừng'
        : 'Nhấn giữ để đổ';
    },
  };
}
