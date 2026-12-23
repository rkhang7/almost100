'use client';

import { useAppStorage } from '../../hooks/useAppStorage.ts';
import { describeStorageStatus } from '../../lib/gameNavigation.ts';
import styles from './SiteNavigation.module.css';

/**
 * Displays a concise non-blocking notice on the homepage when device persistence
 * is unavailable, in fallback memory mode, or in conflict.
 */
export function HomeStorageBanner() {
  const { isReady, storageStatus } = useAppStorage();

  if (!isReady) {
    return null;
  }

  const info = describeStorageStatus(storageStatus);
  if (!info.isTemporary) {
    return null;
  }

  return (
    <div
      className={styles.homeStorageBanner}
      role="status"
      aria-live="polite"
      data-testid="home-storage-banner"
    >
      {info.message}
    </div>
  );
}
