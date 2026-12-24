import {
  createSystemClock,
  type GameClock,
  type GameController,
  type GameEngineSnapshot,
  type GameKeyEvent,
  type GameModuleContext,
} from '../../core/engine/index.ts';
import type { GameResultSeed, InputType } from '../../core/results/index.ts';
import {
  MIN_STOP_INTERVAL_MS,
  PERFECT_SECOND_TARGET_MS,
  PERFECT_SECOND_UNIT,
  evaluatePerfectSecondTiming,
} from './rules.ts';

export interface PerfectSecondControllerOptions {
  readonly clock?: GameClock;
}

const SUPPORTED_ACTIVE_INPUTS: ReadonlySet<InputType> = new Set([
  'mouse',
  'touch',
  'pen',
  'keyboard',
]);

/**
 * Framework-independent controller for `perfect-second` (Đếm 10 giây).
 * Enforces immediate clock capture at input boundaries, input-type consistency
 * within an active round, keyboard repeat suppression, and hidden-clock rules.
 */
export class PerfectSecondController implements GameController {
  private readonly clock: GameClock;
  private activeRoundId: number | null = null;
  private activeInputType: InputType | null = null;
  private disposed = false;

  public constructor(options: PerfectSecondControllerOptions = {}) {
    this.clock = options.clock ?? createSystemClock();
  }

  public prepare(ctx: GameModuleContext, _seed?: GameResultSeed): void {
    if (this.disposed) {
      return;
    }
    this.activeRoundId = ctx.roundId;
    this.activeInputType = null;
  }

  public getActivePrompt(snapshot: GameEngineSnapshot): string {
    if (snapshot.session.state === 'PLAYING') {
      return 'Hãy tự đếm 10 giây trong đầu rồi bấm Dừng (hoặc Space / Enter).';
    }
    return 'Bấm Bắt đầu (hoặc Space / Enter), tự đếm 10 giây rồi bấm Dừng.';
  }

  public getActiveActionLabel(snapshot: GameEngineSnapshot): string | null {
    if (snapshot.session.state === 'READY') {
      return 'Bắt đầu';
    }
    if (snapshot.session.state === 'PLAYING') {
      return 'Dừng';
    }
    return null;
  }

  public onActiveAction(ctx: GameModuleContext): void {
    if (this.disposed) {
      return;
    }
    const snapshot = ctx.getSnapshot();
    const fallbackInput = SUPPORTED_ACTIVE_INPUTS.has(snapshot.session.inputType)
      ? snapshot.session.inputType
      : 'mouse';
    this.handleInputTrigger(ctx, fallbackInput);
  }

  public onKeyDown(event: GameKeyEvent, ctx: GameModuleContext): void {
    if (this.disposed) {
      return;
    }
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    if (event.key !== ' ' && event.key !== 'Enter') {
      return;
    }
    this.handleInputTrigger(ctx, 'keyboard');
  }

  /**
   * Handles a start or stop trigger from a verified input modality.
   * Captures the stop timestamp immediately before state/UI processing,
   * while ignoring accidental rapid stop activations below `MIN_STOP_INTERVAL_MS`.
   */
  public handleInputTrigger(
    ctx: GameModuleContext,
    inputType: InputType,
  ): boolean {
    if (this.disposed || !SUPPORTED_ACTIVE_INPUTS.has(inputType)) {
      return false;
    }

    const snapshot = ctx.getSnapshot();
    if (snapshot.disposed || snapshot.session.isPreparing) {
      return false;
    }
    if (snapshot.session.roundId !== ctx.roundId) {
      return false;
    }

    if (snapshot.session.state === 'READY') {
      ctx.setInputType?.(inputType);
      const started = ctx.start();
      if (!started) {
        return false;
      }
      this.activeRoundId = ctx.roundId;
      this.activeInputType = inputType;
      return true;
    }

    if (snapshot.session.state === 'PLAYING') {
      // Capture authoritative monotonic stop timestamp immediately on input.
      const stopTime = this.clock.now();

      const startingInput =
        this.activeRoundId === ctx.roundId && this.activeInputType !== null
          ? this.activeInputType
          : snapshot.session.inputType;

      if (inputType !== startingInput) {
        this.activeInputType = null;
        ctx.cancel('INPUT_CHANGED');
        return false;
      }

      const startTime = snapshot.session.startedAt;
      if (typeof startTime !== 'number' || !Number.isFinite(startTime)) {
        return false;
      }

      const elapsedMs = stopTime - startTime;
      if (!Number.isFinite(elapsedMs) || elapsedMs < MIN_STOP_INTERVAL_MS) {
        return false;
      }

      let evaluation;
      try {
        evaluation = evaluatePerfectSecondTiming(startTime, stopTime);
      } catch {
        return false;
      }

      const outcome = ctx.complete({
        rawError: evaluation.rawError,
        scale: evaluation.scale,
        unit: PERFECT_SECOND_UNIT,
        inputType,
        summaryText: evaluation.summaryText,
        rawErrorDescription: evaluation.rawErrorDescription,
        endedAt: stopTime,
        meta: {
          elapsedMs: evaluation.elapsedMs,
          deltaMs: evaluation.deltaMs,
          targetMs: PERFECT_SECOND_TARGET_MS,
        },
      });

      if (outcome.accepted) {
        this.activeInputType = null;
        return true;
      }

      return false;
    }

    return false;
  }

  public dispose(): void {
    this.disposed = true;
    this.activeRoundId = null;
    this.activeInputType = null;
  }
}

export function createPerfectSecondController(
  options: PerfectSecondControllerOptions = {},
): PerfectSecondController {
  return new PerfectSecondController(options);
}
