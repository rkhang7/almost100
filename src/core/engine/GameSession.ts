import type { GameResultSeed, InputType } from '../results/index.ts';
import type {
  CancelReason,
  GameDefinition,
  GameEngineSnapshot,
  GameSession,
  GameState,
} from './engine.types.ts';

/**
 * Generates a deterministic monotonic round token from the round counter.
 */
export function formatRoundToken(gameId: string, roundId: number): string {
  return `${gameId}#${roundId}`;
}

/**
 * Validates whether a state transition in the round state machine is permitted.
 */
export function canTransitionSessionState(
  from: GameState,
  to: GameState,
  reason?: CancelReason,
): boolean {
  if (from === 'READY') {
    if (to === 'PLAYING') {
      return true;
    }
    if (to === 'CANCELLED') {
      return reason === 'USER_CANCELLED';
    }
    return false;
  }

  if (from === 'PLAYING') {
    if (to === 'COMPLETED' || to === 'READY') {
      return true;
    }
    if (to === 'CANCELLED') {
      return (
        reason === 'USER_CANCELLED' ||
        reason === 'TAB_HIDDEN' ||
        reason === 'WINDOW_BLUR' ||
        reason === 'INPUT_CHANGED' ||
        reason === 'POINTER_CANCELLED'
      );
    }
    return false;
  }

  return false;
}

/**
 * Creates a fresh `GameSession` object for a newly allocated round ID.
 */
export function createRoundSession(params: {
  readonly definition: GameDefinition;
  readonly roundId: number;
  readonly inputType: InputType;
  readonly seed?: GameResultSeed;
  readonly isPreparing?: boolean;
}): GameSession {
  const { definition, roundId, inputType, seed, isPreparing = false } = params;
  const base: GameSession = {
    roundId,
    roundToken: formatRoundToken(definition.id, roundId),
    gameId: definition.id,
    rulesVersion: definition.rulesVersion,
    scoringVersion: definition.scoringVersion,
    difficulty: definition.difficulty,
    state: 'READY',
    cancelReason: null,
    startedAt: null,
    endedAt: null,
    inputType,
    result: null,
    feedbackMessage: null,
    isPreparing,
    preparationError: null,
  };

  if (seed !== undefined) {
    return { ...base, seed };
  }
  return base;
}

/**
 * Recursively freezes plain objects and arrays to enforce immutable public snapshots.
 */
export function deepFreeze<T>(value: T): T {
  if (value === null || typeof value !== 'object') {
    return value;
  }

  if (!Object.isFrozen(value)) {
    Object.freeze(value);
  }

  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      deepFreeze(value[i]);
    }
    return value;
  }

  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    deepFreeze(record[key]);
  }
  return value;
}

export type SnapshotInput = Omit<
  GameEngineSnapshot,
  'previousBest' | 'previousAttempt' | 'persistResults'
> & {
  readonly previousBest?: GameEngineSnapshot['previousBest'];
  readonly previousAttempt?: GameEngineSnapshot['previousAttempt'];
  readonly persistResults?: boolean;
};

/**
 * Creates a deeply frozen `GameEngineSnapshot` ready for publication to UI subscribers.
 */
export function createFrozenSnapshot(snapshot: SnapshotInput): GameEngineSnapshot {
  return deepFreeze({
    session: { ...snapshot.session },
    best: snapshot.best,
    previousBest: snapshot.previousBest ?? null,
    previousAttempt: snapshot.previousAttempt ?? null,
    lastSaveOutcome: snapshot.lastSaveOutcome,
    rawErrorDescription: snapshot.rawErrorDescription,
    storageStatus: { ...snapshot.storageStatus },
    persistResults: snapshot.persistResults ?? true,
    disposed: snapshot.disposed,
  });
}
