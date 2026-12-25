import {
  createGameResult,
  selectPreviousValidAttempt,
  type GameResult,
  type GameResultSeed,
  type InputType,
  type RecordGroup,
} from '../results/index.ts';
import {
  MemoryStorageAdapter,
  type SaveResultOutcome,
  type StorageAdapter,
} from '../storage/index.ts';
import {
  canTransitionSessionState,
  createFrozenSnapshot,
  createRoundSession,
} from './GameSession.ts';
import type {
  CancelReason,
  EngineCompleteOutcome,
  GameClock,
  GameCompletionPayload,
  GameController,
  GameDefinition,
  GameEngineListener,
  GameEngineOptions,
  GameEngineSnapshot,
  GameKeyEvent,
  GameModuleContext,
  GamePointerEvent,
  GameRenderListener,
  GameRenderSurface,
  GameSession,
} from './engine.types.ts';

function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return (
    value !== null &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof (value as { then?: unknown }).then === 'function'
  );
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.length > 0) {
    return error.message;
  }
  return 'Unknown engine error';
}

/**
 * Creates the default high-resolution system clock using `performance.now()`
 * for monotonic elapsed duration and `Date.toISOString()` for UTC timestamps.
 */
export function createSystemClock(): GameClock {
  return {
    now(): number {
      return globalThis.performance.now();
    },
    isoNow(): string {
      return new Date().toISOString();
    },
  };
}

/**
 * Pure, framework-independent game lifecycle and state-machine engine.
 * Enforces monotonic round IDs, single completion/cancellation per round,
 * immutable public snapshots, and single-boundary storage persistence.
 */
export class GameEngine {
  private readonly definition: GameDefinition;
  private readonly storage: StorageAdapter;
  private readonly clock: GameClock;
  private readonly listeners = new Set<GameEngineListener>();
  private readonly renderListeners = new Set<GameRenderListener>();

  private controller: GameController | null;
  private roundCounter = 1;
  private session: GameSession;
  private previousBest: GameResult | null = null;
  private previousAttempt: GameResult | null = null;
  private lastSaveOutcome: SaveResultOutcome | null = null;
  private rawErrorDescription: string | null = null;
  private persistResults: boolean;
  private snapshot: GameEngineSnapshot;
  private disposed = false;

  public constructor(options: GameEngineOptions) {
    this.definition = options.definition;
    this.storage = options.storage ?? new MemoryStorageAdapter();
    this.clock = options.clock ?? createSystemClock();
    this.controller = options.controller ?? null;
    this.persistResults = options.persistResults ?? true;

    const initialInputType =
      options.initialInputType ?? this.definition.defaultInputType;

    this.session = createRoundSession({
      definition: this.definition,
      roundId: this.roundCounter,
      inputType: initialInputType,
      seed: options.initialSeed,
      isPreparing: false,
    });

    this.snapshot = this.buildFrozenSnapshot();
  }

  private getRecordGroupForInput(inputType: InputType): RecordGroup {
    return {
      gameId: this.definition.id,
      rulesVersion: this.definition.rulesVersion,
      scoringVersion: this.definition.scoringVersion,
      difficulty: this.definition.difficulty,
      inputType,
      unit: this.definition.unit,
    };
  }

  public isPersistingResults(): boolean {
    return this.persistResults;
  }

  public setPersistResults(enabled: boolean): void {
    const next = Boolean(enabled);
    if (this.persistResults === next || this.disposed) {
      return;
    }
    this.persistResults = next;
    this.commitSnapshot();
  }

  private buildFrozenSnapshot(): GameEngineSnapshot {
    const group = this.getRecordGroupForInput(this.session.inputType);
    const best = this.storage.getBest(group);
    return createFrozenSnapshot({
      session: this.session,
      best,
      previousBest: this.previousBest,
      previousAttempt: this.previousAttempt,
      lastSaveOutcome: this.lastSaveOutcome,
      rawErrorDescription: this.rawErrorDescription,
      storageStatus: this.storage.getStorageStatus(),
      persistResults: this.persistResults,
      disposed: this.disposed,
    });
  }

  private commitSnapshot(notify = true): GameEngineSnapshot {
    this.snapshot = this.buildFrozenSnapshot();
    if (notify && !this.disposed) {
      for (const listener of Array.from(this.listeners)) {
        if (this.disposed) {
          break;
        }
        listener(this.snapshot);
      }
    }
    return this.snapshot;
  }

  private isActiveRound(expectedRoundId?: number): boolean {
    if (this.disposed) {
      return false;
    }
    if (expectedRoundId !== undefined && expectedRoundId !== this.session.roundId) {
      return false;
    }
    return true;
  }

  private readClockNow(): number {
    const now = this.clock.now();
    if (typeof now !== 'number' || !Number.isFinite(now)) {
      throw new RangeError('GameClock.now() must return a finite number');
    }
    return now;
  }

