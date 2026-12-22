import type { GameResult, RecordGroup } from '../results/index.ts';
import {
  assertSafeStorageOptions,
  classifyAccessError,
  classifyWriteError,
  executeLegacyV1Migration,
  isValidKeyValueStorage,
  resolveDefaultStorage,
  revalidateV2Baseline,
  validateRawV2Document,
  type PersistedDocumentState,
} from './LegacyMigration.ts';
import { RecordStore } from './StorageAdapter.ts';
import type {
  LegacyGameId,
  LegacyMigrationInfo,
  LegacyMigrationOutcome,
  LegacyScoreRecord,
} from './migration.types.ts';
import {
  STORAGE_KEY_V2,
  type ClearOperationOutcome,
  type KeyValueStorage,
  type SaveResultOutcome,
  type StorageAdapter,
  type StorageFailureReason,
  type StorageMode,
  type StorageStatus,
} from './storage.types.ts';

export interface LocalStorageAdapterOptions {
  readonly storage?: KeyValueStorage | null;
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
  private lastSyncedRawV2: string | null = null;

  public constructor(options?: LocalStorageAdapterOptions) {
    assertSafeStorageOptions(options);
    this.initialize(options);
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
      this.lastSyncedRawV2 = null;
      this.mode = 'persistent';
      this.reason = null;
      this.persistedState = 'valid-v2';
      return;
    }

    const validated = validateRawV2Document(raw);
    if (!validated.ok) {
      if (validated.recoveredGroups !== undefined) {
        this.store.loadGroups(validated.recoveredGroups, validated.recoveredLegacy);
      }
      this.lastSyncedRawV2 = raw;
      this.mode = 'memory';
      this.reason = validated.reason;
      this.persistedState = 'protected';
      return;
    }

    this.store.loadGroups(validated.groups, validated.legacy);
    this.lastSyncedRawV2 = raw;
    this.mode = 'persistent';
    this.reason = null;
    this.persistedState = 'valid-v2';
  }

  private revalidatePersistedDocument(): boolean {
    if (this.storage === null || this.persistedState !== 'valid-v2') {
      return false;
    }

    const check = revalidateV2Baseline(this.storage, this.lastSyncedRawV2);
    if (!check.ok) {
      this.mode = 'memory';
      this.reason = check.reason;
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
      this.lastSyncedRawV2 = serialized;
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

    if (this.store.hasLegacyState()) {
      try {
        const serialized = JSON.stringify(this.store.toDocument());
        this.storage.setItem(STORAGE_KEY_V2, serialized);
        this.lastSyncedRawV2 = serialized;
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

    try {
      this.storage.removeItem(STORAGE_KEY_V2);
      this.lastSyncedRawV2 = null;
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

  public migrateLegacyV1(): LegacyMigrationOutcome {
    return executeLegacyV1Migration({
      storage: this.storage,
      persistedState: this.persistedState,
      storageStatus: this.getStorageStatus(),
      lastSyncedRawV2: this.lastSyncedRawV2,
      store: this.store,
      onSyncSuccess: (serialized, legacy) => {
        this.store.setLegacy(legacy);
        this.lastSyncedRawV2 = serialized;
        this.mode = 'persistent';
        this.reason = null;
      },
      onProtectedTarget: (protectedReason) => {
        this.mode = 'memory';
        this.reason = protectedReason;
        this.persistedState = 'protected';
      },
      onConflict: () => {
        this.mode = 'memory';
        this.reason = 'conflict';
        this.persistedState = 'protected';
      },
      onWriteFailure: (writeReason) => {
        this.mode = 'memory';
        this.reason = writeReason;
        if (writeReason === 'security') {
          this.persistedState = 'protected';
        }
      },
    });
  }

  public getLegacyHistory(gameId: LegacyGameId): readonly LegacyScoreRecord[] {
    return this.store.getLegacyHistory(gameId);
  }

  public getLegacyBest(gameId: LegacyGameId): LegacyScoreRecord | null {
    return this.store.getLegacyBest(gameId);
  }

  public getMigrationStatus(): LegacyMigrationInfo {
    return this.store.getMigrationStatus();
  }

  public clearLegacyHistory(): ClearOperationOutcome {
    const cleared = this.store.clearLegacyHistory();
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
}
