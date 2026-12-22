import {
  getRecordGroup,
  isGameResult,
  type RecordGroup,
} from '../results/index.ts';
import {
  ZERO_LEGACY_COUNTERS,
  parseLegacyV1Json,
} from './LegacyMigrationParser.ts';
import {
  RecordStore,
  areRecordGroupsEqual,
  isPlainObject,
  normalizeRecordGroup,
  parseAndRecoverV2Document,
} from './StorageAdapter.ts';
import {
  LEGACY_MIGRATION_VERSION,
  LEGACY_SOURCE_VERSION,
  LEGACY_STORAGE_KEY_V1,
  type LegacyMigrationCounters,
  type LegacyMigrationInfo,
  type LegacyMigrationOutcome,
  type LegacyStorageSection,
} from './migration.types.ts';
import {
  STORAGE_KEY_V2,
  type KeyValueStorage,
  type StorageAdapter,
  type StorageDocumentV2,
  type StorageFailureReason,
  type StorageGroupRecord,
  type StorageStatus,
} from './storage.types.ts';

export type PersistedDocumentState = 'valid-v2' | 'protected';

export type V2RawValidationResult =
  | {
      readonly ok: true;
      readonly groups: readonly StorageGroupRecord[];
      readonly legacy?: LegacyStorageSection;
    }
  | {
      readonly ok: false;
      readonly reason: 'corrupted-data' | 'unsupported-version';
      readonly recoveredGroups?: readonly StorageGroupRecord[];
      readonly recoveredLegacy?: LegacyStorageSection;
    };

export interface LegacyMigrationExecutionContext {
  readonly storage: KeyValueStorage | null;
  readonly persistedState: PersistedDocumentState;
  readonly storageStatus: StorageStatus;
  readonly lastSyncedRawV2: string | null;
  readonly store: RecordStore;
  readonly onSyncSuccess: (serialized: string, legacy: LegacyStorageSection) => void;
  readonly onProtectedTarget: (
    reason: 'corrupted-data' | 'unsupported-version',
  ) => void;
  readonly onConflict: () => void;
  readonly onWriteFailure: (reason: StorageFailureReason) => void;
}

export type V2BaselineRevalidationResult =
  | { readonly ok: true; readonly currentRaw: string | null }
  | {
      readonly ok: false;
      readonly reason: StorageFailureReason;
      readonly currentRaw: string | null;
    };

export function isValidKeyValueStorage(candidate: unknown): candidate is KeyValueStorage {
  if (candidate === null || typeof candidate !== 'object') {
    return false;
  }
  const obj = candidate as Partial<KeyValueStorage>;
  return (
    typeof obj.getItem === 'function' &&
    typeof obj.setItem === 'function' &&
    typeof obj.removeItem === 'function'
  );
}

export function classifyAccessError(error: unknown): StorageFailureReason {
  if (error !== null && typeof error === 'object') {
    const err = error as { name?: unknown; code?: unknown };
    if (err.name === 'SecurityError' || err.code === 18) {
      return 'security';
    }
  }
  return 'unavailable';
}

export function classifyWriteError(error: unknown): StorageFailureReason {
  if (error !== null && typeof error === 'object') {
    const err = error as { name?: unknown; code?: unknown };
    if (err.name === 'SecurityError' || err.code === 18) {
      return 'security';
    }
    if (
      err.name === 'QuotaExceededError' ||
      err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      err.code === 22 ||
      err.code === 1014
    ) {
      return 'quota';
    }
  }
  return 'write-failed';
}

export function resolveDefaultStorage():
  | { readonly ok: true; readonly storage: KeyValueStorage }
  | { readonly ok: false; readonly reason: StorageFailureReason } {
  try {
    if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) {
      return { ok: false, reason: 'unavailable' };
    }
    const candidate: unknown = globalThis.localStorage;
    if (!isValidKeyValueStorage(candidate)) {
      return { ok: false, reason: 'unavailable' };
    }
    return { ok: true, storage: candidate };
  } catch (error) {
    return { ok: false, reason: classifyAccessError(error) };
  }
}

/**
 * Validates adapter options before any storage access occurs, rejecting any
 * explicitly supplied `storageKey` override other than `STORAGE_KEY_V2`.
 */
export function assertSafeStorageOptions(options?: {
  readonly storage?: KeyValueStorage | null;
}): void {
  if (options === undefined) {
    return;
  }
  if (!isPlainObject(options)) {
    throw new TypeError('LocalStorageAdapter options must be a plain object when provided');
  }
  const rawOptions: Record<string, unknown> = options;
  if (Object.hasOwn(rawOptions, 'storageKey')) {
    if (typeof rawOptions.storageKey !== 'string') {
      throw new TypeError(
        `Unsupported storageKey; LocalStorageAdapter is restricted to ${STORAGE_KEY_V2}`,
      );
    }
    if (rawOptions.storageKey !== STORAGE_KEY_V2) {
      throw new RangeError(
        `Unsupported storageKey "${rawOptions.storageKey}"; LocalStorageAdapter is restricted to ${STORAGE_KEY_V2}`,
      );
    }
  }
}

