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
            Thành tích từ phiên bản cũ
          </h2>
          <p className={styles.legacyExplain}>
            Các lượt chơi cũ chỉ lưu điểm số, không có thông tin sai lệch chi
            tiết. Bảng này tách biệt hoàn toàn với kỷ lục hiện tại.
          </p>
        </div>
        <button
          type="button"
          className={styles.dangerBtn}
          data-testid="clear-legacy-btn"
          onClick={onRequestClearLegacy}
        >
          Xóa lịch sử bản cũ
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
                  <span className={styles.bestEyebrow}>Điểm cao nhất</span>
                  <div>
                    <strong className={styles.historyScore}>
                      {entry.best.formattedScore}
                    </strong>
                  </div>
                </div>
                <span className={styles.legacyUnverifiedBadge}>
                  {entry.best.isUnverifiedPerfect
                    ? 'Điểm lịch sử chưa xác minh'
                    : 'Bản cũ'}
                </span>
              </div>
            ) : null}

            {entry.history.length > 0 ? (
              <ul
                className={styles.legacyScoresList}
                aria-label={`Lịch sử bản cũ của ${entry.game.title}`}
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
