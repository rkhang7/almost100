'use client';

import type {
  PerfectCircleAttemptRecord,
  PerfectCircleTrend,
} from '../../../../games/perfect-circle/index.ts';
import styles from './PerfectCircleGame.module.css';

export interface RecentCircleAttemptsProps {
  readonly attempts: readonly PerfectCircleAttemptRecord[];
  readonly trend?: PerfectCircleTrend | null;
}

export function RecentCircleAttempts({
  attempts,
  trend = null,
}: RecentCircleAttemptsProps) {
  if (attempts.length === 0) {
    return null;
  }

  return (
    <section
      className={styles.recentSection}
      aria-labelledby="recent-circle-attempts-heading"
      data-testid="recent-attempts"
    >
      <h2 id="recent-circle-attempts-heading" className={styles.recentHeading}>
        3 lÆ°á»£t gáº§n nháº¥t
      </h2>
      <ol className={styles.recentList}>
        {attempts.map((attempt, index) => (
          <li
            key={`${attempt.result.playedAt}-${index}`}
            className={styles.recentItem}
            data-testid="recent-attempt-item"
          >
            <div className={styles.recentPrimary}>
              <span className={styles.recentMetaMain}>
                RMS {attempt.formattedRms} ({attempt.relativeRmsPercent})
              </span>
              <span className={styles.recentMetaSub}>
                Khe há»Ÿ {attempt.formattedClosureGap} Â· R{' '}
                {Math.round(attempt.meta.radius)}
              </span>
            </div>
            <span className={styles.recentScore}>
              {attempt.formattedScore}
            </span>
          </li>
        ))}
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
