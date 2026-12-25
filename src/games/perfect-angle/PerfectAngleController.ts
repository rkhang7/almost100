import type {
  GameController,
  GameEngineSnapshot,
  GameKeyEvent,
  GameModuleContext,
  GamePointerEvent,
  GameRenderSurface,
} from '../../core/engine/index.ts';
import type { GameResultSeed } from '../../core/results/index.ts';
import {
  generatePerfectAngleChallenge,
  type PerfectAngleChallenge,
} from './challenge.ts';
import { getPerfectAngleFeedback } from './feedback.ts';
import { renderPerfectAngleSurface } from './renderer.ts';
import {
  evaluatePerfectAnglePoint,
  evaluatePerfectAngleSelection,
  formatTenthsDeg,
  normalizeAngle360,
  PERFECT_ANGLE_MIN_RADIUS,
  type PerfectAngleEvaluationValid,
} from './rules.ts';

export interface PerfectAngleUIState {
  readonly boardMessage: string | null;
  readonly isDragging: boolean;
  readonly showOverlays: boolean;
  readonly challenge: PerfectAngleChallenge | null;
  readonly lastEvaluation: PerfectAngleEvaluationValid | null;
}

export interface PerfectAngleController extends GameController {
  getUIState(snapshot: GameEngineSnapshot): PerfectAngleUIState;
  subscribeUI(listener: () => void): () => void;
  toggleOverlays(ctx: GameModuleContext): void;
}

