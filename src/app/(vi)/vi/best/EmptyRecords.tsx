'use client';

import Link from 'next/link';
import { listGames } from '../../../../games/registry.ts';
import { getLocalizedGamePath, getLocalizedHomePath } from '../../../../i18n/index.ts';
import { useDictionary, useLocale } from '../../../../i18n/LocaleContext.tsx';
import { getFeaturedGame } from '../../../../lib/gameNavigation.ts';
import styles from './PersonalRecords.module.css';

export interface EmptyRecordsProps {
  readonly isTemporaryStorage: boolean;
}

export function EmptyRecords({ isTemporaryStorage }: EmptyRecordsProps) {
  const locale = useLocale();
  const dict = useDictionary();
  const isEn = locale === 'en';
  const games = listGames();
  const featured = getFeaturedGame();
  const featuredTitle = dict.games[featured.id]?.title ?? featured.title;

  return (
    <section className={styles.stateCard} data-testid="records-empty-state">
      <h2 className={styles.emptyTitle}>{dict.records.emptyTitle}</h2>
      <p className={styles.emptySubtitle}>
        {dict.records.emptyDescription}
        {isTemporaryStorage
          ? isEn
            ? ' Note: Device storage is currently in temporary mode for this session.'
            : ' Lưu ý: Hiện bộ nhớ thiết bị đang ở chế độ tạm thời trong phiên này.'
          : ''}
      </p>
      <div className={styles.emptyActions}>
        <Link
          href={getLocalizedGamePath(featured.slug, locale)}
          prefetch={false}
          className={styles.primaryBtnLink}
        >
          {isEn ? `Play ${featuredTitle}` : `Chơi ${featuredTitle}`}
        </Link>
        {games
          .filter((game) => game.id !== featured.id)
          .map((game) => (
            <Link
              key={game.id}
              href={getLocalizedGamePath(game.slug, locale)}
              prefetch={false}
              className={styles.secondaryBtn}
            >
              {dict.games[game.id]?.title ?? game.title}
            </Link>
          ))}
        <Link
          href={getLocalizedHomePath(locale)}
          prefetch={false}
          className={styles.secondaryBtn}
        >
          {dict.about.backHome}
        </Link>
      </div>
    </section>
  );
}
