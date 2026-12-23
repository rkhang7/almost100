'use client';

import { useCallback, useEffect, useState } from 'react';
import type { RecordGroup } from '../core/results/index.ts';
import {
  getSharedAppStorageSession,
  type AppStorageSession,
  type ClearOperationOutcome,
  type LegacyMigrationOutcome,
  type StorageAdapter,
  type StorageStatus,
} from '../core/storage/index.ts';

export interface UseAppStorageResult {
  readonly isReady: boolean;
  readonly adapter: StorageAdapter | null;
  readonly revision: number;
  readonly storageStatus: StorageStatus;
  readonly migrationOutcome: LegacyMigrationOutcome | null;
  readonly clearGroup: (group: RecordGroup) => ClearOperationOutcome | null;
  readonly clearLegacyHistory: () => ClearOperationOutcome | null;
  readonly clearAll: () => ClearOperationOutcome | null;
  readonly reloadFromStorage: () => LegacyMigrationOutcome | null;
}

const PRE_MOUNT_STORAGE_STATUS: StorageStatus = Object.freeze({
  mode: 'memory',
  isPersistent: false,
  reason: 'unavailable',
});

/**
 * Client-side hook connecting components to the shared `AppStorageSession`.
 * Performs zero `localStorage` access during SSR to prevent hydration mismatches,
 * and initializes/migrates V1->V2 records idempotently once on mount.
 */
export function useAppStorage(): UseAppStorageResult {
  const [session, setSession] = useState<AppStorageSession | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const shared = getSharedAppStorageSession();
    shared.ensureInitialized();
    setSession(shared);
    setRevision(shared.getRevision());

    const unsubscribe = shared.subscribe(() => {
      setRevision(shared.getRevision());
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const adapter = session ? session.getAdapter() : null;
  const storageStatus = adapter ? adapter.getStorageStatus() : PRE_MOUNT_STORAGE_STATUS;
  const migrationOutcome = session ? session.getMigrationOutcome() : null;

  const clearGroup = useCallback(
    (group: RecordGroup): ClearOperationOutcome | null => {
      if (!session) {
        return null;
      }
      return session.getAdapter().clearGroup(group);
    },
    [session],
  );

  const clearLegacyHistory = useCallback((): ClearOperationOutcome | null => {
    if (!session) {
      return null;
    }
    return session.getAdapter().clearLegacyHistory();
  }, [session]);

  const clearAll = useCallback((): ClearOperationOutcome | null => {
    if (!session) {
      return null;
    }
    return session.getAdapter().clearAll();
  }, [session]);

  const reloadFromStorage = useCallback((): LegacyMigrationOutcome | null => {
    if (!session) {
      return null;
    }
    return session.reloadFromStorage();
  }, [session]);

  return {
    isReady: session !== null,
    adapter,
    revision,
    storageStatus,
    migrationOutcome,
    clearGroup,
    clearLegacyHistory,
    clearAll,
    reloadFromStorage,
  };
}