export function createPerfectAngleController(): PerfectAngleController {
  const uiListeners = new Set<() => void>();

  let challenge: PerfectAngleChallenge | null = null;
  let selectedRayAngleDeg = 0;
  let isDragging = false;
  let showOverlays = true;
  let boardMessage: string | null = null;
  let lastEvaluation: PerfectAngleEvaluationValid | null = null;

  const notifyUI = () => {
    for (const listener of Array.from(uiListeners)) {
      listener();
    }
  };

  const resetRound = (seed?: GameResultSeed) => {
    challenge = generatePerfectAngleChallenge(seed);
    // Start second ray at an offset away from the target angle
    selectedRayAngleDeg = normalizeAngle360(
      challenge.referenceAngleDeg + challenge.direction * 45,
    );
    isDragging = false;
    showOverlays = true;
    boardMessage = null;
    lastEvaluation = null;
  };

  const commitEvaluation = (
    evaluation: PerfectAngleEvaluationValid,
    inputType: 'mouse' | 'touch' | 'pen' | 'keyboard',
    ctx: GameModuleContext,
  ) => {
    if (!challenge) return;
    lastEvaluation = evaluation;
    boardMessage = null;
    const feedback = getPerfectAngleFeedback(
      evaluation.rawError,
      evaluation.isTooSmall,
    );

    ctx.complete({
      rawError: evaluation.rawError,
      scale: evaluation.scale,
      inputType,
      summaryText: feedback,
      rawErrorDescription: `Bạn chọn ${formatTenthsDeg(evaluation.selectedTenths)} · Mục tiêu ${formatTenthsDeg(evaluation.targetTenths)} (lệch ${formatTenthsDeg(evaluation.rawError)})`,
      seed: challenge.seed,
      meta: {
        targetTenths: evaluation.targetTenths,
        selectedTenths: evaluation.selectedTenths,
        isTooSmall: evaluation.isTooSmall,
        isTooLarge: evaluation.isTooLarge,
      },
    });
    notifyUI();
    ctx.requestRender();
  };

  return {
    prepare(ctx: GameModuleContext, seed?: GameResultSeed): void {
      resetRound(seed);
      ctx.start();
      notifyUI();
      ctx.requestRender();
    },

    render(surface: GameRenderSurface, snapshot: GameEngineSnapshot): void {
      if (!challenge) return;
      renderPerfectAngleSurface(surface, {
        challenge,
        selectedRayAngleDeg,
        isCompleted: snapshot.session.state === 'COMPLETED',
        showOverlays,
        evaluation: lastEvaluation,
      });
    },

    getActivePrompt(): string {
      if (!challenge) return 'Xoay tia thứ hai để tạo góc chính xác.';
      return `Xoay tia màu vàng để tạo góc ${challenge.targetDegrees}° so với tia cố định.`;
    },

    onPointerDown(event: GamePointerEvent, ctx: GameModuleContext): void {
      if (!challenge || !event.isInsideBounds) return;
      const dx = event.logicalX - challenge.vertexX;
      const dy = event.logicalY - challenge.vertexY;
      if (Math.hypot(dx, dy) < PERFECT_ANGLE_MIN_RADIUS) {
        boardMessage = 'Hãy kéo ra xa khỏi đỉnh góc.';
        notifyUI();
        ctx.requestRender();
        return;
      }
      isDragging = true;
      boardMessage = null;
      selectedRayAngleDeg = normalizeAngle360(
        (Math.atan2(dy, dx) * 180) / Math.PI,
      );
      ctx.setInputType?.(event.inputType);
      notifyUI();
      ctx.requestRender();
    },

    onPointerMove(event: GamePointerEvent, ctx: GameModuleContext): void {
      if (!challenge || !isDragging) return;
      const dx = event.logicalX - challenge.vertexX;
      const dy = event.logicalY - challenge.vertexY;
      if (Math.hypot(dx, dy) < PERFECT_ANGLE_MIN_RADIUS) return;
      selectedRayAngleDeg = normalizeAngle360(
        (Math.atan2(dy, dx) * 180) / Math.PI,
      );
      ctx.requestRender();
    },

    onPointerUp(event: GamePointerEvent, ctx: GameModuleContext): void {
      if (!challenge || !isDragging) return;
      isDragging = false;
      const evalResult = evaluatePerfectAnglePoint(
        challenge.targetDegrees,
        challenge.referenceAngleDeg,
        challenge.vertexX,
        challenge.vertexY,
        event.logicalX,
        event.logicalY,
      );
      if (!evalResult.valid) {
        boardMessage = 'Hãy kéo ra xa khỏi đỉnh góc.';
        notifyUI();
        ctx.requestRender();
        return;
      }
      selectedRayAngleDeg = normalizeAngle360(
        (Math.atan2(
          event.logicalY - challenge.vertexY,
          event.logicalX - challenge.vertexX,
        ) *
          180) /
          Math.PI,
      );
      const inputType = event.inputType === 'unknown' ? 'mouse' : event.inputType;
      commitEvaluation(evalResult, inputType, ctx);
    },

    onPointerCancel(_event: GamePointerEvent, ctx: GameModuleContext): void {
      isDragging = false;
      ctx.cancel('POINTER_CANCELLED');
      notifyUI();
      ctx.requestRender();
    },

    onKeyDown(event: GameKeyEvent, ctx: GameModuleContext): void {
      if (!challenge) return;
      if (event.key === 'Enter') {
        const evalResult = evaluatePerfectAngleSelection(
          challenge.targetDegrees,
          challenge.referenceAngleDeg,
          selectedRayAngleDeg,
        );
        if (evalResult.valid) {
          commitEvaluation(evalResult, 'keyboard', ctx);
        }
        return;
      }

      const step = event.shiftKey ? 1.0 : 0.1;
      if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
        selectedRayAngleDeg = normalizeAngle360(selectedRayAngleDeg + step);
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
        selectedRayAngleDeg = normalizeAngle360(selectedRayAngleDeg - step);
      } else {
        return;
      }

      ctx.setInputType?.('keyboard');
      boardMessage = null;
      notifyUI();
      ctx.requestRender();
    },

    getUIState(): PerfectAngleUIState {
      return {
        boardMessage,
        isDragging,
        showOverlays,
        challenge,
        lastEvaluation,
      };
    },

    subscribeUI(listener: () => void): () => void {
      uiListeners.add(listener);
      return () => {
        uiListeners.delete(listener);
      };
    },

    toggleOverlays(ctx: GameModuleContext): void {
      showOverlays = !showOverlays;
      notifyUI();
      ctx.requestRender();
    },

    dispose(): void {
      uiListeners.clear();
    },
  };
}
