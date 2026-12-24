import type { GameResult, RecordDecision } from '../../core/results/index.ts';

export type ResultAnimationTier =
  | 'normal'
  | 'personal-best'
  | 'high-score'
  | 'near-perfect'
  | 'perfect';

/**
 * Determines the visual animation tier for a completed result.
 * Strictly preserves product integrity: `'perfect'` is ONLY returned when
 * `result.isPerfect === true && result.rawError === 0`.
 */
export function resolveResultAnimationTier(
  result: Pick<GameResult, 'isPerfect' | 'rawError' | 'score'>,
  formattedScore: string,
  decision: Pick<RecordDecision, 'reason'> | null | undefined,
): ResultAnimationTier {
  if (result.isPerfect && result.rawError === 0) {
    return 'perfect';
  }
  if (formattedScore === '99,99%' || formattedScore === '99.99%') {
    return 'near-perfect';
  }
  if (decision?.reason === 'improved') {
    return 'personal-best';
  }
  if (result.score >= 99) {
    return 'high-score';
  }
  return 'normal';
}

/**
 * Returns a stable animation identity key for a completed result so CSS
 * animations never replay on unrelated React re-renders or clipboard actions.
 */
export function buildResultAnimationKey(
  result: Pick<GameResult, 'gameId' | 'playedAt' | 'rawError' | 'score'>,
): string {
  return `${result.gameId}:${result.playedAt}:${result.rawError}:${result.score}`;
}
