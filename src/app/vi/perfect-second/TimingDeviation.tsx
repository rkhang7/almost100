'use client';

import type { TimingDirection } from '../../../games/perfect-second/index.ts';
import styles from './PerfectSecondGame.module.css';

export interface TimingDeviationProps {
  readonly formattedElapsed: string;
  readonly formattedDeviation: string;
  readonly direction: TimingDirection;
  readonly feedbackText: string;
}

export function TimingDeviation({
  formattedElapsed,
  formattedDeviation,
  direction,
  feedbackText,
}: TimingDeviationProps) {
  const badgeClass =
    direction === 'exact'
      ? `${styles.directionBadge} ${styles.directionExact}`
      : direction === 'early'
        ? `${styles.directionBadge} ${styles.directionEarly}`
        : `${styles.directionBadge} ${styles.directionLate}`;

  const directionPrefix =
    direction === 'exact' ? '★' : direction === 'early' ? '▲' : '▼';

  return (
    <div className={styles.deviationCard} data-testid="timing-deviation">
      <div className={styles.deviationRow}>
        <span className={styles.elapsedChip} data-testid="measured-elapsed">
          {formattedElapsed}
        </span>
        <span
          className={badgeClass}
          data-testid="deviation-badge"
          data-direction={direction}
        >
          <span aria-hidden="true">{directionPrefix}</span>
          <span>{formattedDeviation}</span>
        </span>
      </div>
      <p className={styles.dynamicFeedback} data-testid="dynamic-feedback">
        {feedbackText}
      </p>
    </div>
  );
}
