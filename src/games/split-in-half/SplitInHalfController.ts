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
  generateSplitInHalfChallenge,
  type SplitInHalfChallenge,
} from './challenge.ts';
import { formatAreaPercent, getSplitInHalfFeedback } from './feedback.ts';
import type { Point2D } from './geometry.ts';
import { renderSplitInHalfSurface } from './renderer.ts';
import {
  evaluateSplitInHalfCut,
  getSplitCutRejectMessage,
  type SplitInHalfEvaluationValid,
} from './rules.ts';

export interface SplitInHalfUIState {
  readonly boardMessage: string | null;
  readonly isDragging: boolean;
  readonly isKeyboardActive: boolean;
  readonly activeHandle: 0 | 1;
  readonly showOverlays: boolean;
  readonly lastEvaluation: SplitInHalfEvaluationValid | null;
  readonly challenge: SplitInHalfChallenge | null;
}

export interface SplitInHalfController extends GameController {
  getUIState(snapshot: GameEngineSnapshot): SplitInHalfUIState;
  subscribeUI(listener: () => void): () => void;
  toggleOverlays(ctx: GameModuleContext): void;
  activateKeyboardMode(ctx: GameModuleContext): void;
}

function clampCoord(v: number): number {
  return Math.max(20, Math.min(980, Math.round(v)));
}

