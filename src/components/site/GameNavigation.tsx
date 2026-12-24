'use client';

import Link from 'next/link';
import type { GameDefinition } from '../../core/engine/index.ts';
import { getGamePath } from '../../lib/gameNavigation.ts';
import styles from './SiteNavigation.module.css';

export interface GameNavigationProps {
  readonly nextGame: GameDefinition | null;
}

export function GameNavigation({ nextGame }: GameNavigationProps) {
  if (!nextGame) {
    return null;
  }

  return (
    <div className={styles.nextGameWrap}>
      <Link
        href={getGamePath(nextGame.slug)}
        prefetch={false}
        className={styles.nextGameLink}
        data-testid="next-game-link"
        aria-label={`Chơi trò tiếp theo: ${nextGame.title}`}
      >
        <span
          className={styles.nextGameDot}
          style={{ background: nextGame.accentColor }}
          aria-hidden="true"
        />
        <span>Trò tiếp: {nextGame.title} →</span>
      </Link>
    </div>
  );
}
