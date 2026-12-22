import type { GameResult, RecordGroup } from '../results/index.ts';
import { ZERO_LEGACY_COUNTERS } from './LegacyMigrationParser.ts';
import { RecordStore, assertValidLegacyGameId } from './StorageAdapter.ts';
import type {
  LegacyGameId,
  LegacyMigrationInfo,
  LegacyMigrationOutcome,
  LegacyScoreRecord,
} from './migration.types.ts';
import type {
  ClearOperationOutcome,
  SaveResultOutcome,
  StorageAdapter,
  StorageStatus,
} from './storage.types.ts';

/**
 * Isolated in-memory `StorageAdapter` with zero browser or global state dependencies.
 */
export class MemoryStorageAdapter implements StorageAdapter {
  private readonly store = new RecordStore();

  public saveResult(result: GameResult): SaveResultOutcome {
    const saved = this.store.saveResult(result);
    return {
      result: saved.result,
      group: saved.group,
      decision: saved.decision,
      persisted: false,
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
    return {
      cleared,
      persisted: false,
      status: this.getStorageStatus(),
    };
  }

  public clearAll(): ClearOperationOutcome {
    this.store.clearAll();
    return {
      cleared: true,
      persisted: false,
      status: this.getStorageStatus(),
    };
  }

  public getStorageStatus(): StorageStatus {
    return {
      mode: 'memory',
      isPersistent: false,
      reason: 'unavailable',
    };
  }

  public migrateLegacyV1(): LegacyMigrationOutcome {
    const status = this.getStorageStatus();
    return {
      status: 'storage-unavailable',
      migrated: false,
      wroteToStorage: false,
      counters: { ...ZERO_LEGACY_COUNTERS },
      migrationInfo: this.getMigrationStatus(),
      storageStatus: status,
      failureReason: 'unavailable',
    };
  }

  public getLegacyHistory(gameId: LegacyGameId): readonly LegacyScoreRecord[] {
    assertValidLegacyGameId(gameId);
    return this.store.getLegacyHistory(gameId);
  }

  public getLegacyBest(gameId: LegacyGameId): LegacyScoreRecord | null {
    assertValidLegacyGameId(gameId);
    return this.store.getLegacyBest(gameId);
  }

  public getMigrationStatus(): LegacyMigrationInfo {
    return this.store.getMigrationStatus();
  }

  public clearLegacyHistory(): ClearOperationOutcome {
    const cleared = this.store.clearLegacyHistory();
    return {
      cleared,
      persisted: false,
      status: this.getStorageStatus(),
    };
  }
}