/**
 * Detects whether a parsed V2 JSON document contains any rejected or malformed
 * group/history/best entries so recovery remains strictly non-destructive.
 */
function hasPartialCorruptionInV2Document(rawJson: string): boolean {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return true;
  }

  if (!isPlainObject(parsed) || !Array.isArray(parsed.groups)) {
    return true;
  }

  for (const rawEntry of parsed.groups) {
    if (!isPlainObject(rawEntry)) {
      return true;
    }

    let group: RecordGroup;
    try {
      group = normalizeRecordGroup(rawEntry.group);
    } catch {
      return true;
    }

    if (!Array.isArray(rawEntry.history)) {
      return true;
    }
    for (const rawItem of rawEntry.history) {
      if (!isGameResult(rawItem) || !areRecordGroupsEqual(getRecordGroup(rawItem), group)) {
        return true;
      }
    }

    if (rawEntry.best !== null) {
      if (
        !isGameResult(rawEntry.best) ||
        !areRecordGroupsEqual(getRecordGroup(rawEntry.best), group)
      ) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Validates raw V2 storage payloads, protecting unknown schema versions,
 * unknown migration versions, corrupted JSON, and partially corrupted V2 records.
 */
export function validateRawV2Document(raw: unknown): V2RawValidationResult {
  if (typeof raw !== 'string') {
    return { ok: false, reason: 'corrupted-data' };
  }

  const parsed = parseAndRecoverV2Document(raw);
  if (!parsed.ok) {
    return { ok: false, reason: parsed.reason };
  }

  if (parsed.hasCorruptedLegacy || hasPartialCorruptionInV2Document(raw)) {
    if (parsed.legacy !== undefined) {
      return {
        ok: false,
        reason: 'corrupted-data',
        recoveredGroups: parsed.groups,
        recoveredLegacy: parsed.legacy,
      };
    }
    return {
      ok: false,
      reason: 'corrupted-data',
      recoveredGroups: parsed.groups,
    };
  }

  if (parsed.legacy !== undefined) {
    return { ok: true, groups: parsed.groups, legacy: parsed.legacy };
  }
  return { ok: true, groups: parsed.groups };
}

/**
 * Shared optimistic conflict and integrity revalidation for `STORAGE_KEY_V2`.
 * Checks storage readability, preserves corrupted/unsupported-version protection,
 * and rejects any underlying snapshot mismatch against `expectedRawV2` with `'conflict'`.
 */
export function revalidateV2Baseline(
  storage: KeyValueStorage,
  expectedRawV2: string | null,
): V2BaselineRevalidationResult {
  let currentRaw: string | null;
  try {
    currentRaw = storage.getItem(STORAGE_KEY_V2);
  } catch (error) {
    return {
      ok: false,
      reason: classifyAccessError(error),
      currentRaw: null,
    };
  }

  if (currentRaw !== expectedRawV2) {
    if (currentRaw !== null) {
      const validated = validateRawV2Document(currentRaw);
      if (!validated.ok) {
        return {
          ok: false,
          reason: validated.reason,
          currentRaw,
        };
      }
    }
    return {
      ok: false,
      reason: 'conflict',
      currentRaw,
    };
  }

  if (currentRaw !== null) {
    const validated = validateRawV2Document(currentRaw);
    if (!validated.ok) {
      return {
        ok: false,
        reason: validated.reason,
        currentRaw,
      };
    }
  }

  return {
    ok: true,
    currentRaw,
  };
}

export function createUnmigratedInfo(): LegacyMigrationInfo {
  return {
    sourceVersion: LEGACY_SOURCE_VERSION,
    migrationVersion: LEGACY_MIGRATION_VERSION,
    status: 'not-migrated',
    importedCount: 0,
    skippedCount: 0,
    isSuppressed: false,
  };
}

function buildOutcome(
  status: LegacyMigrationOutcome['status'],
  migrated: boolean,
  wroteToStorage: boolean,
  counters: LegacyMigrationCounters,
  migrationInfo: LegacyMigrationInfo,
  storageStatus: StorageStatus,
  failureReason: StorageFailureReason | null,
): LegacyMigrationOutcome {
  return {
    status,
    migrated,
    wroteToStorage,
    counters,
    migrationInfo,
    storageStatus,
    failureReason,
  };
}

/**
 * Executes a single explicit, idempotent, non-destructive migration from
 * `almost100.playful.v1` into `almost100.playful.v2`.
 *
 * Note: Browser `localStorage` does not provide transactional compare-and-swap
 * across tabs. Pre-commit destination re-reading detects concurrent changes
 * within the same execution window and aborts with `'conflict'` instead of
 * overwriting newer V2 records.
 */
export function executeLegacyV1Migration(
  ctx: LegacyMigrationExecutionContext,
): LegacyMigrationOutcome {
  const zeroCounters = { ...ZERO_LEGACY_COUNTERS };

  if (ctx.storage === null) {
    const reason = ctx.storageStatus.reason ?? 'unavailable';
    return buildOutcome(
      'storage-unavailable',
      false,
      false,
      zeroCounters,
      ctx.store.getMigrationStatus(),
      ctx.storageStatus,
      reason,
    );
  }

  if (ctx.persistedState === 'protected') {
    const reason = ctx.storageStatus.reason;
    if (reason === 'security' || reason === 'unavailable') {
      return buildOutcome(
        'storage-unavailable',
        false,
        false,
        zeroCounters,
        ctx.store.getMigrationStatus(),
        ctx.storageStatus,
        reason,
      );
    }
    if (reason === 'conflict') {
      return buildOutcome(
        'conflict',
        false,
        false,
        zeroCounters,
        ctx.store.getMigrationStatus(),
        ctx.storageStatus,
        'conflict',
      );
    }
    return buildOutcome(
      'protected-target',
      false,
      false,
      zeroCounters,
      ctx.store.getMigrationStatus(),
      ctx.storageStatus,
      reason,
    );
  }

  const preReadCheck = revalidateV2Baseline(ctx.storage, ctx.lastSyncedRawV2);
  if (!preReadCheck.ok) {
    if (
      preReadCheck.reason === 'corrupted-data' ||
      preReadCheck.reason === 'unsupported-version'
    ) {
      ctx.onProtectedTarget(preReadCheck.reason);
      return buildOutcome(
        'protected-target',
        false,
        false,
        zeroCounters,
        ctx.store.getMigrationStatus(),
        { mode: 'memory', isPersistent: false, reason: preReadCheck.reason },
        preReadCheck.reason,
      );
    }
    if (preReadCheck.reason === 'conflict') {
      ctx.onConflict();
      return buildOutcome(
        'conflict',
        false,
        false,
        zeroCounters,
        ctx.store.getMigrationStatus(),
        { mode: 'memory', isPersistent: false, reason: 'conflict' },
        'conflict',
      );
    }
    return buildOutcome(
      'storage-unavailable',
      false,
      false,
      zeroCounters,
      ctx.store.getMigrationStatus(),
      ctx.storageStatus,
      preReadCheck.reason,
    );
  }
  const preReadRawV2 = preReadCheck.currentRaw;

  const currentInfo = ctx.store.getMigrationStatus();
  if (currentInfo.status === 'completed' || currentInfo.status === 'cleared') {
    return buildOutcome(
      'already-migrated',
      false,
      false,
      zeroCounters,
      currentInfo,
      ctx.storageStatus,
      null,
    );
  }

  let rawV1: string | null;
  try {
    rawV1 = ctx.storage.getItem(LEGACY_STORAGE_KEY_V1);
  } catch (error) {
    const reason = classifyAccessError(error);
    return buildOutcome(
      'storage-unavailable',
      false,
      false,
      zeroCounters,
      currentInfo,
      ctx.storageStatus,
      reason,
    );
  }

  if (rawV1 === null) {
    return buildOutcome(
      'no-source',
      false,
      false,
      zeroCounters,
      currentInfo,
      ctx.storageStatus,
      null,
    );
  }

  const parsedV1 = parseLegacyV1Json(rawV1);
  if (!parsedV1.ok) {
    return buildOutcome(
      'invalid-source',
      false,
      false,
      parsedV1.counters,
      currentInfo,
      ctx.storageStatus,
      null,
    );
  }

  if (parsedV1.counters.validEntries === 0) {
    return buildOutcome(
      'no-valid-records',
      false,
      false,
      parsedV1.counters,
      currentInfo,
      ctx.storageStatus,
      null,
    );
  }

  const candidateLegacy: LegacyStorageSection = {
    sourceVersion: LEGACY_SOURCE_VERSION,
    migrationVersion: LEGACY_MIGRATION_VERSION,
    status: 'completed',
    importedCount: parsedV1.counters.validEntries,
    skippedCount: parsedV1.counters.skippedEntries,
    games: parsedV1.games,
  };

  const baseDocument = ctx.store.toDocument();
  const candidateDocument: StorageDocumentV2 = {
    schemaVersion: baseDocument.schemaVersion,
    groups: baseDocument.groups,
    legacy: candidateLegacy,
  };
  const serialized = JSON.stringify(candidateDocument);

  const confirmCheck = revalidateV2Baseline(ctx.storage, preReadRawV2);
  if (!confirmCheck.ok) {
    if (
      confirmCheck.reason === 'corrupted-data' ||
      confirmCheck.reason === 'unsupported-version'
    ) {
      ctx.onProtectedTarget(confirmCheck.reason);
      return buildOutcome(
        'protected-target',
        false,
        false,
        parsedV1.counters,
        currentInfo,
        { mode: 'memory', isPersistent: false, reason: confirmCheck.reason },
        confirmCheck.reason,
      );
    }
    if (confirmCheck.reason === 'conflict') {
      ctx.onConflict();
      return buildOutcome(
        'conflict',
        false,
        false,
        parsedV1.counters,
        currentInfo,
        { mode: 'memory', isPersistent: false, reason: 'conflict' },
        'conflict',
      );
    }
    return buildOutcome(
      'storage-unavailable',
      false,
      false,
      parsedV1.counters,
      currentInfo,
      ctx.storageStatus,
      confirmCheck.reason,
    );
  }

  try {
    ctx.storage.setItem(STORAGE_KEY_V2, serialized);
  } catch (error) {
    const failureReason = classifyWriteError(error);
    ctx.onWriteFailure(failureReason);
    return buildOutcome(
      'write-failed',
      false,
      false,
      parsedV1.counters,
      ctx.store.getMigrationStatus(),
      { mode: 'memory', isPersistent: false, reason: failureReason },
      failureReason,
    );
  }

  ctx.onSyncSuccess(serialized, candidateLegacy);
  return buildOutcome(
    'migrated',
    true,
    true,
    parsedV1.counters,
    ctx.store.getMigrationStatus(),
    { mode: 'persistent', isPersistent: true, reason: null },
    null,
  );
}

function isStorageAdapterInstance(value: unknown): value is StorageAdapter {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const candidate = value as Partial<StorageAdapter>;
  return (
    typeof candidate.migrateLegacyV1 === 'function' &&
    typeof candidate.getStorageStatus === 'function'
  );
}

/**
 * Explicit migration entry point accepting either an existing `StorageAdapter`
 * or `{ storage }` options. Never runs at module import time.
 */
export function migrateLegacyV1(
  target?: StorageAdapter | { readonly storage?: KeyValueStorage | null },
): LegacyMigrationOutcome {
  if (isStorageAdapterInstance(target)) {
    return target.migrateLegacyV1();
  }

  assertSafeStorageOptions(target);

  let storage: KeyValueStorage | null = null;
  let mode: StorageStatus['mode'] = 'memory';
  let reason: StorageFailureReason | null = 'unavailable';
  let persistedState: PersistedDocumentState = 'protected';
  let lastSyncedRawV2: string | null = null;
  const store = new RecordStore();

  if (target !== undefined && Object.hasOwn(target, 'storage')) {
    if (isValidKeyValueStorage(target.storage)) {
      storage = target.storage;
    }
  } else {
    const resolved = resolveDefaultStorage();
    if (resolved.ok) {
      storage = resolved.storage;
    } else {
      reason = resolved.reason;
    }
  }

  if (storage !== null) {
    let readFailed = false;
    let raw: string | null = null;
    try {
      raw = storage.getItem(STORAGE_KEY_V2);
    } catch (error) {
      readFailed = true;
      reason = classifyAccessError(error);
    }

    if (!readFailed) {
      if (raw === null) {
        mode = 'persistent';
        reason = null;
        persistedState = 'valid-v2';
        lastSyncedRawV2 = null;
      } else {
        const validated = validateRawV2Document(raw);
        if (!validated.ok) {
          if (validated.recoveredGroups !== undefined) {
            store.loadGroups(validated.recoveredGroups, validated.recoveredLegacy);
          }
          mode = 'memory';
          reason = validated.reason;
          persistedState = 'protected';
          lastSyncedRawV2 = raw;
        } else {
          store.loadGroups(validated.groups, validated.legacy);
          mode = 'persistent';
          reason = null;
          persistedState = 'valid-v2';
          lastSyncedRawV2 = raw;
        }
      }
    }
  }

  return executeLegacyV1Migration({
    storage,
    persistedState,
    storageStatus: {
      mode,
      isPersistent: mode === 'persistent',
      reason,
    },
    lastSyncedRawV2,
    store,
    onSyncSuccess(_serialized, legacy) {
      store.setLegacy(legacy);
      mode = 'persistent';
      reason = null;
    },
    onProtectedTarget(protectedReason) {
      mode = 'memory';
      reason = protectedReason;
      persistedState = 'protected';
    },
    onConflict() {
      mode = 'memory';
      reason = 'conflict';
      persistedState = 'protected';
    },
    onWriteFailure(writeReason) {
      mode = 'memory';
      reason = writeReason;
      if (writeReason === 'security') {
        persistedState = 'protected';
      }
    },
  });
}
