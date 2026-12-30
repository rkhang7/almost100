'use client';

import Link from 'next/link';
import { listGames } from '../../../../games/registry.ts';
import { getFeaturedGame, getGamePath } from '../../../../lib/gameNavigation.ts';
import styles from './PersonalRecords.module.css';

export interface EmptyRecordsProps {
  readonly isTemporaryStorage: boolean;
}

export function EmptyRecords({ isTemporaryStorage }: EmptyRecordsProps) {
  const games = listGames();
  const featured = getFeaturedGame();

  return (
    <section className={styles.stateCard} data-testid="records-empty-state">
      <h2 className={styles.emptyTitle}>Báº¡n chÆ°a cÃ³ ká»· lá»¥c nÃ o.</h2>
      <p className={styles.emptySubtitle}>
        Chá»n má»™t thá»­ thÃ¡ch Ä‘á»ƒ báº¯t Ä‘áº§u nhÃ©!
        {isTemporaryStorage
          ? ' LÆ°u Ã½: Hiá»‡n bá»™ nhá»› thiáº¿t bá»‹ Ä‘ang á»Ÿ cháº¿ Ä‘á»™ táº¡m thá»i trong phiÃªn nÃ y.'
          : ''}
      </p>
      <div className={styles.emptyActions}>
        <Link
          href={getGamePath(featured.slug)}
          prefetch={false}
          className={styles.primaryBtnLink}
        >
          ChÆ¡i {featured.title}
        </Link>
        {games
          .filter((game) => game.id !== featured.id)
          .map((game) => (
            <Link
              key={game.id}
              href={getGamePath(game.slug)}
              prefetch={false}
              className={styles.secondaryBtn}
            >
              {game.title}
            </Link>
          ))}
        <Link href="/" prefetch={false} className={styles.secondaryBtn}>
          Vá» trang chá»§
        </Link>
      </div>
    </section>
  );
}
