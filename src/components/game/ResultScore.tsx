'use client';

import styles from './GameShell.module.css';

export interface ResultScoreProps {
  readonly formattedScore: string;
  readonly feedbackText: string;
  readonly eyebrow?: string;
}

export function ResultScore({
  formattedScore,
  feedbackText,
  eyebrow = 'Kết quả của bạn',
}: ResultScoreProps) {
  return (
    <div className={styles.resultScoreBlock} data-testid="result-score-block">
      <p className={styles.eyebrow}>{eyebrow}</p>
      <div className={styles.score} data-testid="result-score">
        {formattedScore}
      </div>
      <p className={styles.detail} data-testid="result-summary">
        {feedbackText}
      </p>
    </div>
  );
}
