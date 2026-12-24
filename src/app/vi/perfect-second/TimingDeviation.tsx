'use client';

import type { TimingDirection } from '../../../games/perfect-second/index.ts';
import styles from './PerfectSecondGame.module.css';

export interface TimingDeviationProps {
  readonly formattedElapsed: string;
  readonly formattedDeviation: string;
  readonly direction: TimingDirection;
}

export function TimingDeviation({
  formattedElapsed,
  formattedDeviation,
  direction,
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
        <div className={styles.elapsedGroup}>
          <span className={styles.elapsedChip} data-testid="measured-elapsed">
            {formattedElapsed}
          </span>
          <span className={styles.targetChip}>Mục tiêu 10,000 s</span>
        </div>
        <span
          className={badgeClass}
          data-testid="deviation-badge"
          data-direction={direction}
        >
          <span aria-hidden="true">{directionPrefix}</span>
          <span>{formattedDeviation}</span>
        </span>
      </div>
    </div>
  );
}
