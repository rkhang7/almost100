'use client';

import type { RecordAttemptEntry } from '../../../../lib/records.ts';
import styles from './PersonalRecords.module.css';

export interface RecentHistoryListProps {
  readonly gameId: string;
  readonly history: readonly RecordAttemptEntry[];
}

export function RecentHistoryList({
  gameId,
  history,
}: RecentHistoryListProps) {
  if (history.length === 0) {
    return null;
  }

  return (
    <div className={styles.historySection}>
      <h3 className={styles.historyHeading}>
        Lá»‹ch sá»­ gáº§n nháº¥t ({history.length}/20 lÆ°á»£t)
      </h3>
      <ol
        className={styles.historyList}
        data-testid={`history-list-${gameId}`}
      >
        {history.map((entry, index) => {
          const conciseDetail =
            entry.details.details.length > 0
              ? ` Â· ${entry.details.details[0].label}: ${entry.details.details[0].value}`
              : '';

          return (
            <li
              key={`${entry.result.playedAt}-${index}`}
              className={styles.historyItem}
              data-testid={`history-item-${gameId}`}
            >
              <div className={styles.historyMain}>
                <span className={styles.historyRank}>#{index + 1}</span>
                <strong className={styles.historyScore}>
                  {entry.details.formattedScore}
                </strong>
                {entry.isCurrentBest ? (
                  <span className={styles.historyBestPill}>Ká»· lá»¥c</span>
                ) : null}
                <span className={styles.historyError}>
                  {entry.details.primaryErrorLabel}:{' '}
                  {entry.details.primaryErrorValue}
                  {conciseDetail}
                </span>
              </div>
              <span className={styles.historyTime}>
                {entry.playedAtFormatted}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
