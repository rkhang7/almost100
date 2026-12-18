import { calculateScore } from '../core/scoring/index.ts';

/** Only exact zero earns 100. Compare records by raw error. */
export function score(error: number, scale: number): number {
  return calculateScore({ rawError: error, scale }).score;
}
