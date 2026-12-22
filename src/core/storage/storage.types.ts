import type { GameResult, RecordDecision, RecordGroup } from '../results/index.ts';
import type {
  LegacyGameId,
  LegacyMigrationInfo,
  LegacyMigrationOutcome,
  LegacyScoreRecord,
  LegacyStorageSection,
} from './migration.types.ts';

/**
 * Dedicated Version 2 localStorage key for Almost100.
 */
export const STORAGE_KEY_V2 = 'almost100.playful.v2';

export const STORAGE_SCHEMA_VERSION = 2 as const;

export const MAX_HISTORY_PER_GROUP = 20;

/**
 * Minimal key-value storage abstraction compatible with browser `Storage` and fake test implementations.
 */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type StorageMode = 'persistent' | 'memory';

export type StorageFailureReason =
  | 'unavailable'
  | 'security'
  | 'quota'
  | 'corrupted-data'
  | 'unsupported-version'
  | 'write-failed'
  | 'conflict';

export interface StorageStatus {
  readonly mode: StorageMode;
  readonly isPersistent: boolean;
  readonly reason: StorageFailureReason | null;
}

export interface StorageGroupRecord {
  readonly group: RecordGroup;
  readonly history: readonly GameResult[];
  readonly best: GameResult | null;
}

export interface StorageDocumentV2 {
  readonly schemaVersion: typeof STORAGE_SCHEMA_VERSION;
  readonly groups: readonly StorageGroupRecord[];
  readonly legacy?: LegacyStorageSection;
}

export interface SaveResultOutcome {
  readonly result: GameResult;
  readonly group: RecordGroup;
  readonly decision: RecordDecision;
  readonly persisted: boolean;
  readonly status: StorageStatus;
}

export interface ClearOperationOutcome {
  readonly cleared: boolean;
  readonly persisted: boolean;
  readonly status: StorageStatus;
}

/**
 * Framework-independent persistence contract for Almost100 game results and legacy migration.
 */
export interface StorageAdapter {
  saveResult(result: GameResult): SaveResultOutcome;
  getHistory(group: RecordGroup): readonly GameResult[];
  getBest(group: RecordGroup): GameResult | null;
  getGroups(): readonly RecordGroup[];
  clearGroup(group: RecordGroup): ClearOperationOutcome;
  clearAll(): ClearOperationOutcome;
  getStorageStatus(): StorageStatus;
  migrateLegacyV1(): LegacyMigrationOutcome;
  getLegacyHistory(gameId: LegacyGameId): readonly LegacyScoreRecord[];
  getLegacyBest(gameId: LegacyGameId): LegacyScoreRecord | null;
  getMigrationStatus(): LegacyMigrationInfo;
  clearLegacyHistory(): ClearOperationOutcome;
}
