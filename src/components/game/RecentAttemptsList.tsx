'use client';

import type { GameResult } from '../../core/results/index.ts';
import { formatScoreResult } from '../../core/scoring/index.ts';
import styles from './GameShell.module.css';

export interface RecentAttemptsListProps {
  readonly attempts: readonly GameResult[];
  readonly formatDetail?: (attempt: GameResult) => string;
  readonly heading?: string;
}

/**
 * Shared compact list showing up to the latest 3 valid attempts for the
 * current compatible record group.
 */
export function RecentAttemptsList({
  attempts,
  formatDetail,
  heading = '3 lượt gần nhất',
}: RecentAttemptsListProps) {
  const visible = attempts.slice(0, 3);
  if (visible.length === 0) {
    return null;
  }

  return (
    <section
      className={styles.recentSection}
      aria-label={heading}
      data-testid="recent-attempts"
    >
      <h2 className={styles.recentHeading}>{heading}</h2>
      <ol className={styles.recentList}>
        {visible.map((attempt, index) => {
          const detail = formatDetail
            ? formatDetail(attempt)
            : attempt.summaryText;
          return (
            <li
              key={`${attempt.playedAt}-${index}`}
              className={styles.recentItem}
              data-testid="recent-attempt-item"
            >
              <span className={styles.recentDetail}>{detail}</span>
              <strong className={styles.recentScore}>
                {formatScoreResult(attempt)}
              </strong>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
