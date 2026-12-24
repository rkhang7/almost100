export {
  areResultsCanonicallyEqual,
  comparePreviousAttempt,
  selectPreviousValidAttempt,
} from './AttemptComparator.ts';
export type {
  ComparisonMessage,
  PreviousAttemptComparison,
  PreviousAttemptComparisonState,
  PreviousAttemptSelectionOptions,
} from './AttemptComparator.ts';
export { createGameResult, isGameResult } from './GameResult.ts';
export {
  getRecordGroup,
  areResultsComparable,
  compareGameResults,
  evaluateRecord,
} from './RecordComparator.ts';
export { INPUT_TYPES } from './result.types.ts';
export type {
  GameResult,
  GameResultInput,
  GameResultMeta,
  GameResultSeed,
  GameResultStatus,
  InputType,
  RecordComparison,
  RecordDecision,
  RecordDecisionReason,
  RecordGroup,
} from './result.types.ts';
