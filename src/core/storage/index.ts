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
export { MemoryStorageAdapter } from './MemoryStorageAdapter.ts';
export {
  LocalStorageAdapter,
  type LocalStorageAdapterOptions,
} from './LocalStorageAdapter.ts';

/**
 * Creates a `StorageAdapter` backed by persistent storage when available,
 * automatically falling back to safe in-memory mode when persistence is unavailable.
 */
export function createStorageAdapter(
  options?: LocalStorageAdapterOptions,
): StorageAdapter {
  return new LocalStorageAdapter(options);
}
