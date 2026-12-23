import {
  LocalStorageAdapter,
  type LocalStorageAdapterOptions,
} from './LocalStorageAdapter.ts';
import type { StorageAdapter } from './storage.types.ts';

export {
  STORAGE_KEY_V2,
  STORAGE_SCHEMA_VERSION,
  MAX_HISTORY_PER_GROUP,
} from './storage.types.ts';
export type {
  ClearOperationOutcome,
  KeyValueStorage,
  SaveResultOutcome,
  StorageAdapter,
  StorageDocumentV2,
  StorageFailureReason,
  StorageGroupRecord,
  StorageMode,
  StorageStatus,
} from './storage.types.ts';
export {
  LEGACY_GAME_IDS,
  LEGACY_MIGRATION_VERSION,
  LEGACY_SOURCE_VERSION,
  LEGACY_STORAGE_KEY_V1,
  MAX_LEGACY_HISTORY_PER_GAME,
} from './migration.types.ts';
export type {
  LegacyGameHistory,
  LegacyGameId,
  LegacyMigrationCounters,
  LegacyMigrationInfo,
  LegacyMigrationOutcome,
  LegacyMigrationState,
  LegacyMigrationStatus,
  LegacyParseError,
  LegacyParseOutcome,
  LegacyParseSuccess,
  LegacyPersistedStatus,
  LegacyRecordSource,
  LegacyScoreRecord,
  LegacySectionValidationOutcome,
  LegacyStorageSection,
} from './migration.types.ts';
export {
  ZERO_LEGACY_COUNTERS,
  cloneLegacyGameHistory,
  cloneLegacyScoreRecord,
  cloneLegacySection,
  isLegacyGameId,
  mapLegacyGameIndex,
  parseLegacyV1Entries,
  parseLegacyV1Json,
  validateAndCloneLegacySection,
} from './LegacyMigrationParser.ts';
export { migrateLegacyV1 } from './LegacyMigration.ts';
export { MemoryStorageAdapter } from './MemoryStorageAdapter.ts';
export {
  LocalStorageAdapter,
  type LocalStorageAdapterOptions,
} from './LocalStorageAdapter.ts';
export {
  AppStorageSession,
  getSharedAppStorageSession,
  resetSharedAppStorageSessionForTests,
  type AppStorageListener,
  type AppStorageSessionOptions,
} from './AppStorageSession.ts';

/**
 * Creates a `StorageAdapter` backed by persistent storage when available,
 * automatically falling back to safe in-memory mode when persistence is unavailable.
 */
export function createStorageAdapter(
  options?: LocalStorageAdapterOptions,
): StorageAdapter {
  return new LocalStorageAdapter(options);
}
