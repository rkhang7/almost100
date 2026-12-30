'use client';

import type {
  PerfectSecondAttemptRecord,
  PerfectSecondExtendedTrend,
} from '../../../../games/perfect-second/index.ts';
import styles from './PerfectSecondGame.module.css';

export interface RecentAttemptsProps {
  readonly attempts: readonly PerfectSecondAttemptRecord[];
  readonly trend: PerfectSecondExtendedTrend | null;
}

export function RecentAttempts({ attempts, trend }: RecentAttemptsProps) {
  if (attempts.length === 0) {
    return null;
  }

  return (
    <section
      className={styles.recentSection}
      aria-labelledby="recent-attempts-heading"
      data-testid="recent-attempts"
    >
      <h2 id="recent-attempts-heading" className={styles.recentHeading}>
        3 lÆ°á»£t gáº§n nháº¥t
      </h2>
      <ol className={styles.recentList}>
        {attempts.map((attempt, index) => {
          const badgeClass =
            attempt.direction === 'exact'
              ? `${styles.recentDeviation} ${styles.directionExact}`
              : attempt.direction === 'early'
                ? `${styles.recentDeviation} ${styles.directionEarly}`
                : `${styles.recentDeviation} ${styles.directionLate}`;

          return (
            <li
              key={`${attempt.result.playedAt}-${index}`}
              className={styles.recentItem}
              data-testid="recent-attempt-item"
              data-direction={attempt.direction}
            >
              <span className={styles.recentElapsed}>
                {attempt.formattedElapsed}
              </span>
              <span className={styles.recentMeta}>
                <span className={badgeClass}>{attempt.formattedDeviation}</span>
                <span className={styles.recentScore}>
                  {attempt.formattedScore}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
      {trend !== null ? (
        <p
          className={styles.trendNotice}
          role="note"
          data-testid="attempt-trend"
          data-trend-kind={trend.kind}
        >
          {trend.message}
        </p>
      ) : null}
    </section>
  );
}
