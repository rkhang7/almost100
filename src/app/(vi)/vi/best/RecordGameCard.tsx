'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getLocalizedGamePath } from '../../../../i18n/index.ts';
import { useDictionary, useLocale } from '../../../../i18n/LocaleContext.tsx';
import type {
  RecordGameViewModel,
  RecordGroupViewModel,
} from '../../../../lib/records.ts';
import { PersonalBestSummary } from './PersonalBestSummary.tsx';
import styles from './PersonalRecords.module.css';
import { RecentHistoryList } from './RecentHistoryList.tsx';
import { RecordGroupSelector } from './RecordGroupSelector.tsx';

export interface RecordGameCardProps {
  readonly gameVm: RecordGameViewModel;
  readonly onRequestClearGroup: (groupVm: RecordGroupViewModel) => void;
}

export function RecordGameCard({
  gameVm,
  onRequestClearGroup,
}: RecordGameCardProps) {
  const locale = useLocale();
  const dict = useDictionary();
  const { game, groups } = gameVm;
  const gameTitle = dict.games[game.id]?.title ?? game.title;
  const [selectedKey, setSelectedKey] = useState<string>(
    groups[0]?.key ?? '',
  );

  useEffect(() => {
    if (groups.length === 0) {
      return;
    }
    if (!groups.some((item) => item.key === selectedKey)) {
      setSelectedKey(groups[0].key);
    }
  }, [groups, selectedKey]);

  const activeGroup =
    groups.find((item) => item.key === selectedKey) ?? groups[0] ?? null;

  if (!activeGroup) {
    return null;
  }

  return (
    <article
      className={styles.gameCard}
      data-testid={`record-game-card-${game.id}`}
    >
      <div className={styles.gameCardHeader}>
        <h2
          className={styles.gameTitleBadge}
          style={{ background: game.accentColor }}
        >
          {gameTitle}
        </h2>
        <Link
          href={getLocalizedGamePath(game.slug, locale)}
          prefetch={false}
          className={styles.primaryBtnLink}
          aria-label={`${dict.gameShell.playAgain} ${gameTitle}`}
        >
          {dict.gameShell.playAgain}
        </Link>
      </div>

      <RecordGroupSelector
        gameId={game.id}
        groups={groups}
        selectedKey={activeGroup.key}
        onSelect={setSelectedKey}
      />

      <PersonalBestSummary
        gameId={game.id}
        groupVm={activeGroup}
        onRequestClearGroup={onRequestClearGroup}
      />

      <RecentHistoryList gameId={game.id} history={activeGroup.history} />
    </article>
  );
}