  private createScopedContext(roundId: number, roundToken: string): GameModuleContext {
    return {
      roundId,
      roundToken,
      getSnapshot: () => this.getSnapshot(),
      setInputType: (inputType: InputType) => {
        if (this.isActiveRound(roundId)) {
          this.setInputType(inputType);
        }
      },
      start: () => this.start(roundId),
      complete: (payload: GameCompletionPayload) => this.complete(payload, roundId),
      cancel: (reason: CancelReason) => this.cancel(reason, roundId),
      invalidateToReady: (feedbackMessage?: string) =>
        this.invalidateToReady(feedbackMessage, roundId),
      requestRender: () => this.requestRender(roundId),
    };
  }

  private finalizePreparation(roundId: number): GameEngineSnapshot {
    if (this.disposed || this.session.roundId !== roundId) {
      return this.snapshot;
    }

    const nextState = this.definition.initialState;
    const startedAt = nextState === 'PLAYING' ? this.readClockNow() : null;

    this.session = {
      ...this.session,
      state: nextState,
      startedAt,
      isPreparing: false,
      preparationError: null,
    };

    return this.commitSnapshot();
  }

  public getDefinition(): GameDefinition {
    return this.definition;
  }

  public getSnapshot(): GameEngineSnapshot {
    return this.snapshot;
  }

  public getHistory(inputType?: InputType): readonly GameResult[] {
    if (this.disposed) {
      return [];
    }
    const targetInput = inputType ?? this.session.inputType;
    return this.storage.getHistory(this.getRecordGroupForInput(targetInput));
  }

  public getRoundContext(): GameModuleContext {
    return this.createScopedContext(this.session.roundId, this.session.roundToken);
  }

  public setController(controller: GameController | null): void {
    if (this.disposed) {
      return;
    }
    if (this.controller === controller) {
      return;
    }
    if (this.controller?.dispose) {
      try {
        this.controller.dispose();
      } catch {
        // Ignore controller disposal errors during swap.
      }
    }
    this.controller = controller;
  }

  public setInputType(inputType: InputType): void {
    if (this.disposed) {
      return;
    }
    if (
      this.session.state === 'COMPLETED' ||
      this.session.state === 'CANCELLED' ||
      this.session.inputType === inputType
    ) {
      return;
    }
    this.session = {
      ...this.session,
      inputType,
    };
    this.commitSnapshot();
  }

  public prepare(seed?: GameResultSeed): Promise<GameEngineSnapshot> {
    if (this.disposed) {
      return Promise.resolve(this.snapshot);
    }

    this.roundCounter += 1;
    const roundId = this.roundCounter;

    this.previousBest = null;
    this.previousAttempt = null;
    this.lastSaveOutcome = null;
    this.rawErrorDescription = null;
    this.session = createRoundSession({
      definition: this.definition,
      roundId,
      inputType: this.session.inputType,
      seed,
      isPreparing: true,
    });

    const ctx = this.createScopedContext(roundId, this.session.roundToken);

    if (!this.controller?.prepare) {
      return Promise.resolve(this.finalizePreparation(roundId));
    }

    let prepResult: void | Promise<void>;
    try {
      prepResult = this.controller.prepare(ctx, seed);
    } catch (error) {
      if (!this.disposed && this.session.roundId === roundId) {
        this.session = {
          ...this.session,
          state: 'READY',
          startedAt: null,
          isPreparing: false,
          preparationError: getErrorMessage(error),
        };
        this.commitSnapshot();
      }
      return Promise.resolve(this.snapshot);
    }

    if (!isPromiseLike(prepResult)) {
      return Promise.resolve(this.finalizePreparation(roundId));
    }

    this.commitSnapshot();

    return Promise.resolve(prepResult).then(
      () => this.finalizePreparation(roundId),
      (error: unknown) => {
        if (!this.disposed && this.session.roundId === roundId) {
          this.session = {
            ...this.session,
            state: 'READY',
            startedAt: null,
            isPreparing: false,
            preparationError: getErrorMessage(error),
          };
          this.commitSnapshot();
        }
        return this.snapshot;
      },
    );
  }

  public start(expectedRoundId?: number): boolean {
    if (!this.isActiveRound(expectedRoundId)) {
      return false;
    }
    if (this.session.isPreparing) {
      return false;
    }
    if (!canTransitionSessionState(this.session.state, 'PLAYING')) {
      return false;
    }

    const startedAt = this.readClockNow();
    this.session = {
      ...this.session,
      state: 'PLAYING',
      startedAt,
      endedAt: null,
      cancelReason: null,
      feedbackMessage: null,
    };
    this.commitSnapshot();
    return true;
  }

