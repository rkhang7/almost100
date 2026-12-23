'use client';

import styles from './PerfectCircleGame.module.css';

export interface CircleResultProps {
  readonly isPerfect: boolean;
  readonly hasClosureGap: boolean;
  readonly adviceText: string | null;
  readonly worstDeviationText: string | null;
  readonly closureGapText: string | null;
}

export function CircleResult({
  isPerfect,
  hasClosureGap,
  adviceText,
  worstDeviationText,
  closureGapText,
}: CircleResultProps) {
  const secondaryText =
    worstDeviationText && worstDeviationText !== adviceText
      ? worstDeviationText
      : closureGapText && closureGapText !== adviceText
        ? closureGapText
        : null;

  return (
    <div className={styles.resultCard} data-testid="circle-result-card">
      <div className={styles.legendRow} aria-label="Chú giải hình vẽ">
        <span className={styles.legendItem}>
          <span className={styles.legendLineStroke} aria-hidden="true" />
          <span>Nét vẽ</span>
        </span>
        <span className={styles.legendItem}>
          <span className={styles.legendLineRef} aria-hidden="true" />
          <span>Vòng chuẩn</span>
        </span>
        {!isPerfect ? (
          <span className={styles.legendItem}>
            <span className={styles.legendMarkerWorst} aria-hidden="true" />
            <span>Lệch nhiều nhất</span>
          </span>
        ) : null}
        {hasClosureGap ? (
          <>
            <span className={styles.legendItem}>
              <span className={styles.legendMarkerStart} aria-hidden="true" />
              <span>Bắt đầu</span>
            </span>
            <span className={styles.legendItem}>
              <span className={styles.legendMarkerEnd} aria-hidden="true" />
              <span>Kết thúc</span>
            </span>
            <span className={styles.legendItem}>
              <span className={styles.legendLineGap} aria-hidden="true" />
              <span>Khe hở</span>
            </span>
          </>
        ) : (
          <span className={styles.legendItem}>
            <span className={styles.legendMarkerStart} aria-hidden="true" />
            <span>Điểm đầu &amp; cuối</span>
          </span>
        )}
      </div>

      {adviceText ? (
        <p className={styles.adviceText} data-testid="circle-advice">
          {adviceText}
        </p>
      ) : null}

      {secondaryText ? (
        <p className={styles.secondaryNote} data-testid="circle-secondary-note">
          {secondaryText}
        </p>
      ) : null}
    </div>
  );
}
