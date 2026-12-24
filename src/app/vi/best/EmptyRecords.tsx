'use client';

import Link from 'next/link';
import { listGames } from '../../../games/registry.ts';
import { getFeaturedGame, getGamePath } from '../../../lib/gameNavigation.ts';
import styles from './PersonalRecords.module.css';

export interface EmptyRecordsProps {
  readonly isTemporaryStorage: boolean;
}

export function EmptyRecords({ isTemporaryStorage }: EmptyRecordsProps) {
  const games = listGames();
  const featured = getFeaturedGame();

  return (
    <section className={styles.stateCard} data-testid="records-empty-state">
      <h2 className={styles.emptyTitle}>Bạn chưa có kỷ lục nào.</h2>
      <p className={styles.emptySubtitle}>
        Chọn một thử thách để bắt đầu nhé!
        {isTemporaryStorage
          ? ' Lưu ý: Hiện bộ nhớ thiết bị đang ở chế độ tạm thời trong phiên này.'
          : ''}
      </p>
      <div className={styles.emptyActions}>
        <Link
          href={getGamePath(featured.slug)}
          prefetch={false}
          className={styles.primaryBtnLink}
        >
          Chơi {featured.title}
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
          Về trang chủ
        </Link>
      </div>
    </section>
  );
}
