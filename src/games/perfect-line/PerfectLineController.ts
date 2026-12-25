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
  generatePerfectLineChallenge,
  type LinePoint,
  type PerfectLineChallenge,
} from './challenge.ts';
import { getPerfectLineFeedback } from './feedback.ts';
import { renderPerfectLineSurface } from './renderer.ts';
import {
  evaluatePerfectLineStroke,
  getPerfectLineRejectMessage,
  type PerfectLineEvaluationValid,
} from './rules.ts';

export interface PerfectLineUIState {
  readonly boardMessage: string | null;
  readonly isDrawing: boolean;
  readonly showOverlays: boolean;
  readonly lastEvaluation: PerfectLineEvaluationValid | null;
  readonly challenge: PerfectLineChallenge | null;
}

export interface PerfectLineController extends GameController {
  getUIState(snapshot: GameEngineSnapshot): PerfectLineUIState;
  subscribeUI(listener: () => void): () => void;
  toggleOverlays(ctx: GameModuleContext): void;
}

function clampCoord(v: number): number {
  return Math.max(10, Math.min(990, Math.round(v)));
}

export function createPerfectLineController(): PerfectLineController {
  const uiListeners = new Set<() => void>();

  let challenge: PerfectLineChallenge | null = null;
  let activeStroke: LinePoint[] = [];
  let isDrawing = false;
  let showOverlays = true;
  let boardMessage: string | null = null;
  let lastEvaluation: PerfectLineEvaluationValid | null = null;
  let keyboardCursor: LinePoint | null = null;

  const notifyUI = () => {
    for (const listener of Array.from(uiListeners)) {
      listener();
    }
  };

  const resetRoundVisuals = () => {
    activeStroke = [];
    isDrawing = false;
    showOverlays = true;
    boardMessage = null;
    lastEvaluation = null;
    keyboardCursor = null;
  };

  const submitStroke = (
    inputType: 'mouse' | 'touch' | 'pen' | 'keyboard',
    ctx: GameModuleContext,
  ) => {
    if (!challenge) return;
    const evaluation = evaluatePerfectLineStroke(
      activeStroke,
      challenge.a,
      challenge.b,
    );
    if (!evaluation.valid) {
      boardMessage = getPerfectLineRejectMessage(evaluation.reason);
      activeStroke = [];
      notifyUI();
      ctx.requestRender();
      return;
    }

    lastEvaluation = evaluation;
    boardMessage = null;
    const feedback = getPerfectLineFeedback(evaluation.rawError, evaluation.scale);

    ctx.complete({
      rawError: evaluation.rawError,
      scale: evaluation.scale,
      inputType,
      summaryText: feedback,
      rawErrorDescription: `Sai số: ${evaluation.rawError.toFixed(1).replace('.', ',')} đơn vị (RMS ${evaluation.rmsDeviation.toFixed(1).replace('.', ',')}, đầu mút ${evaluation.endpointError.toFixed(1).replace('.', ',')})`,
      seed: challenge.seed,
      meta: {
        rmsDeviation: Number(evaluation.rmsDeviation.toFixed(4)),
        endpointError: Number(evaluation.endpointError.toFixed(4)),
        maxDeviation: Number(evaluation.maxDeviation.toFixed(4)),
        abLength: Number(evaluation.scale.toFixed(4)),
      },
    });
    notifyUI();
    ctx.requestRender();
  };

  return {
    prepare(ctx: GameModuleContext, seed?: GameResultSeed): void {
      resetRoundVisuals();
      challenge = generatePerfectLineChallenge(seed);
      ctx.start();
      notifyUI();
      ctx.requestRender();
    },

    render(surface: GameRenderSurface, snapshot: GameEngineSnapshot): void {
      if (!challenge) return;
      renderPerfectLineSurface(surface, {
        a: challenge.a,
        b: challenge.b,
        activeStroke,
        evaluation: lastEvaluation,
        isCompleted: snapshot.session.state === 'COMPLETED',
        showOverlays,
        keyboardCursor,
      });
    },

    getActivePrompt(): string {
      return 'Vẽ một nét thẳng liên tục từ vùng A đến vùng B.';
    },

    onPointerDown(event: GamePointerEvent, ctx: GameModuleContext): void {
      if (!event.isInsideBounds) return;
      keyboardCursor = null;
      isDrawing = true;
      boardMessage = null;
      activeStroke = [{ x: event.logicalX, y: event.logicalY }];
      ctx.setInputType?.(event.inputType);
      notifyUI();
      ctx.requestRender();
    },

    onPointerMove(event: GamePointerEvent, ctx: GameModuleContext): void {
      if (!isDrawing) return;
      activeStroke.push({ x: event.logicalX, y: event.logicalY });
      ctx.requestRender();
    },

    onPointerUp(event: GamePointerEvent, ctx: GameModuleContext): void {
      if (!isDrawing) return;
      activeStroke.push({ x: event.logicalX, y: event.logicalY });
      isDrawing = false;
      const inputType = event.inputType === 'unknown' ? 'mouse' : event.inputType;
      submitStroke(inputType, ctx);
    },

    onPointerCancel(_event: GamePointerEvent, ctx: GameModuleContext): void {
      isDrawing = false;
      activeStroke = [];
      ctx.cancel('POINTER_CANCELLED');
      notifyUI();
      ctx.requestRender();
    },

    onKeyDown(event: GameKeyEvent, ctx: GameModuleContext): void {
      if (!challenge) return;
      if (!keyboardCursor) {
        keyboardCursor = { x: challenge.a.x, y: challenge.a.y };
        ctx.setInputType?.('keyboard');
      }

      if (event.key === ' ') {
        activeStroke.push({ x: keyboardCursor.x, y: keyboardCursor.y });
        notifyUI();
        ctx.requestRender();
        return;
      }

      if (event.key === 'Enter') {
        submitStroke('keyboard', ctx);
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

      keyboardCursor = {
        x: clampCoord(keyboardCursor.x + dx),
        y: clampCoord(keyboardCursor.y + dy),
      };
      notifyUI();
      ctx.requestRender();
    },

    getUIState(): PerfectLineUIState {
      return {
        boardMessage,
        isDrawing,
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

    dispose(): void {
      uiListeners.clear();
    },
  };
}
