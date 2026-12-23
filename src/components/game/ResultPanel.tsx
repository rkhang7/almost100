'use client';

import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import type { GameDefinition } from '../../core/engine/index.ts';
import type { GameResult, RecordDecision } from '../../core/results/index.ts';
import { formatScoreResult } from '../../core/scoring/index.ts';
import { GameNavigation } from '../site/GameNavigation.tsx';
import styles from './GameShell.module.css';

export interface ResultPanelProps {
  readonly gameTitle: string;
  readonly result: GameResult;
  readonly best: GameResult | null;
  readonly decision: RecordDecision | null;
  readonly rawErrorDescription: string | null;
  readonly showRawErrorDescription?: boolean;
  readonly copyButtonLabel?: string;
  readonly shortFeedback?: string | null;
  readonly nextGame?: GameDefinition | null;
  readonly onRetry: () => void;
  readonly onGoHome?: () => void;
  readonly copyTextBuilder?: (result: GameResult, formattedScore: string) => string;
  readonly recordDetail?: string | null;
  readonly extraContent?: ReactNode;
  readonly isPerfectCelebration?: boolean;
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
  showRawErrorDescription = true,
  copyButtonLabel = 'Thách bạn',
  shortFeedback,
  nextGame = null,
  onRetry,
  onGoHome,
  copyTextBuilder,
  recordDetail,
  extraContent,
  isPerfectCelebration = false,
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
  const isEqualRecord = decision?.reason === 'equal';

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

      <p className={styles.detail} aria-live="polite" data-testid="result-summary">
        {shortFeedback ?? result.summaryText}
      </p>

      <div className={styles.recordRow} data-testid="record-indication">
        {isPerfectCelebration && result.isPerfect ? (
          <div
            className={`${styles.recordBadge} ${styles.recordBadgePerfect}`}
            data-testid="perfect-celebration"
          >
            Hoàn hảo 100,00%!
          </div>
        ) : null}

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

        {isEqualRecord ? (
          <div
            className={`${styles.recordBadge} ${styles.recordBadgeEqual}`}
            data-testid="record-status"
            data-record-reason="equal"
          >
            Bằng kỷ lục cá nhân
          </div>
        ) : null}

        <div className={styles.bestCompact} data-testid="personal-best-row">
          <span>Kỷ lục cá nhân</span>
          <strong data-testid="personal-best-value">{displayedBest}</strong>
        </div>
      </div>

      {recordDetail ? (
        <p className={styles.recordDetail} data-testid="record-improvement">
          {recordDetail}
        </p>
      ) : null}

      <div className={styles.actions} data-testid="result-actions">
        <button
          type="button"
          className={styles.primaryBtn}
          data-testid="retry-btn"
          onClick={onRetry}
        >
          Chơi lại
        </button>
        <button
          type="button"
          className={styles.secondaryBtn}
          data-testid="copy-result-btn"
          disabled={copyState === 'copying'}
          onClick={() => {
            void handleCopy();
          }}
        >
          {copyState === 'copied' ? 'Đã sao chép' : copyButtonLabel}
        </button>
        {onGoHome ? (
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={onGoHome}
          >
            Trang chủ
          </button>
        ) : (
          <Link href="/" className={styles.actionLink}>
            Trang chủ
          </Link>
        )}
      </div>

      {copyState === 'copied' ? (
        <p
          className={styles.clipboardSuccess}
          role="status"
          aria-live="polite"
          data-testid="clipboard-success"
        >
          Đã sao chép thử thách! Gửi cho bạn bè ngay nhé.
        </p>
      ) : null}

      <GameNavigation nextGame={nextGame} />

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

      {showRawErrorDescription && rawErrorDescription ? (
        <p className={styles.rawErrorText} data-testid="raw-error-description">
          {rawErrorDescription}
        </p>
      ) : null}

      {extraContent}
    </>
  );
}
