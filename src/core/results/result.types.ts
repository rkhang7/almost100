import type { ScoreResult } from '../scoring/index.ts';

/**
 * Supported player input modalities for Almost100 game rounds.
 */
export const INPUT_TYPES = ['mouse', 'touch', 'pen', 'keyboard', 'unknown'] as const;

export type InputType = (typeof INPUT_TYPES)[number];

export type GameResultStatus = 'completed';

export type GameResultSeed = string | number;

export type GameResultMeta = Readonly<Record<string, unknown>>;

/**
 * Caller-supplied data required to construct a completed GameResult.
 */
export interface GameResultInput {
  readonly gameId: string;
  readonly rulesVersion: number;
  readonly scoringVersion: number;
  readonly difficulty: string;
  readonly inputType: InputType;
  readonly rawError: number;
  readonly scale: number;
  readonly unit: string;
  readonly playedAt: string;
  readonly seed?: GameResultSeed;
  readonly summaryText: string;
  readonly meta?: GameResultMeta;
}

/**
 * Canonical, validated record of a single completed game round.
 */
export interface GameResult extends ScoreResult {
  readonly gameId: string;
  readonly rulesVersion: number;
  readonly scoringVersion: number;
  readonly difficulty: string;
  readonly inputType: InputType;
  readonly unit: string;
  readonly playedAt: string;
  readonly seed?: GameResultSeed;
  readonly summaryText: string;
  readonly meta?: GameResultMeta;
  readonly status: GameResultStatus;
}

/**
 * Compatibility key used to group comparable personal best records.
 */
export interface RecordGroup {
  readonly gameId: string;
  readonly rulesVersion: number;
  readonly scoringVersion: number;
  readonly difficulty: string;
  readonly inputType: InputType;
  readonly unit: string;
}

export type RecordComparison = 'better' | 'equal' | 'worse' | 'incompatible';

export type RecordDecisionReason =
  | 'first-record'
  | 'improved'
  | 'equal'
  | 'worse'
  | 'incompatible';

/**
 * Outcome of evaluating a candidate result against an existing personal best.
 */
export interface RecordDecision {
  readonly isNewRecord: boolean;
  readonly reason: RecordDecisionReason;
  readonly best: GameResult;
}
