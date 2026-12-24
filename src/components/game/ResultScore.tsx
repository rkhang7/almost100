'use client';

import type { ResultAnimationTier } from './resultAnimations.ts';
import styles from './GameShell.module.css';

export interface ResultScoreProps {
  readonly formattedScore: string;
  readonly feedbackText: string;
  readonly eyebrow?: string;
  readonly animationTier?: ResultAnimationTier;
}

export function ResultScore({
  formattedScore,
  feedbackText,
  eyebrow = 'Kết quả của bạn',
  animationTier = 'normal',
}: ResultScoreProps) {
  const scoreClass =
    animationTier === 'perfect'
      ? `${styles.score} ${styles.scorePerfectAnim}`
      : animationTier === 'near-perfect'
        ? `${styles.score} ${styles.scoreNearPerfectAnim}`
        : animationTier === 'high-score'
          ? `${styles.score} ${styles.scoreHighAnim}`
          : styles.score;

  return (
    <div
      className={`${styles.resultScoreBlock} ${styles.resultAppearAnim}`}
      data-testid="result-score-block"
      data-animation-tier={animationTier}
    >
      <p className={styles.eyebrow}>{eyebrow}</p>
      <div className={scoreClass} data-testid="result-score">
        {formattedScore}
      </div>
      <p className={styles.detail} data-testid="result-summary">
        {feedbackText}
      </p>
    </div>
  );
}
