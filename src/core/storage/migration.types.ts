import type { StorageFailureReason, StorageStatus } from './storage.types.ts';

/**
 * Legacy Version 1 localStorage key used by the playable prototype.
 * Migration reads this key only and never modifies or deletes it.
 */
export const LEGACY_STORAGE_KEY_V1 = 'almost100.playful.v1';

export const LEGACY_SOURCE_VERSION = 1 as const;
export const LEGACY_MIGRATION_VERSION = 1 as const;
export const MAX_LEGACY_HISTORY_PER_GAME = 20;

export const LEGACY_GAME_IDS = [
  'perfect-circle',
  'find-center',
  'perfect-second',
] as const;

export type LegacyGameId = (typeof LEGACY_GAME_IDS)[number];

export type LegacyRecordSource = 'legacy-v1';

/**
 * Strongly typed record representing a single valid historical V1 entry.
 * Intentionally excludes modern `GameResult` fields (such as `rawError`, `scale`,
 * `inputType`, `playedAt`, or `isPerfect`) so missing gameplay data is never fabricated.
 */
export interface LegacyScoreRecord {
  readonly gameId: LegacyGameId;
  readonly score: number;
  readonly sourceIndex: number;
  readonly source: LegacyRecordSource;
}

export interface LegacyGameHistory {
  readonly gameId: LegacyGameId;
  readonly history: readonly LegacyScoreRecord[];
  readonly best: LegacyScoreRecord | null;
}

export type LegacyPersistedStatus = 'completed' | 'cleared';

export type LegacyMigrationState = 'not-migrated' | 'completed' | 'cleared';

export interface LegacyMigrationInfo {
  readonly sourceVersion: typeof LEGACY_SOURCE_VERSION;
  readonly migrationVersion: typeof LEGACY_MIGRATION_VERSION;
  readonly status: LegacyMigrationState;
  readonly importedCount: number;
  readonly skippedCount: number;
  readonly isSuppressed: boolean;
}

export interface LegacyStorageSection {
  readonly sourceVersion: typeof LEGACY_SOURCE_VERSION;
  readonly migrationVersion: typeof LEGACY_MIGRATION_VERSION;
  readonly status: LegacyPersistedStatus;
  readonly importedCount: number;
  readonly skippedCount: number;
  readonly games: readonly LegacyGameHistory[];
}

export type LegacyMigrationStatus =
  | 'migrated'
  | 'already-migrated'
  | 'no-source'
  | 'invalid-source'
  | 'no-valid-records'
  | 'protected-target'
  | 'storage-unavailable'
  | 'write-failed'
  | 'conflict';

export interface LegacyMigrationCounters {
  readonly totalEntries: number;
  readonly validEntries: number;
  readonly skippedEntries: number;
  readonly retainedHistoryEntries: number;
  readonly importedGames: number;
}

export interface LegacyMigrationOutcome {
  readonly status: LegacyMigrationStatus;
  readonly migrated: boolean;
  readonly wroteToStorage: boolean;
  readonly counters: LegacyMigrationCounters;
  readonly migrationInfo: LegacyMigrationInfo;
  readonly storageStatus: StorageStatus;
  readonly failureReason: StorageFailureReason | null;
}

export interface LegacyParseSuccess {
  readonly ok: true;
  readonly records: readonly LegacyScoreRecord[];
  readonly games: readonly LegacyGameHistory[];
  readonly counters: LegacyMigrationCounters;
}

export interface LegacyParseError {
  readonly ok: false;
  readonly reason: 'invalid-source';
  readonly counters: LegacyMigrationCounters;
}

export type LegacyParseOutcome = LegacyParseSuccess | LegacyParseError;

export type LegacySectionValidationOutcome =
  | { readonly ok: true; readonly section: LegacyStorageSection }
  | { readonly ok: false; readonly reason: 'corrupted-data' | 'unsupported-version' };