  public complete(
    payload: GameCompletionPayload,
    expectedRoundId?: number,
  ): EngineCompleteOutcome {
    if (this.disposed) {
      return { accepted: false, reason: 'disposed' };
    }
    if (expectedRoundId !== undefined && expectedRoundId !== this.session.roundId) {
      return { accepted: false, reason: 'stale-round' };
    }
    if (this.session.isPreparing) {
      return { accepted: false, reason: 'invalid-state' };
    }
    if (!canTransitionSessionState(this.session.state, 'COMPLETED')) {
      return { accepted: false, reason: 'invalid-state' };
    }

    if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
      return {
        accepted: false,
        reason: 'invalid-payload',
        error: 'Completion payload must be a non-null object',
      };
    }

    if (payload.unit !== undefined) {
      if (typeof payload.unit !== 'string') {
        return {
          accepted: false,
          reason: 'invalid-payload',
          error: 'Completion payload unit must be a string when supplied',
        };
      }
      if (payload.unit !== this.definition.unit) {
        return {
          accepted: false,
          reason: 'invalid-payload',
          error: `Completion payload unit "${payload.unit}" does not match game definition unit "${this.definition.unit}"`,
        };
      }
    }

    if (typeof payload.inputType !== 'string') {
      return {
        accepted: false,
        reason: 'invalid-payload',
        error: 'Completion payload inputType must be a string',
      };
    }

    if (!this.definition.supportedInputTypes.includes(payload.inputType)) {
      return {
        accepted: false,
        reason: 'invalid-payload',
        error: `Unsupported inputType "${payload.inputType}" for game "${this.definition.id}"`,
      };
    }

    if (payload.endedAt !== undefined) {
      if (typeof payload.endedAt !== 'number' || !Number.isFinite(payload.endedAt)) {
        return {
          accepted: false,
          reason: 'invalid-payload',
          error: 'Completion payload endedAt must be a finite number when supplied',
        };
      }
    }

    let endedAt: number;
    try {
      endedAt = payload.endedAt !== undefined ? payload.endedAt : this.readClockNow();
    } catch (error) {
      return {
        accepted: false,
        reason: 'invalid-payload',
        error: getErrorMessage(error),
      };
    }

    const playedAt = this.clock.isoNow();
    const unit = this.definition.unit;
    const seed = payload.seed ?? this.session.seed;

    let result: GameResult;
    try {
      result = createGameResult({
        gameId: this.definition.id,
        rulesVersion: this.definition.rulesVersion,
        scoringVersion: this.definition.scoringVersion,
        difficulty: this.definition.difficulty,
        inputType: payload.inputType,
        rawError: payload.rawError,
        scale: payload.scale,
        unit,
        playedAt,
        seed,
        summaryText: payload.summaryText,
        meta: payload.meta,
      });
    } catch (error) {
      return {
        accepted: false,
        reason: 'invalid-payload',
        error: getErrorMessage(error),
      };
    }

    let priorBest: GameResult | null = null;
    let priorAttempt: GameResult | null = null;
    let saveOutcome: SaveResultOutcome | null = null;

    if (this.persistResults) {
      const group = this.getRecordGroupForInput(result.inputType);
      priorBest = this.storage.getBest(group);
      const priorHistory = this.storage.getHistory(group);
      priorAttempt = selectPreviousValidAttempt(result, priorHistory, {
        alreadyPersisted: false,
      });
      saveOutcome = this.storage.saveResult(result);
    }

    this.previousBest = priorBest;
    this.previousAttempt = priorAttempt;
    this.lastSaveOutcome = saveOutcome;
    this.rawErrorDescription =
      typeof payload.rawErrorDescription === 'string' &&
      payload.rawErrorDescription.length > 0
        ? payload.rawErrorDescription
        : null;

    this.session = {
      ...this.session,
      state: 'COMPLETED',
      endedAt,
      cancelReason: null,
      inputType: result.inputType,
      result,
      feedbackMessage: null,
    };

