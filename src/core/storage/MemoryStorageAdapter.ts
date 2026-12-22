import type { GameResult, RecordGroup } from '../results/index.ts';
import { RecordStore } from './StorageAdapter.ts';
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
}
