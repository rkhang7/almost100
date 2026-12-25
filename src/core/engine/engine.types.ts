import type {
  GameResult,
  GameResultMeta,
  GameResultSeed,
  InputType,
} from '../results/index.ts';
import type {
  SaveResultOutcome,
  StorageAdapter,
  StorageStatus,
} from '../storage/index.ts';

export type GameState = 'READY' | 'PLAYING' | 'COMPLETED' | 'CANCELLED';

export type CancelReason =
  | 'USER_CANCELLED'
  | 'TAB_HIDDEN'
  | 'WINDOW_BLUR'
  | 'INPUT_CHANGED'
  | 'POINTER_CANCELLED';

export type GameImplementationStatus = 'prototype' | 'migrated';

export interface LogicalSize {
  readonly width: number;
  readonly height: number;
}

export type AspectMode = 'contain' | 'stretch';

/**
 * Injectable clock abstraction separating monotonic duration measurement
 * from UTC wall-clock timestamps for persistence.
 */
export interface GameClock {
  /** Monotonic high-resolution timestamp in milliseconds (e.g. performance.now()). */
  now(): number;
  /** Canonical UTC ISO 8601 timestamp string (e.g. new Date().toISOString()). */
  isoNow(): string;
}

/**
 * Framework-independent 2D render surface descriptor passed to controllers.
 */
export interface GameRenderSurface {
  readonly context: unknown;
  readonly logicalWidth: number;
  readonly logicalHeight: number;
  readonly cssWidth: number;
  readonly cssHeight: number;
  readonly backingWidth: number;
  readonly backingHeight: number;
  readonly dpr: number;
}

export interface GamePointerEvent {
  readonly logicalX: number;
  readonly logicalY: number;
  readonly cssX: number;
  readonly cssY: number;
  readonly inputType: InputType;
  readonly pointerId: number;
  readonly isInsideBounds: boolean;
  readonly roundId: number;
}

export interface GameKeyEvent {
  readonly key: string;
  readonly code: string;
  readonly repeat: boolean;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly roundId: number;
}

export interface GameCompletionPayload {
  readonly rawError: number;
  readonly scale: number;
  readonly unit?: string;
  readonly inputType: InputType;
  readonly summaryText: string;
  readonly rawErrorDescription?: string;
  readonly endedAt?: number;
  readonly seed?: GameResultSeed;
  readonly meta?: GameResultMeta;
}

export interface GameSession {
  readonly roundId: number;
  readonly roundToken: string;
  readonly gameId: string;
  readonly rulesVersion: number;
  readonly scoringVersion: number;
  readonly difficulty: string;
  readonly state: GameState;
  readonly cancelReason: CancelReason | null;
  readonly startedAt: number | null;
  readonly endedAt: number | null;
  readonly seed?: GameResultSeed;
  readonly inputType: InputType;
  readonly result: GameResult | null;
  readonly feedbackMessage: string | null;
  readonly isPreparing: boolean;
  readonly preparationError: string | null;
}

export interface GameEngineSnapshot {
  readonly session: GameSession;
  readonly best: GameResult | null;
  readonly previousBest: GameResult | null;
  readonly previousAttempt: GameResult | null;
  readonly lastSaveOutcome: SaveResultOutcome | null;
  readonly rawErrorDescription: string | null;
  readonly storageStatus: StorageStatus;
  readonly persistResults: boolean;
  readonly disposed: boolean;
}

export type CompleteRejectionReason =
  | 'disposed'
  | 'stale-round'
  | 'invalid-state'
  | 'invalid-payload';

export type EngineCompleteOutcome =
  | {
      readonly accepted: true;
      readonly snapshot: GameEngineSnapshot;
      readonly saveOutcome: SaveResultOutcome | null;
    }
  | {
      readonly accepted: false;
      readonly reason: CompleteRejectionReason;
      readonly error?: string;
    };

export interface GameModuleContext {
  readonly roundId: number;
  readonly roundToken: string;
  getSnapshot(): GameEngineSnapshot;
  setInputType?(inputType: InputType): void;
  start(): boolean;
  complete(payload: GameCompletionPayload): EngineCompleteOutcome;
  cancel(reason: CancelReason): boolean;
  invalidateToReady(feedbackMessage?: string): boolean;
  requestRender(): void;
}

export interface GameController {
  prepare?(ctx: GameModuleContext, seed?: GameResultSeed): void | Promise<void>;
  render?(surface: GameRenderSurface, snapshot: GameEngineSnapshot): void;
  getActivePrompt?(snapshot: GameEngineSnapshot): string | null;
  getActiveActionLabel?(snapshot: GameEngineSnapshot): string | null;
  onActiveAction?(ctx: GameModuleContext): void;
  onPointerDown?(event: GamePointerEvent, ctx: GameModuleContext): void;
  onPointerMove?(event: GamePointerEvent, ctx: GameModuleContext): void;
  onPointerUp?(event: GamePointerEvent, ctx: GameModuleContext): void;
  onPointerCancel?(event: GamePointerEvent, ctx: GameModuleContext): void;
  onKeyDown?(event: GameKeyEvent, ctx: GameModuleContext): void;
  dispose?(): void;
}

export type GameControllerFactory = () => GameController;

export interface GameDefinition {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly rulesVersion: number;
  readonly scoringVersion: number;
  readonly difficulty: string;
  readonly unit: string;
  readonly initialState: 'READY' | 'PLAYING';
  readonly accentColor: string;
  readonly supportedInputTypes: readonly InputType[];
  readonly defaultInputType: InputType;
  readonly logicalSize: LogicalSize;
  readonly aspectMode?: AspectMode;
  readonly legacyIndex?: number;
  readonly implementationStatus: GameImplementationStatus;
  readonly prototypeUrl?: string;
  readonly loadController?: () => Promise<GameControllerFactory>;
}

export interface GameEngineOptions {
  readonly definition: GameDefinition;
  readonly storage?: StorageAdapter;
  readonly clock?: GameClock;
  readonly controller?: GameController | null;
  readonly initialSeed?: GameResultSeed;
  readonly initialInputType?: InputType;
  readonly persistResults?: boolean;
}

export type GameEngineListener = (snapshot: GameEngineSnapshot) => void;
export type GameRenderListener = () => void;
