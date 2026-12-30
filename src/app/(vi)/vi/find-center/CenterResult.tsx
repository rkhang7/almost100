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
          ? `Tâm thật trùng khớp tuyệt đối (bán kính ${radius} đơn vị).`
          : correctionHint}
      </p>
      {!isPerfect && moveInstruction ? (
        <p className={styles.moveInstruction} data-testid="center-move-instruction">
          {moveInstruction}
        </p>
      ) : null}

      <div className={styles.deviationGrid}>
        <div className={styles.deviationCell}>
          <span className={styles.deviationLabel}>Độ lệch</span>
          <span className={styles.deviationValue} data-testid="center-error-distance">
            {formattedError}
          </span>
        </div>
        <div className={styles.deviationCell}>
          <span className={styles.deviationLabel}>Bán kính</span>
          <span className={styles.deviationValue} data-testid="center-radius-value">
            {radius} đơn vị
          </span>
        </div>
        <div className={styles.deviationCell}>
          <span className={styles.deviationLabel}>Điểm chọn lệch ngang</span>
          <span className={styles.deviationValue} data-testid="center-dx-label">
            {axisLabels.horizontalText}
          </span>
        </div>
        <div className={styles.deviationCell}>
          <span className={styles.deviationLabel}>Điểm chọn lệch dọc</span>
          <span className={styles.deviationValue} data-testid="center-dy-label">
            {axisLabels.verticalText}
          </span>
        </div>
      </div>

      <div className={styles.legendRow} aria-label="Chú giải điểm đánh dấu">
        {isPerfect ? (
          <span className={styles.legendItem}>
            <span className={styles.legendMarkerPerfect} aria-hidden="true" />
            <span>Tâm thật &amp; Bạn chọn (trùng khớp)</span>
          </span>
        ) : (
          <>
            <span className={styles.legendItem}>
              <span className={styles.legendMarkerTrue} aria-hidden="true" />
              <span>Tâm thật</span>
            </span>
            <span className={styles.legendItem}>
              <span className={styles.legendMarkerSelected} aria-hidden="true" />
              <span>Bạn chọn</span>
            </span>
            <span className={styles.legendItem}>
              <span className={styles.legendMarkerArrow} aria-hidden="true" />
              <span>Hướng điều chỉnh</span>
            </span>
          </>
        )}
      </div>
    </div>
  );
}
