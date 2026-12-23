'use client';

import Link from 'next/link';
import styles from './GameShell.module.css';

export interface GameHeaderProps {
  readonly onExit?: () => void;
}

export function GameHeader({ onExit }: GameHeaderProps) {
  return (
    <header className={styles.header}>
      <Link href="/" className={styles.brand} aria-label="Về trang chủ Almost100">
        <i className={styles.logo} aria-hidden="true" />
        <span>Almost100</span>
      </Link>
      {onExit ? (
        <button
          type="button"
          className={styles.exitBtn}
          aria-label="Thoát trò chơi"
          onClick={onExit}
        >
          Thoát
        </button>
      ) : (
        <Link href="/" className={styles.exitBtn} aria-label="Thoát trò chơi">
          Thoát
        </Link>
      )}
    </header>
  );
}
