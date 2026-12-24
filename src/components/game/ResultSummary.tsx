'use client';

import type { ReactNode } from 'react';
import styles from './GameShell.module.css';

export interface ResultSummaryProps {
  readonly children: ReactNode;
  readonly announce?: boolean;
}

export function ResultSummary({
  children,
  announce = true,
}: ResultSummaryProps) {
  return (
    <div
      className={styles.resultSummarySlot}
      data-testid="result-error-summary"
      aria-live={announce ? 'polite' : undefined}
    >
      {children}
    </div>
  );
}
