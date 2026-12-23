'use client';

import { useMemo } from 'react';
import { useAppStorage } from '../../hooks/useAppStorage.ts';
import { buildHomepageGameSummaries } from '../../lib/gameNavigation.ts';
import styles from './SiteNavigation.module.css';

export interface GameCardBestSlotProps {
  readonly gameId: string;
}

export function GameCardBestSlot({ gameId }: GameCardBestSlotProps) {
  const { isReady, adapter, revision } = useAppStorage();

  const summaries = useMemo(() => {
    if (!isReady || !adapter) {
      return [];
    }
    const allSummaries = buildHomepageGameSummaries(adapter);
    return allSummaries[gameId] ?? [];
    // Recompute when storage revision updates after initialization or clearing
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady, adapter, revision, gameId]);

  if (!isReady) {
    return (
      <p className={styles.cardBestEmpty} data-testid={`home-best-empty-${gameId}`}>
        Chưa có kỷ lục trên thiết bị này
      </p>
    );
  }

  if (summaries.length === 0) {
    return (
      <p className={styles.cardBestEmpty} data-testid={`home-best-empty-${gameId}`}>
        Chưa có kỷ lục trên thiết bị này
      </p>
    );
  }

  return (
    <ul
      className={styles.cardBestList}
      aria-label="Tóm tắt kỷ lục cá nhân"
      data-testid={`home-best-list-${gameId}`}
    >
      {summaries.map((item) => (
        <li
          key={item.key}
          className={
            item.kind === 'legacy'
              ? `${styles.cardBestItem} ${styles.cardBestLegacy}`
              : styles.cardBestItem
          }
          data-best-kind={item.kind}
        >
          <span className={styles.cardBestLabel}>{item.label}:</span>
          <strong className={styles.cardBestValue}>{item.formattedScore}</strong>
        </li>
      ))}
    </ul>
  );
}
