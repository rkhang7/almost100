'use client';

import { formatPercentError } from '../../../../core/scoring/index.ts';
import {
  formatCircleUnits,
  formatMaxDeviationLabel,
  type PerfectCircleMetadata,
} from '../../../../games/perfect-circle/index.ts';
import styles from './PerfectCircleGame.module.css';

export interface CircleDeviationDetailProps {
  readonly meta: PerfectCircleMetadata;
  readonly scoreFormatted: string | null;
}

export function CircleDeviationDetail({
  meta,
  scoreFormatted,
}: CircleDeviationDetailProps) {
  const rmsPercent = formatPercentError((meta.rmsError / meta.radius) * 100);
  const gapPercent = formatPercentError((meta.closureGap / meta.radius) * 100);

  return (
    <details
      className={styles.detailsBox}
      data-testid="circle-deviation-details"
    >
      <summary className={styles.detailsSummary}>
        PhÃ¢n tÃ­ch chi tiáº¿t
      </summary>
      <div className={styles.metricsGrid}>
        {scoreFormatted ? (
          <div className={styles.metricCell}>
            <span className={styles.metricLabel}>Äá»™ trÃ²n</span>
            <span className={styles.metricValue}>{scoreFormatted}</span>
          </div>
        ) : null}
        <div className={styles.metricCell}>
          <span className={styles.metricLabel}>BÃ¡n kÃ­nh má»¥c tiÃªu</span>
          <span className={styles.metricValue} data-testid="circle-radius-value">
            {formatCircleUnits(meta.radius)} Ä‘Æ¡n vá»‹
          </span>
        </div>
        <div className={styles.metricCell}>
          <span className={styles.metricLabel}>Äá»™ lá»‡ch trung bÃ¬nh RMS</span>
          <span className={styles.metricValue} data-testid="circle-rms-value">
            {formatCircleUnits(meta.rmsError)} Ä‘Æ¡n vá»‹ ({rmsPercent})
          </span>
        </div>
        <div className={styles.metricCell}>
          <span className={styles.metricLabel}>Khe há»Ÿ hai Ä‘áº§u</span>
          <span className={styles.metricValue} data-testid="circle-gap-value">
            {formatCircleUnits(meta.closureGap)} Ä‘Æ¡n vá»‹ ({gapPercent})
          </span>
        </div>
        <div className={styles.metricCell}>
          <span className={styles.metricLabel}>Äoáº¡n lá»‡ch nhiá»u nháº¥t</span>
          <span className={styles.metricValue} data-testid="circle-max-dev-value">
            {formatMaxDeviationLabel(meta.maxDeviation, meta.signedMaxDeviation)}
          </span>
        </div>
        <div className={styles.metricCell}>
          <span className={styles.metricLabel}>Sá»‘ máº«u Ä‘o Ä‘Æ°á»£c</span>
          <span className={styles.metricValue} data-testid="circle-sample-count">
            {meta.sampleCount} Ä‘iá»ƒm
          </span>
        </div>
        <div className={styles.metricCell}>
          <span className={styles.metricLabel}>Sá»‘ khoáº£ng gÃ³c 1Â°</span>
          <span className={styles.metricValue} data-testid="circle-occupied-bins">
            {meta.occupiedBins} / 360
          </span>
        </div>
      </div>
    </details>
  );
}
