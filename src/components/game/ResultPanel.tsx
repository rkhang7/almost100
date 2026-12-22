'use client';

import { useEffect, useState } from 'react';
import type { GameResult, RecordDecision } from '../../core/results/index.ts';
import { formatScoreResult } from '../../core/scoring/index.ts';
import styles from './GameShell.module.css';

export interface ResultPanelProps {
  readonly gameTitle: string;
  readonly result: GameResult;
  readonly best: GameResult | null;
  readonly decision: RecordDecision | null;
  readonly rawErrorDescription: string | null;
  readonly onRetry: () => void;
  readonly onGoHome?: () => void;
  readonly copyTextBuilder?: (result: GameResult, formattedScore: string) => string;
}

type CopyState = 'idle' | 'copying' | 'copied' | 'failed';

function defaultShareText(
  gameTitle: string,
  formattedScore: string,
  summaryText: string,
): string {
  return `Almost100 · ${gameTitle} · ${formattedScore} (${summaryText}) — Bạn thử xem?`;
}

export function ResultPanel({
  gameTitle,
  result,
  best,
  decision,
  rawErrorDescription,
  onRetry,
  onGoHome,
  copyTextBuilder,
}: ResultPanelProps) {
  const [copyState, setCopyState] = useState<CopyState>('idle');

  useEffect(() => {
    setCopyState('idle');
  }, [result]);

  const formattedScore = formatScoreResult(result);
  const displayedBest = best ? formatScoreResult(best) : formattedScore;
  const shareText = copyTextBuilder
    ? copyTextBuilder(result, formattedScore)
    : defaultShareText(gameTitle, formattedScore, result.summaryText);

  const isFirstRecord = decision?.reason === 'first-record';
  const isImprovedRecord = decision?.reason === 'improved';

  const handleCopy = async (): Promise<void> => {
    if (copyState === 'copying') {
      return;
    }
    setCopyState('copying');
    try {
      if (
        typeof navigator === 'undefined' ||
        !navigator.clipboard ||
        typeof navigator.clipboard.writeText !== 'function'
      ) {
        setCopyState('failed');
        return;
      }
      await navigator.clipboard.writeText(shareText);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
  };

  return (
    <>
      <p className={styles.eyebrow}>Kết quả của bạn</p>
      <div className={styles.score} data-testid="result-score">
        {formattedScore}
      </div>

      {isFirstRecord ? (
        <div
          className={styles.recordBadge}
          data-testid="record-status"
          data-record-reason="first-record"
        >
          Kỷ lục đầu tiên
        </div>
      ) : null}

      {isImprovedRecord ? (
        <div
          className={`${styles.recordBadge} ${styles.recordBadgeNew}`}
          data-testid="record-status"
          data-record-reason="improved"
        >
          Kỷ lục mới!
        </div>
      ) : null}

      <p className={styles.detail} aria-live="polite" data-testid="result-summary">
        {result.summaryText}
      </p>

      {rawErrorDescription ? (
        <p className={styles.rawErrorText} data-testid="raw-error-description">
          {rawErrorDescription}
        </p>
      ) : null}

      <div className={styles.best} data-testid="personal-best-row">
        <span>Kỷ lục cá nhân</span>
        <strong data-testid="personal-best-value">{displayedBest}</strong>
      </div>

      <div className={styles.actions}>
        <button type="button" className={styles.primaryBtn} onClick={onRetry}>
          Chơi lại
        </button>
        <button
          type="button"
          className={styles.secondaryBtn}
          disabled={copyState === 'copying'}
          onClick={() => {
            void handleCopy();
          }}
        >
          {copyState === 'copied' ? 'Đã sao chép' : 'Sao chép kết quả'}
        </button>
        {onGoHome ? (
          <button type="button" className={styles.secondaryBtn} onClick={onGoHome}>
            Trang chủ
          </button>
        ) : (
          <a href="/" className={styles.actionLink}>
            Trang chủ
          </a>
        )}
      </div>

      {copyState === 'failed' ? (
        <div
          className={styles.clipboardFallback}
          role="region"
          aria-live="polite"
          data-testid="clipboard-fallback"
        >
          <p className={styles.clipboardFallbackLabel}>
            Không thể tự sao chép. Hãy sao chép thủ công:
          </p>
          <input
            type="text"
            readOnly
            value={shareText}
            aria-label="Nội dung kết quả để sao chép"
            className={styles.clipboardFallbackInput}
            onFocus={(event) => event.currentTarget.select()}
          />
        </div>
      ) : null}
    </>
  );
}
