'use client';

import type {
  FindCenterAttemptRecord,
  FindCenterTrend,
} from '../../../../games/find-center/index.ts';
import styles from './FindCenterGame.module.css';

export interface RecentCenterAttemptsProps {
  readonly attempts: readonly FindCenterAttemptRecord[];
  readonly trend?: FindCenterTrend | null;
}

export function RecentCenterAttempts({
  attempts,
  trend = null,
}: RecentCenterAttemptsProps) {
  if (attempts.length === 0) {
    return null;
  }

  return (
    <section
      className={styles.recentSection}
      aria-labelledby="recent-center-attempts-heading"
      data-testid="recent-attempts"
    >
      <h2 id="recent-center-attempts-heading" className={styles.recentHeading}>
        3 lÆ°á»£t gáº§n nháº¥t
      </h2>
      <ol className={styles.recentList}>
        {attempts.map((attempt, index) => (
          <li
            key={`${attempt.result.playedAt}-${index}`}
            className={styles.recentItem}
            data-testid="recent-attempt-item"
            data-direction={attempt.direction}
          >
            <div className={styles.recentPrimary}>
              <span className={styles.recentError}>
                Äá»™ lá»‡ch {attempt.formattedError} Â· R {attempt.meta.radius}
              </span>
              <span className={styles.recentDirection}>
                {attempt.axisLabels.summaryDirection}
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
