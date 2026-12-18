/**
 * Pure, framework-independent type definitions for the Almost100 scoring core.
 */

export interface ScoreInput {
  readonly rawError: number;
  readonly scale: number;
}

export interface ScoreResult {
  readonly rawError: number;
  readonly scale: number;
  readonly normalizedError: number;
  readonly score: number;
  readonly isPerfect: boolean;
}

export interface ScoreFormatOptions {
  readonly includePercent?: boolean;
}
