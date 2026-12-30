'use client';

import type {
  AxisDeviationLabels,
  DeviationDirection,
} from '../../../../games/find-center/index.ts';
import styles from './FindCenterGame.module.css';

export interface CenterResultProps {
  readonly formattedError: string;
  readonly radius: number;
  readonly axisLabels: AxisDeviationLabels;
  readonly direction: DeviationDirection;
  readonly correctionHint: string | null;
  readonly moveInstruction?: string | null;
  readonly isPerfect: boolean;
}

export function CenterResult({
  formattedError,
  radius,
  axisLabels,
  direction,
  correctionHint,
  moveInstruction = null,
  isPerfect,
}: CenterResultProps) {
  return (
    <div
      className={styles.resultCard}
      data-testid="center-result-card"
      data-direction={direction}
    >
      <p className={styles.correctionHint} data-testid="center-correction-hint">
        {isPerfect
          ? `TÃ¢m tháº­t trÃ¹ng khá»›p tuyá»‡t Ä‘á»‘i (bÃ¡n kÃ­nh ${radius} Ä‘Æ¡n vá»‹).`
          : correctionHint}
      </p>
      {!isPerfect && moveInstruction ? (
        <p className={styles.moveInstruction} data-testid="center-move-instruction">
          {moveInstruction}
        </p>
      ) : null}

      <div className={styles.deviationGrid}>
        <div className={styles.deviationCell}>
          <span className={styles.deviationLabel}>Äá»™ lá»‡ch</span>
          <span className={styles.deviationValue} data-testid="center-error-distance">
            {formattedError}
          </span>
        </div>
        <div className={styles.deviationCell}>
          <span className={styles.deviationLabel}>BÃ¡n kÃ­nh</span>
          <span className={styles.deviationValue} data-testid="center-radius-value">
            {radius} Ä‘Æ¡n vá»‹
          </span>
        </div>
        <div className={styles.deviationCell}>
          <span className={styles.deviationLabel}>Äiá»ƒm chá»n lá»‡ch ngang</span>
          <span className={styles.deviationValue} data-testid="center-dx-label">
            {axisLabels.horizontalText}
          </span>
        </div>
        <div className={styles.deviationCell}>
          <span className={styles.deviationLabel}>Äiá»ƒm chá»n lá»‡ch dá»c</span>
          <span className={styles.deviationValue} data-testid="center-dy-label">
            {axisLabels.verticalText}
          </span>
        </div>
      </div>

      <div className={styles.legendRow} aria-label="ChÃº giáº£i Ä‘iá»ƒm Ä‘Ã¡nh dáº¥u">
        {isPerfect ? (
          <span className={styles.legendItem}>
            <span className={styles.legendMarkerPerfect} aria-hidden="true" />
            <span>TÃ¢m tháº­t &amp; Báº¡n chá»n (trÃ¹ng khá»›p)</span>
          </span>
        ) : (
          <>
            <span className={styles.legendItem}>
              <span className={styles.legendMarkerTrue} aria-hidden="true" />
              <span>TÃ¢m tháº­t</span>
            </span>
            <span className={styles.legendItem}>
              <span className={styles.legendMarkerSelected} aria-hidden="true" />
              <span>Báº¡n chá»n</span>
            </span>
            <span className={styles.legendItem}>
              <span className={styles.legendMarkerArrow} aria-hidden="true" />
              <span>HÆ°á»›ng Ä‘iá»u chá»‰nh</span>
            </span>
          </>
        )}
      </div>
    </div>
  );
}
