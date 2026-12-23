'use client';

import { useAppStorage } from '../../hooks/useAppStorage.ts';

/**
 * Ensures explicit client-side storage initialization and idempotent legacy
 * V1->V2 migration executes once per browser session regardless of entry route.
 */
export function StorageBootstrap() {
  useAppStorage();
  return null;
}
