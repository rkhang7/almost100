'use client';

import { useDictionary, useLocale } from '../../../../i18n/LocaleContext.tsx';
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
  const locale = useLocale();
  const dict = useDictionary();
  const isEn = locale === 'en';
  const { best, group, inputLabel, difficultyLabel, bestOutsideRecentHistory } =
    groupVm;

  if (!best) {
    return null;
  }

  const showDifficultyTag = group.difficulty !== 'standard';
  const localizedInputLabel =
    dict.records.inputLabels[group.inputType] ?? inputLabel;

  return (
    <div
      className={styles.bestSummaryBox}
      data-testid={`personal-best-summary-${gameId}`}
    >
      <div className={styles.bestTopRow}>
        <div className={styles.bestScoreGroup}>
          <span className={styles.bestEyebrow}>{dict.records.bestScore}</span>
          <strong
            className={styles.bestScoreValue}
            data-testid={`best-score-${gameId}`}
          >
            {best.details.formattedScore}
          </strong>
        </div>

        <div className={styles.bestMetaTags}>
          <span className={styles.metaTag} data-testid={`best-input-${gameId}`}>
            {localizedInputLabel}
          </span>
          {showDifficultyTag ? (
            <span className={styles.metaTag}>
              {isEn ? `Difficulty: ${difficultyLabel}` : `Độ khó: ${difficultyLabel}`}
            </span>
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
          {isEn
            ? 'Your highest personal best is kept separately outside the 20 most recent attempts.'
            : 'Kỷ lục cao nhất vẫn được giữ độc lập ngoài danh sách 20 lượt gần nhất.'}
        </p>
      ) : null}

      <div className={styles.bestFooterRow}>
        <details className={styles.techDetails}>
          <summary>{isEn ? 'Technical details' : 'Thông tin kỹ thuật'}</summary>
          <p className={styles.techDetailsBody}>
            {isEn
              ? `Game ID: ${group.gameId} · Rules v${group.rulesVersion} · Scoring v${group.scoringVersion} · Difficulty: ${difficultyLabel} · Unit: ${group.unit}`
              : `Mã trò chơi: ${group.gameId} · Luật v${group.rulesVersion} · Chấm điểm v${group.scoringVersion} · Độ khó: ${difficultyLabel} · Đơn vị: ${group.unit}`}
          </p>
        </details>

        <button
          type="button"
          className={styles.dangerBtn}
          data-testid={`clear-group-btn-${gameId}`}
          onClick={() => onRequestClearGroup(groupVm)}
        >
          {dict.records.clearGroup}
        </button>
      </div>
    </div>
  );
}
