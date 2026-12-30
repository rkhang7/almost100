'use client';

import type { PointerEvent as ReactPointerEvent } from 'react';
import type { GameState } from '../../../../core/engine/index.ts';
import styles from './PerfectSecondGame.module.css';

export interface TimerSurfaceProps {
  readonly state: GameState;
  readonly formattedElapsed: string | null;
  readonly isPerfect: boolean;
  readonly onPointerCancel?: (event: ReactPointerEvent<HTMLDivElement>) => void;
}

const DIAL_TICKS = Array.from({ length: 60 }, (_, idx) => {
  const angle = (idx * Math.PI * 2) / 60;
  const isMajor = idx % 5 === 0;
  const rInner = isMajor ? 114 : 122;
  const rOuter = 130;
  return {
    key: idx,
    isMajor,
    x1: Number((180 + Math.sin(angle) * rInner).toFixed(2)),
    y1: Number((194 - Math.cos(angle) * rInner).toFixed(2)),
    x2: Number((180 + Math.sin(angle) * rOuter).toFixed(2)),
    y2: Number((194 - Math.cos(angle) * rOuter).toFixed(2)),
  };
});

export function TimerSurface({
  state,
  formattedElapsed,
  isPerfect,
  onPointerCancel,
}: TimerSurfaceProps) {
  let centerMain = '10,000 s';
  let centerSub = 'Má»¥c tiÃªu 10 giÃ¢y';
  let ariaLabel = 'Äá»“ng há»“ má»¥c tiÃªu 10,000 s, sáºµn sÃ ng báº¯t Ä‘áº§u';

  if (state === 'PLAYING') {
    centerMain = '?';
    centerSub = 'Äang áº©n Ä‘á»“ng há»“';
    ariaLabel = 'Äá»“ng há»“ Ä‘ang áº©n trong khi báº¡n tá»± Ä‘áº¿m 10 giÃ¢y';
  } else if (state === 'COMPLETED' && formattedElapsed !== null) {
    centerMain = formattedElapsed;
    centerSub = 'Má»¥c tiÃªu 10,000 s';
    ariaLabel = `Äá»“ng há»“ dá»«ng á»Ÿ ${formattedElapsed}`;
  } else if (state === 'CANCELLED') {
    centerMain = 'â€”';
    centerSub = 'LÆ°á»£t chÆ¡i Ä‘Ã£ há»§y';
    ariaLabel = 'Äá»“ng há»“ Ä‘Ã£ dá»«ng do lÆ°á»£t chÆ¡i bá»‹ há»§y';
  }

  const mainFontSize =
    state === 'PLAYING'
      ? 92
      : centerMain.length > 9
        ? 40
        : 46;

  return (
    <div
      className={styles.surface}
      data-testid="timer-surface"
      data-timer-state={state}
      role="img"
      aria-label={ariaLabel}
      onPointerCancel={onPointerCancel}
    >
      <svg
        className={styles.dialSvg}
        viewBox="0 0 360 360"
        aria-hidden="true"
      >
        {/* Top stopwatch stem & cap */}
        <rect
          x="166"
          y="26"
          width="28"
          height="24"
          rx="4"
          fill="#ffffff"
          stroke="#231a42"
          strokeWidth="5"
        />
        <rect
          x="150"
          y="16"
          width="60"
          height="18"
          rx="8"
          fill="#ff935f"
          stroke="#231a42"
          strokeWidth="5"
        />

        {/* Outer casing */}
        <circle
          cx="180"
          cy="194"
          r="142"
          fill="#ff935f"
          stroke="#231a42"
          strokeWidth="6"
        />

        {/* Inner clock face */}
        <circle
          cx="180"
          cy="194"
          r="128"
          fill="#fffdf6"
          stroke="#231a42"
          strokeWidth="5"
        />

        {/* Static Playful accent ring (not animated) */}
        <circle
          cx="180"
          cy="194"
          r="104"
          fill="none"
          stroke={state === 'COMPLETED' && isPerfect ? '#16a34a' : '#6434dc'}
          strokeWidth="7"
          strokeOpacity={state === 'PLAYING' ? 0.3 : 0.85}
        />

        {/* Static dial ticks */}
        {DIAL_TICKS.map((tick) => (
          <line
            key={tick.key}
            x1={tick.x1}
            y1={tick.y1}
            x2={tick.x2}
            y2={tick.y2}
            stroke="#231a42"
            strokeWidth={tick.isMajor ? 3.5 : 1.8}
            strokeOpacity={tick.isMajor ? 0.8 : 0.3}
            strokeLinecap="round"
          />
        ))}

        {/* Playful sparkles only on actual perfect completed result */}
        {state === 'COMPLETED' && isPerfect ? (
          <g className={styles.perfectSparkles}>
            <path
              fill="#fff4af"
              stroke="#231a42"
              strokeWidth="3"
              d="M50 58q3 15 16 18-13 3-16 18-3-15-16-18 13-3 16-18ZM310 58q3 15 16 18-13 3-16 18-3-15-16-18 13-3 16-18ZM46 300q3 12 13 15-10 3-13 15-3-12-13-15 10-3 13-15ZM314 300q3 12 13 15-10 3-13 15-3-12-13-15 10-3 13-15Z"
            />
          </g>
        ) : null}

        {/* Primary center display */}
        <text
          x="180"
          y={state === 'PLAYING' ? '210' : '200'}
          textAnchor="middle"
          fill="#231a42"
          fontFamily="'Arial Black', Arial, sans-serif"
          fontWeight="1000"
          fontSize={mainFontSize}
          letterSpacing="-1.5"
        >
          {centerMain}
        </text>

        <text
          x="180"
          y="246"
          textAnchor="middle"
          fill="#231a42"
          fillOpacity="0.82"
          fontFamily="'Trebuchet MS', Arial, sans-serif"
          fontWeight="700"
          fontSize="20"
        >
          {centerSub}
        </text>
      </svg>
    </div>
  );
}
