'use client';

import {
  buildTimingChartModel,
  type TimingDirection,
} from '../../../../games/perfect-second/index.ts';
import styles from './PerfectSecondGame.module.css';

export interface TimingDeviationProps {
  readonly formattedElapsed: string;
  readonly formattedDeviation: string;
  readonly direction: TimingDirection;
  readonly deltaMs?: number;
}

export function TimingDeviation({
  formattedElapsed,
  formattedDeviation,
  direction,
  deltaMs,
}: TimingDeviationProps) {
  const badgeClass =
    direction === 'exact'
      ? `${styles.directionBadge} ${styles.directionExact}`
      : direction === 'early'
        ? `${styles.directionBadge} ${styles.directionEarly}`
        : `${styles.directionBadge} ${styles.directionLate}`;

  const directionPrefix =
    direction === 'exact' ? 'â˜…' : direction === 'early' ? 'â–²' : 'â–¼';

  const chart =
    typeof deltaMs === 'number' && Number.isFinite(deltaMs)
      ? buildTimingChartModel(deltaMs)
      : null;

  const trackLeft = 18;
  const trackRight = 302;
  const trackWidth = trackRight - trackLeft;
  const centerX = trackLeft + trackWidth * 0.5;
  const markerX = chart
    ? trackLeft + trackWidth * chart.normalizedPosition
    : centerX;
  const markerColor =
    chart?.direction === 'exact'
      ? '#15803d'
      : chart?.direction === 'early'
        ? '#2563eb'
        : '#ea580c';

  return (
    <div className={styles.deviationCard} data-testid="timing-deviation">
      <div className={styles.deviationRow}>
        <div className={styles.elapsedGroup}>
          <span className={styles.elapsedChip} data-testid="measured-elapsed">
            {formattedElapsed}
          </span>
          <span className={styles.targetChip}>Má»¥c tiÃªu 10,000 s</span>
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

      {chart ? (
        <div className={styles.timingChartWrap}>
          <svg
            className={styles.timingChartSvg}
            viewBox="0 0 320 64"
            role="img"
            aria-label={chart.ariaLabel}
            data-testid="timing-deviation-chart"
            data-chart-direction={chart.direction}
            data-chart-range-ms={chart.rangeMs}
            data-marker-pos={chart.normalizedPosition.toFixed(4)}
          >
            {/* Track background: early (left) / late (right) */}
            <rect
              x={trackLeft}
              y={22}
              width={trackWidth * 0.5}
              height={12}
              rx={6}
              fill="#dbeafe"
            />
            <rect
              x={centerX}
              y={22}
              width={trackWidth * 0.5}
              height={12}
              rx={6}
              fill="#ffedd5"
            />
            <rect
              x={trackLeft}
              y={22}
              width={trackWidth}
              height={12}
              rx={6}
              fill="none"
              stroke="#231a42"
              strokeWidth={1.5}
            />

            {/* Connecting bar from target center to measured marker */}
            {!chart.isExact ? (
              <line
                x1={centerX}
                y1={28}
                x2={markerX}
                y2={28}
                stroke={markerColor}
                strokeWidth={4}
                strokeLinecap="round"
              />
            ) : null}

            {/* Target center line */}
            <line
              x1={centerX}
              y1={14}
              x2={centerX}
              y2={42}
              stroke="#15803d"
              strokeWidth={2.5}
              strokeLinecap="round"
            />

            {/* Zone labels */}
            <text
              x={trackLeft}
              y={12}
              fontSize={10}
              fontWeight="bold"
              fill="#1e40af"
              textAnchor="start"
            >
              Sá»›m
            </text>
            <text
              x={centerX}
              y={12}
              fontSize={10}
              fontWeight="bold"
              fill="#15803d"
              textAnchor="middle"
            >
              10,000 s
            </text>
            <text
              x={trackRight}
              y={12}
              fontSize={10}
              fontWeight="bold"
              fill="#9a3412"
              textAnchor="end"
            >
              Muá»™n
            </text>

            {/* Measured marker */}
            <circle
              cx={markerX}
              cy={28}
              r={chart.isExact ? 7.5 : 6.5}
              fill={markerColor}
              stroke="#231a42"
              strokeWidth={2}
              data-testid="timing-chart-marker"
            />
            {chart.isExact ? (
              <circle cx={markerX} cy={28} r={2.5} fill="#ffffff" />
            ) : null}

            {/* Scale ticks & labels */}
            {chart.ticks.map((tick) => {
              const tx = trackLeft + trackWidth * tick.position;
              const anchor =
                tick.position === 0
                  ? 'start'
                  : tick.position === 1
                    ? 'end'
                    : 'middle';
              return (
                <g key={tick.valueMs}>
                  <line
                    x1={tx}
                    y1={35}
                    x2={tx}
                    y2={41}
                    stroke="#231a42"
                    strokeWidth={1.25}
                  />
                  <text
                    x={tx}
                    y={55}
                    fontSize={9.5}
                    fontWeight="bold"
                    fill="#231a42"
                    textAnchor={anchor}
                  >
                    {tick.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      ) : null}
    </div>
  );
}