    const snapshot = this.commitSnapshot();
    return {
      accepted: true,
      snapshot,
      saveOutcome,
    };
  }

  public cancel(reason: CancelReason, expectedRoundId?: number): boolean {
    if (!this.isActiveRound(expectedRoundId)) {
      return false;
    }
    if (!canTransitionSessionState(this.session.state, 'CANCELLED', reason)) {
      return false;
    }

    const endedAt = this.readClockNow();
    this.roundCounter += 1;
    const nextRoundId = this.roundCounter;

    this.previousBest = null;
    this.previousAttempt = null;
    this.session = {
      ...this.session,
      roundId: nextRoundId,
      roundToken: `${this.definition.id}#${nextRoundId}`,
      state: 'CANCELLED',
      cancelReason: reason,
      endedAt,
      isPreparing: false,
      result: null,
    };
    this.commitSnapshot();
    return true;
  }

  public invalidateToReady(
    feedbackMessage?: string,
    expectedRoundId?: number,
  ): boolean {
    if (!this.isActiveRound(expectedRoundId)) {
      return false;
    }
    if (!canTransitionSessionState(this.session.state, 'READY')) {
      return false;
    }

    this.roundCounter += 1;
    const nextRoundId = this.roundCounter;

    this.previousBest = null;
    this.previousAttempt = null;
    this.session = {
      ...this.session,
      roundId: nextRoundId,
      roundToken: `${this.definition.id}#${nextRoundId}`,
      state: 'READY',
      startedAt: null,
      endedAt: null,
      cancelReason: null,
      result: null,
      feedbackMessage:
        typeof feedbackMessage === 'string' && feedbackMessage.length > 0
          ? feedbackMessage
          : null,
    };
    this.commitSnapshot();
    return true;
  }

  public retry(seed?: GameResultSeed): Promise<GameEngineSnapshot> {
    if (this.disposed) {
      return Promise.resolve(this.snapshot);
    }
    return this.prepare(seed);
  }

  public requestRender(expectedRoundId?: number): void {
    if (!this.isActiveRound(expectedRoundId)) {
      return;
    }
    for (const listener of Array.from(this.renderListeners)) {
      if (this.disposed) {
        break;
      }
      listener();
    }
  }

  public render(surface: GameRenderSurface): void {
    if (this.disposed) {
      return;
    }
    this.controller?.render?.(surface, this.snapshot);
  }

  public dispatchPointerDown(event: Omit<GamePointerEvent, 'roundId'>): void {
    if (this.disposed || this.session.isPreparing) {
      return;
    }
    if (this.session.state === 'COMPLETED' || this.session.state === 'CANCELLED') {
      return;
    }
    const roundId = this.session.roundId;
    const ctx = this.createScopedContext(roundId, this.session.roundToken);
    this.controller?.onPointerDown?.({ ...event, roundId }, ctx);
  }

  public dispatchPointerMove(event: Omit<GamePointerEvent, 'roundId'>): void {
    if (this.disposed || this.session.state !== 'PLAYING') {
      return;
    }
    const roundId = this.session.roundId;
    const ctx = this.createScopedContext(roundId, this.session.roundToken);
    this.controller?.onPointerMove?.({ ...event, roundId }, ctx);
  }

  public dispatchPointerUp(event: Omit<GamePointerEvent, 'roundId'>): void {
    if (this.disposed || this.session.state !== 'PLAYING') {
      return;
    }
    const roundId = this.session.roundId;
    const ctx = this.createScopedContext(roundId, this.session.roundToken);
    this.controller?.onPointerUp?.({ ...event, roundId }, ctx);
  }

  public dispatchPointerCancel(event: Omit<GamePointerEvent, 'roundId'>): void {
    if (this.disposed || this.session.state !== 'PLAYING') {
      return;
    }
    const roundId = this.session.roundId;
    const ctx = this.createScopedContext(roundId, this.session.roundToken);
    if (this.controller?.onPointerCancel) {
      this.controller.onPointerCancel({ ...event, roundId }, ctx);
    } else {
      this.cancel('POINTER_CANCELLED', roundId);
    }
  }

  public dispatchKeyDown(event: Omit<GameKeyEvent, 'roundId'>): void {
    if (this.disposed || this.session.isPreparing) {
      return;
    }
    if (this.session.state === 'COMPLETED' || this.session.state === 'CANCELLED') {
      return;
    }
    const roundId = this.session.roundId;
    const ctx = this.createScopedContext(roundId, this.session.roundToken);
    this.controller?.onKeyDown?.({ ...event, roundId }, ctx);
  }

  public triggerActiveAction(): void {
    if (this.disposed || this.session.isPreparing) {
      return;
    }
    if (this.session.state === 'COMPLETED' || this.session.state === 'CANCELLED') {
      return;
    }
    const roundId = this.session.roundId;
    const ctx = this.createScopedContext(roundId, this.session.roundToken);
    this.controller?.onActiveAction?.(ctx);
  }

  public subscribe(listener: GameEngineListener): () => void {
    if (this.disposed) {
      return () => {};
    }
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public subscribeRender(listener: GameRenderListener): () => void {
    if (this.disposed) {
      return () => {};
    }
    this.renderListeners.add(listener);
    return () => {
      this.renderListeners.delete(listener);
    };
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.roundCounter += 1;
    this.listeners.clear();
    this.renderListeners.clear();

    if (this.controller?.dispose) {
      try {
        this.controller.dispose();
      } catch {
        // Ignore controller disposal errors during engine teardown.
      }
    }

    this.snapshot = this.buildFrozenSnapshot();
  }
}
