'use client';

import type { RecordGroupViewModel } from '../../../../lib/records.ts';
import styles from './PersonalRecords.module.css';

export interface PersonalBestSummaryProps {
  readonly gameId: string;
  readonly groupVm: RecordGroupViewModel;
  readonly onRequestClearGroup: (groupVm: RecordGroupViewModel) => void;
}

export function PersonalBestSummary({
  gameId,
  groupVm,
  onRequestClearGroup,
}: PersonalBestSummaryProps) {
  const { best, group, inputLabel, difficultyLabel, bestOutsideRecentHistory } =
    groupVm;

  if (!best) {
    return null;
  }

  const showDifficultyTag = group.difficulty !== 'standard';

  return (
    <div
      className={styles.bestSummaryBox}
      data-testid={`personal-best-summary-${gameId}`}
    >
      <div className={styles.bestTopRow}>
        <div className={styles.bestScoreGroup}>
          <span className={styles.bestEyebrow}>Ká»· lá»¥c tá»‘t nháº¥t</span>
          <strong
            className={styles.bestScoreValue}
            data-testid={`best-score-${gameId}`}
          >
            {best.details.formattedScore}
          </strong>
        </div>

        <div className={styles.bestMetaTags}>
          <span className={styles.metaTag} data-testid={`best-input-${gameId}`}>
            {inputLabel}
          </span>
          {showDifficultyTag ? (
            <span className={styles.metaTag}>Äá»™ khÃ³: {difficultyLabel}</span>
          ) : null}
          <span className={styles.metaTag} data-testid={`best-time-${gameId}`}>
            {best.playedAtFormatted}
          </span>
        </div>
      </div>

      <div className={styles.metricsGrid}>
        <div className={styles.metricItem}>
          <span className={styles.metricLabel}>
            {best.details.primaryErrorLabel}
          </span>
          <span
            className={styles.metricValue}
            data-testid={`best-error-${gameId}`}
          >
            {best.details.primaryErrorValue}
          </span>
        </div>
        {best.details.details.map((item) => (
          <div key={item.label} className={styles.metricItem}>
            <span className={styles.metricLabel}>{item.label}</span>
            <span className={styles.metricValue}>{item.value}</span>
          </div>
        ))}
      </div>

      {bestOutsideRecentHistory ? (
        <p
          className={styles.independentNote}
          data-testid={`best-independent-note-${gameId}`}
        >
          Ká»· lá»¥c cao nháº¥t váº«n Ä‘Æ°á»£c giá»¯ Ä‘á»™c láº­p ngoÃ i danh sÃ¡ch 20 lÆ°á»£t gáº§n nháº¥t.
        </p>
      ) : null}

      <div className={styles.bestFooterRow}>
        <details className={styles.techDetails}>
          <summary>ThÃ´ng tin ká»¹ thuáº­t</summary>
          <p className={styles.techDetailsBody}>
            MÃ£ trÃ² chÆ¡i: {group.gameId} Â· Luáº­t v{group.rulesVersion} Â· Cháº¥m
            Ä‘iá»ƒm v{group.scoringVersion} Â· Äá»™ khÃ³: {difficultyLabel} Â· ÄÆ¡n vá»‹:{' '}
            {group.unit}
          </p>
        </details>

        <button
          type="button"
          className={styles.dangerBtn}
          data-testid={`clear-group-btn-${gameId}`}
          onClick={() => onRequestClearGroup(groupVm)}
        >
          XÃ³a nhÃ³m nÃ y
        </button>
      </div>
    </div>
  );
}
