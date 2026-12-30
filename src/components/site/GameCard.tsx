import Link from 'next/link';
import type { GameDefinition } from '../../core/engine/index.ts';
import {
  DEFAULT_LOCALE,
  getDictionary,
  getLocalizedGamePath,
  type Locale,
} from '../../i18n/index.ts';
import { GameCardBestSlot } from './GameCardBestSlot.tsx';
import { GameMascot } from './GameMascot.tsx';
import styles from './SiteNavigation.module.css';

export interface GameCardProps {
  readonly game: GameDefinition;
  readonly locale?: Locale;
}

export function GameCard({ game, locale = DEFAULT_LOCALE }: GameCardProps) {
  const dict = getDictionary(locale);
  const gameText = dict.games[game.id];
  const href = getLocalizedGamePath(game.slug, locale);

  return (
    <article
      className={styles.card}
      data-testid={`game-card-${game.id}`}
    >
      <div className={styles.illus} style={{ background: game.accentColor }}>
        <GameMascot gameId={game.id} />
      </div>
      <div className={styles.content}>
        <h2 className={styles.cardTitle}>{gameText?.title ?? game.title}</h2>
        <p className={styles.cardDesc}>{gameText?.shortDescription ?? game.description}</p>
        <GameCardBestSlot gameId={game.id} />
        <Link href={href} prefetch={false} className={styles.cta}>
          {dict.home.playCardCta}
        </Link>
      </div>
    </article>
  );
}