export function createSplitInHalfController(): SplitInHalfController {
  const uiListeners = new Set<() => void>();

  let challenge: SplitInHalfChallenge | null = null;
  let dragStart: Point2D | null = null;
  let dragEnd: Point2D | null = null;
  let isDragging = false;
  let isKeyboardActive = false;
  let activeHandle: 0 | 1 = 0;
  let showOverlays = true;
  let boardMessage: string | null = null;
  let lastEvaluation: SplitInHalfEvaluationValid | null = null;

  const notifyUI = () => {
    for (const listener of Array.from(uiListeners)) {
      listener();
    }
  };

  const resetRoundVisuals = () => {
    dragStart = null;
    dragEnd = null;
    isDragging = false;
    isKeyboardActive = false;
    activeHandle = 0;
    showOverlays = true;
    boardMessage = null;
    lastEvaluation = null;
  };

  const submitCut = (
    p1: Point2D,
    p2: Point2D,
    inputType: 'mouse' | 'touch' | 'pen' | 'keyboard',
    ctx: GameModuleContext,
  ) => {
    if (!challenge) return;
    const evaluation = evaluateSplitInHalfCut(challenge.vertices, p1, p2);
    if (!evaluation.valid) {
      boardMessage = getSplitCutRejectMessage(evaluation.reason);
      notifyUI();
      ctx.requestRender();
      return;
    }

    lastEvaluation = evaluation;
    boardMessage = null;
    const feedback = getSplitInHalfFeedback(
      evaluation.isExactEqual,
      evaluation.diffPercent,
    );
    const pctA = formatAreaPercent(evaluation.percentA);
    const pctB = formatAreaPercent(evaluation.percentB);

    ctx.complete({
      rawError: evaluation.rawError,
      scale: evaluation.scale,
      inputType,
      summaryText: feedback,
      rawErrorDescription: `Hai phần: ${pctA} / ${pctB} (lệch ${evaluation.diffPercent.toFixed(2).replace('.', ',')}%)`,
      seed: challenge.seed,
      meta: {
        family: challenge.family,
        percentA: Number(evaluation.percentA.toFixed(4)),
        percentB: Number(evaluation.percentB.toFixed(4)),
        diffPercent: Number(evaluation.diffPercent.toFixed(4)),
        isExactEqual: evaluation.isExactEqual,
      },
    });
    notifyUI();
    ctx.requestRender();
  };

  return {
    prepare(ctx: GameModuleContext, seed?: GameResultSeed): void {
      resetRoundVisuals();
      challenge = generateSplitInHalfChallenge(seed);
      ctx.start();
      notifyUI();
      ctx.requestRender();
    },

    render(surface: GameRenderSurface, snapshot: GameEngineSnapshot): void {
      if (!challenge) return;
      renderSplitInHalfSurface(surface, {
        vertices: challenge.vertices,
        previewStart: dragStart,
        previewEnd: dragEnd,
        evaluation: lastEvaluation,
        showOverlays,
        isCompleted: snapshot.session.state === 'COMPLETED',
        isKeyboardActive,
        activeHandle,
      });
    },

    getActivePrompt(): string {
      return 'Kéo một đường thẳng cắt đôi đa giác thành hai phần có diện tích bằng nhau.';
    },

    onPointerDown(event: GamePointerEvent, ctx: GameModuleContext): void {
      if (!event.isInsideBounds) return;
      isKeyboardActive = false;
      isDragging = true;
      boardMessage = null;
      const pt = { x: Math.round(event.logicalX), y: Math.round(event.logicalY) };
      dragStart = pt;
      dragEnd = pt;
      ctx.setInputType?.(event.inputType);
      notifyUI();
      ctx.requestRender();
    },

    onPointerMove(event: GamePointerEvent, ctx: GameModuleContext): void {
      if (!isDragging || !dragStart) return;
      dragEnd = { x: Math.round(event.logicalX), y: Math.round(event.logicalY) };
      ctx.requestRender();
    },

    onPointerUp(event: GamePointerEvent, ctx: GameModuleContext): void {
      if (!isDragging || !dragStart) return;
      const start = dragStart;
      const end = { x: Math.round(event.logicalX), y: Math.round(event.logicalY) };
      dragEnd = end;
      isDragging = false;
      const inputType = event.inputType === 'unknown' ? 'mouse' : event.inputType;
      submitCut(start, end, inputType, ctx);
    },

    onPointerCancel(_event: GamePointerEvent, ctx: GameModuleContext): void {
      isDragging = false;
      dragStart = null;
      dragEnd = null;
      ctx.cancel('POINTER_CANCELLED');
      notifyUI();
      ctx.requestRender();
    },

    onKeyDown(event: GameKeyEvent, ctx: GameModuleContext): void {
      if (!challenge) return;
      if (!isKeyboardActive) {
        isKeyboardActive = true;
        dragStart = dragStart ?? { x: 200, y: 500 };
        dragEnd = dragEnd ?? { x: 800, y: 500 };
        ctx.setInputType?.('keyboard');
      }

      if (event.key === ' ') {
        activeHandle = activeHandle === 0 ? 1 : 0;
        notifyUI();
        ctx.requestRender();
        return;
      }

      if (event.key === 'Enter') {
        if (dragStart && dragEnd) {
          submitCut(dragStart, dragEnd, 'keyboard', ctx);
        }
        return;
      }

      const step = event.shiftKey ? 20 : 5;
      let dx = 0;
      let dy = 0;
      if (event.key === 'ArrowLeft') dx = -step;
      else if (event.key === 'ArrowRight') dx = step;
      else if (event.key === 'ArrowUp') dy = -step;
      else if (event.key === 'ArrowDown') dy = step;
      else return;

      if (activeHandle === 0 && dragStart) {
        dragStart = {
          x: clampCoord(dragStart.x + dx),
          y: clampCoord(dragStart.y + dy),
        };
      } else if (activeHandle === 1 && dragEnd) {
        dragEnd = {
          x: clampCoord(dragEnd.x + dx),
          y: clampCoord(dragEnd.y + dy),
        };
      }
      boardMessage = null;
      notifyUI();
      ctx.requestRender();
    },

    getUIState(): SplitInHalfUIState {
      return {
        boardMessage,
        isDragging,
        isKeyboardActive,
        activeHandle,
        showOverlays,
        lastEvaluation,
        challenge,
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

    activateKeyboardMode(ctx: GameModuleContext): void {
      if (!isKeyboardActive) {
        isKeyboardActive = true;
        dragStart = dragStart ?? { x: 200, y: 500 };
        dragEnd = dragEnd ?? { x: 800, y: 500 };
        ctx.setInputType?.('keyboard');
        notifyUI();
        ctx.requestRender();
      }
    },

    dispose(): void {
      uiListeners.clear();
    },
  };
}
