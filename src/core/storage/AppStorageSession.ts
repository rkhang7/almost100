import type { GameResult, RecordGroup } from '../results/index.ts';
import { LocalStorageAdapter } from './LocalStorageAdapter.ts';
import type {
  LegacyGameId,
  LegacyMigrationInfo,
  LegacyMigrationOutcome,
  LegacyScoreRecord,
} from './migration.types.ts';
import type {
  ClearOperationOutcome,
  KeyValueStorage,
  SaveResultOutcome,
  StorageAdapter,
  StorageStatus,
} from './storage.types.ts';

export type AppStorageListener = () => void;

export interface AppStorageSessionOptions {
  readonly adapterFactory?: () => StorageAdapter;
  readonly storage?: KeyValueStorage | null;
}

/**
 * Application-level coordinator wrapping a single `StorageAdapter` instance.
 *
 * Guarantees:
 * - Explicit, one-time client-side initialization & legacy V1->V2 migration.
 * - No duplicate migration across React Strict Mode remounts.
 * - No automatic retry of destructive writes after a conflict or protected state.
 * - Shared adapter instance across client-side routes with reactive notifications.
 */
export class AppStorageSession {
  private readonly adapterFactory: () => StorageAdapter;
  private readonly listeners = new Set<AppStorageListener>();
  private adapter: StorageAdapter;
  private wrappedAdapter: StorageAdapter;
  private initialized = false;
  private migrationOutcome: LegacyMigrationOutcome | null = null;
  private revision = 0;

  public constructor(options?: AppStorageSessionOptions) {
    if (options?.adapterFactory) {
      this.adapterFactory = options.adapterFactory;
    } else if (options && Object.hasOwn(options, 'storage')) {
      const injectedStorage = options.storage;
      this.adapterFactory = () =>
        new LocalStorageAdapter({ storage: injectedStorage });
    } else {
      this.adapterFactory = () => new LocalStorageAdapter();
    }

    this.adapter = this.adapterFactory();
    this.wrappedAdapter = this.createNotifyingAdapter();
  }

  private notify(): void {
    this.revision += 1;
    for (const listener of Array.from(this.listeners)) {
      listener();
    }
  }

  private createNotifyingAdapter(): StorageAdapter {
    return {
      saveResult: (result: GameResult): SaveResultOutcome => {
        const outcome = this.adapter.saveResult(result);
        this.notify();
        return outcome;
      },
      getHistory: (group: RecordGroup): readonly GameResult[] =>
        this.adapter.getHistory(group),
      getBest: (group: RecordGroup): GameResult | null =>
        this.adapter.getBest(group),
      getGroups: (): readonly RecordGroup[] => this.adapter.getGroups(),
      clearGroup: (group: RecordGroup): ClearOperationOutcome => {
        const outcome = this.adapter.clearGroup(group);
        this.notify();
        return outcome;
      },
      clearAll: (): ClearOperationOutcome => {
        const outcome = this.adapter.clearAll();
        this.notify();
        return outcome;
      },
      getStorageStatus: (): StorageStatus => this.adapter.getStorageStatus(),
      migrateLegacyV1: (): LegacyMigrationOutcome => {
        if (!this.initialized) {
          return this.ensureInitialized();
        }
        return this.migrationOutcome ?? this.adapter.migrateLegacyV1();
      },
      getLegacyHistory: (gameId: LegacyGameId): readonly LegacyScoreRecord[] =>
        this.adapter.getLegacyHistory(gameId),
      getLegacyBest: (gameId: LegacyGameId): LegacyScoreRecord | null =>
        this.adapter.getLegacyBest(gameId),
      getMigrationStatus: (): LegacyMigrationInfo =>
        this.adapter.getMigrationStatus(),
      clearLegacyHistory: (): ClearOperationOutcome => {
        const outcome = this.adapter.clearLegacyHistory();
        this.notify();
        return outcome;
      },
    };
  }

  /**
   * Explicitly initializes storage and performs idempotent V1->V2 migration once
   * per session. Subsequent calls (including React Strict Mode remounts) return
   * the cached migration outcome without re-running writes or retrying conflicts.
   */
  public ensureInitialized(): LegacyMigrationOutcome {
    if (this.initialized && this.migrationOutcome !== null) {
      return this.migrationOutcome;
    }

    this.initialized = true;
    const outcome = this.adapter.migrateLegacyV1();
    this.migrationOutcome = outcome;
    this.notify();
    return outcome;
  }

  /**
   * Reloads storage from the backing store after an explicit user confirmation,
   * replacing the in-memory snapshot with the latest persisted state.
   */
  public reloadFromStorage(): LegacyMigrationOutcome {
    this.adapter = this.adapterFactory();
    this.wrappedAdapter = this.createNotifyingAdapter();
    this.initialized = true;
    const outcome = this.adapter.migrateLegacyV1();
    this.migrationOutcome = outcome;
    this.notify();
    return outcome;
  }

  public isInitialized(): boolean {
    return this.initialized;
  }

  public getRevision(): number {
    return this.revision;
  }

  public getMigrationOutcome(): LegacyMigrationOutcome | null {
    return this.migrationOutcome;
  }

  /**
   * Returns the shared `StorageAdapter` facade whose mutations notify subscribers.
   */
  public getAdapter(): StorageAdapter {
    return this.wrappedAdapter;
  }

  public subscribe(listener: AppStorageListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

let sharedBrowserSession: AppStorageSession | null = null;

/**
 * Returns the browser-wide shared `AppStorageSession`.
 * Must only be called in client-side effects or event handlers (never during SSR).
 */
export function getSharedAppStorageSession(): AppStorageSession {
  if (sharedBrowserSession === null) {
    sharedBrowserSession = new AppStorageSession();
  }
  return sharedBrowserSession;
}

/**
 * Resets the module-level browser session (for isolated test harnesses only).
 */
export function resetSharedAppStorageSessionForTests(): void {
  sharedBrowserSession = null;
}
