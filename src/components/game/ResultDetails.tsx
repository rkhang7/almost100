'use client';

import type { ReactNode } from 'react';
import styles from './GameShell.module.css';

export interface ResultDetailsProps {
  readonly children: ReactNode;
}

export function ResultDetails({ children }: ResultDetailsProps) {
  return (
    <div className={styles.resultDetailsSlot} data-testid="result-details">
      {children}
    </div>
  );
}
