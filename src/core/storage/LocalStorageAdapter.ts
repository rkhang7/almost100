import {
  getRecordGroup,
  isGameResult,
  type GameResult,
  type RecordGroup,
} from '../results/index.ts';
import {
  RecordStore,
  areRecordGroupsEqual,
  isPlainObject,
  normalizeRecordGroup,
  parseAndRecoverV2Document,
} from './StorageAdapter.ts';
import {
  STORAGE_KEY_V2,
  type ClearOperationOutcome,
  type KeyValueStorage,
  type SaveResultOutcome,
  type StorageAdapter,
  type StorageFailureReason,
  type StorageGroupRecord,
  type StorageMode,
  type StorageStatus,
} from './storage.types.ts';

export interface LocalStorageAdapterOptions {
  readonly storage?: KeyValueStorage | null;
}

type PersistedDocumentState = 'valid-v2' | 'protected';

function isValidKeyValueStorage(candidate: unknown): candidate is KeyValueStorage {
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

function classifyAccessError(error: unknown): StorageFailureReason {
  if (error !== null && typeof error === 'object') {
    const err = error as { name?: unknown; code?: unknown };
    if (err.name === 'SecurityError' || err.code === 18) {
      return 'security';
    }
  }
  return 'unavailable';
}

function classifyWriteError(error: unknown): StorageFailureReason {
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

function resolveDefaultStorage():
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
 * Validates constructor options before any storage access occurs,
 * rejecting any explicitly supplied unsupported `storageKey` override.
 */
function assertSafeAdapterOptions(options?: LocalStorageAdapterOptions): void {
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
 * Persistent `StorageAdapter` backed by an injectable `KeyValueStorage` (such as `localStorage`),
 * strictly scoped to `STORAGE_KEY_V2`, maintaining a synchronized in-memory snapshot and
 * protecting unsupported or corrupted documents from destructive writes or removals.
 */
export class LocalStorageAdapter implements StorageAdapter {
  private readonly store = new RecordStore();
  private storage: KeyValueStorage | null = null;
  private mode: StorageMode = 'memory';
  private reason: StorageFailureReason | null = 'unavailable';
  private persistedState: PersistedDocumentState = 'protected';

  public constructor(options?: LocalStorageAdapterOptions) {
    assertSafeAdapterOptions(options);
    this.initialize(options);
  }

  private validateRawV2Document(
    raw: unknown,
  ):
    | { readonly ok: true; readonly groups: readonly StorageGroupRecord[] }
    | {
        readonly ok: false;
        readonly reason: 'corrupted-data' | 'unsupported-version';
        readonly recoveredGroups?: readonly StorageGroupRecord[];
      } {
    if (typeof raw !== 'string') {
      return { ok: false, reason: 'corrupted-data' };
    }

    const parsed = parseAndRecoverV2Document(raw);
    if (!parsed.ok) {
      return { ok: false, reason: parsed.reason };
    }

    if (hasPartialCorruptionInV2Document(raw)) {
      return { ok: false, reason: 'corrupted-data', recoveredGroups: parsed.groups };
    }

    return { ok: true, groups: parsed.groups };
  }

  private initialize(options?: LocalStorageAdapterOptions): void {
    if (options !== undefined && Object.hasOwn(options, 'storage')) {
      if (!isValidKeyValueStorage(options.storage)) {
        this.storage = null;
        this.mode = 'memory';
        this.reason = 'unavailable';
        this.persistedState = 'protected';
        return;
      }
      this.storage = options.storage;
    } else {
      const resolved = resolveDefaultStorage();
      if (!resolved.ok) {
        this.storage = null;
        this.mode = 'memory';
        this.reason = resolved.reason;
        this.persistedState = 'protected';
        return;
      }
      this.storage = resolved.storage;
    }

    let raw: string | null;
    try {
      raw = this.storage.getItem(STORAGE_KEY_V2);
    } catch (error) {
      this.mode = 'memory';
      this.reason = classifyAccessError(error);
      this.persistedState = 'protected';
      return;
    }

    if (raw === null) {
      this.mode = 'persistent';
      this.reason = null;
      this.persistedState = 'valid-v2';
      return;
    }

    const validated = this.validateRawV2Document(raw);
    if (!validated.ok) {
      if (validated.recoveredGroups !== undefined) {
        this.store.loadGroups(validated.recoveredGroups);
      }
      this.mode = 'memory';
      this.reason = validated.reason;
      this.persistedState = 'protected';
      return;
    }

    this.store.loadGroups(validated.groups);
    this.mode = 'persistent';
    this.reason = null;
    this.persistedState = 'valid-v2';
  }

  private revalidatePersistedDocument(): boolean {
    if (this.storage === null || this.persistedState !== 'valid-v2') {
      return false;
    }

    let raw: string | null;
    try {
      raw = this.storage.getItem(STORAGE_KEY_V2);
    } catch (error) {
      this.mode = 'memory';
      this.reason = classifyAccessError(error);
      this.persistedState = 'protected';
      return false;
    }

    if (raw === null) {
      return true;
    }

    const validated = this.validateRawV2Document(raw);
    if (!validated.ok) {
      this.mode = 'memory';
      this.reason = validated.reason;
      this.persistedState = 'protected';
      return false;
    }

    return true;
  }

  private persistSnapshot(): boolean {
    if (
      this.mode !== 'persistent' ||
      this.storage === null ||
      this.persistedState !== 'valid-v2'
    ) {
      return false;
    }

    if (!this.revalidatePersistedDocument()) {
      return false;
    }

    try {
      const serialized = JSON.stringify(this.store.toDocument());
      this.storage.setItem(STORAGE_KEY_V2, serialized);
      return true;
    } catch (error) {
      this.mode = 'memory';
      const failureReason = classifyWriteError(error);
      this.reason = failureReason;
      if (failureReason === 'security') {
        this.persistedState = 'protected';
      }
      return false;
    }
  }

  public saveResult(result: GameResult): SaveResultOutcome {
    const saved = this.store.saveResult(result);
    const persisted = this.persistSnapshot();
    return {
      result: saved.result,
      group: saved.group,
      decision: saved.decision,
      persisted,
      status: this.getStorageStatus(),
    };
  }

  public getHistory(group: RecordGroup): readonly GameResult[] {
    return this.store.getHistory(group);
  }

  public getBest(group: RecordGroup): GameResult | null {
    return this.store.getBest(group);
  }

  public getGroups(): readonly RecordGroup[] {
    return this.store.getGroups();
  }

  public clearGroup(group: RecordGroup): ClearOperationOutcome {
    const cleared = this.store.clearGroup(group);
    if (!cleared) {
      return {
        cleared: false,
        persisted: this.mode === 'persistent',
        status: this.getStorageStatus(),
      };
    }
    const persisted = this.persistSnapshot();
    return {
      cleared: true,
      persisted,
      status: this.getStorageStatus(),
    };
  }

  public clearAll(): ClearOperationOutcome {
    this.store.clearAll();

    if (this.storage === null || this.persistedState !== 'valid-v2') {
      return {
        cleared: true,
        persisted: false,
        status: this.getStorageStatus(),
      };
    }

    if (!this.revalidatePersistedDocument()) {
      return {
        cleared: true,
        persisted: false,
        status: this.getStorageStatus(),
      };
    }

    try {
      this.storage.removeItem(STORAGE_KEY_V2);
      this.mode = 'persistent';
      this.reason = null;
      return {
        cleared: true,
        persisted: true,
        status: this.getStorageStatus(),
      };
    } catch (error) {
      this.mode = 'memory';
      const failureReason = classifyWriteError(error);
      this.reason = failureReason;
      if (failureReason === 'security') {
        this.persistedState = 'protected';
      }
      return {
        cleared: true,
        persisted: false,
        status: this.getStorageStatus(),
      };
    }
  }

  public getStorageStatus(): StorageStatus {
    return {
      mode: this.mode,
      isPersistent: this.mode === 'persistent',
      reason: this.reason,
    };
  }
}
