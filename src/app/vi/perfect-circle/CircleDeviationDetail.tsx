'use client';

import { formatPercentError } from '../../../core/scoring/index.ts';
import {
  formatCircleUnits,
  type PerfectCircleMetadata,
} from '../../../games/perfect-circle/index.ts';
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
        Phân tích chi tiết
      </summary>
      <div className={styles.metricsGrid}>
        {scoreFormatted ? (
          <div className={styles.metricCell}>
            <span className={styles.metricLabel}>Độ tròn</span>
            <span className={styles.metricValue}>{scoreFormatted}</span>
          </div>
        ) : null}
        <div className={styles.metricCell}>
          <span className={styles.metricLabel}>Bán kính mục tiêu</span>
          <span className={styles.metricValue} data-testid="circle-radius-value">
            {formatCircleUnits(meta.radius)} đơn vị
          </span>
        </div>
        <div className={styles.metricCell}>
          <span className={styles.metricLabel}>Độ lệch trung bình RMS</span>
          <span className={styles.metricValue} data-testid="circle-rms-value">
            {formatCircleUnits(meta.rmsError)} đơn vị ({rmsPercent})
          </span>
        </div>
        <div className={styles.metricCell}>
          <span className={styles.metricLabel}>Khe hở hai đầu</span>
          <span className={styles.metricValue} data-testid="circle-gap-value">
            {formatCircleUnits(meta.closureGap)} đơn vị ({gapPercent})
          </span>
        </div>
        <div className={styles.metricCell}>
          <span className={styles.metricLabel}>Đoạn lệch nhiều nhất</span>
          <span className={styles.metricValue} data-testid="circle-max-dev-value">
            {meta.maxDeviation === 0
              ? '0 đơn vị'
              : `${meta.signedMaxDeviation > 0 ? '+' : '−'}${formatCircleUnits(meta.maxDeviation)} đơn vị`}
          </span>
        </div>
        <div className={styles.metricCell}>
          <span className={styles.metricLabel}>Số mẫu đo được</span>
          <span className={styles.metricValue} data-testid="circle-sample-count">
            {meta.sampleCount} điểm
          </span>
        </div>
        <div className={styles.metricCell}>
          <span className={styles.metricLabel}>Số khoảng góc 1°</span>
          <span className={styles.metricValue} data-testid="circle-occupied-bins">
            {meta.occupiedBins} / 360
          </span>
        </div>
      </div>
    </details>
  );
}
