'use client';

import type { LegacyGameViewModel } from '../../../../lib/records.ts';
import styles from './PersonalRecords.module.css';

export interface LegacyHistorySectionProps {
  readonly legacyGames: readonly LegacyGameViewModel[];
  readonly onRequestClearLegacy: () => void;
}

export function LegacyHistorySection({
  legacyGames,
  onRequestClearLegacy,
}: LegacyHistorySectionProps) {
  if (legacyGames.length === 0) {
    return null;
  }

  return (
    <section
      className={styles.legacyCard}
      aria-labelledby="legacy-records-heading"
      data-testid="legacy-history-section"
    >
      <div className={styles.legacyHeader}>
        <div>
          <h2 id="legacy-records-heading" className={styles.legacyTitle}>
            ThÃ nh tÃ­ch tá»« phiÃªn báº£n cÅ©
          </h2>
          <p className={styles.legacyExplain}>
            CÃ¡c lÆ°á»£t chÆ¡i cÅ© chá»‰ lÆ°u Ä‘iá»ƒm sá»‘, khÃ´ng cÃ³ thÃ´ng tin sai lá»‡ch chi
            tiáº¿t. Báº£ng nÃ y tÃ¡ch biá»‡t hoÃ n toÃ n vá»›i ká»· lá»¥c hiá»‡n táº¡i.
          </p>
        </div>
        <button
          type="button"
          className={styles.dangerBtn}
          data-testid="clear-legacy-btn"
          onClick={onRequestClearLegacy}
        >
          XÃ³a lá»‹ch sá»­ báº£n cÅ©
        </button>
      </div>

      <div className={styles.legacyGamesGrid}>
        {legacyGames.map((entry) => (
          <div
            key={entry.gameId}
            className={styles.legacyGameBox}
            data-testid={`legacy-game-${entry.gameId}`}
          >
            <h3 className={styles.legacyGameTitle}>{entry.game.title}</h3>

            {entry.best ? (
              <div className={styles.legacyBestRow}>
                <div>
                  <span className={styles.bestEyebrow}>Äiá»ƒm cao nháº¥t</span>
                  <div>
                    <strong className={styles.historyScore}>
                      {entry.best.formattedScore}
                    </strong>
                  </div>
                </div>
                <span className={styles.legacyUnverifiedBadge}>
                  {entry.best.isUnverifiedPerfect
                    ? 'Äiá»ƒm lá»‹ch sá»­ chÆ°a xÃ¡c minh'
                    : 'Báº£n cÅ©'}
                </span>
              </div>
            ) : null}

            {entry.history.length > 0 ? (
              <ul
                className={styles.legacyScoresList}
                aria-label={`Lá»‹ch sá»­ báº£n cÅ© cá»§a ${entry.game.title}`}
              >
                {entry.history.map((item) => (
                  <li
                    key={`${item.scoreRecord.gameId}-${item.scoreRecord.sourceIndex}`}
                    className={styles.legacyScoreChip}
                  >
                    #{item.scoreRecord.sourceIndex + 1}: {item.formattedScore}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}
