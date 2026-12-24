import Link from 'next/link';
import type { GameDefinition } from '../../core/engine/index.ts';
import { getGamePath } from '../../lib/gameNavigation.ts';
import { GameCardBestSlot } from './GameCardBestSlot.tsx';
import { GameMascot } from './GameMascot.tsx';
import styles from './SiteNavigation.module.css';

export interface GameCardProps {
  readonly game: GameDefinition;
}

export function GameCard({ game }: GameCardProps) {
  const href = getGamePath(game.slug);

  return (
    <article
      className={styles.card}
      data-testid={`game-card-${game.id}`}
    >
      <div className={styles.illus} style={{ background: game.accentColor }}>
        <GameMascot gameId={game.id} />
      </div>
      <div className={styles.content}>
        <h2 className={styles.cardTitle}>{game.title}</h2>
        <p className={styles.cardDesc}>{game.description}</p>
        <GameCardBestSlot gameId={game.id} />
        <Link href={href} prefetch={false} className={styles.cta}>
          Chơi ngay
        </Link>
      </div>
    </article>
  );
}
