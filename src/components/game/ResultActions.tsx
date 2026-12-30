'use client';

import type { RefObject } from 'react';
import { useDictionary, useLocale } from '../../i18n/LocaleContext.tsx';
import styles from './GameShell.module.css';

export type ResultCopyState = 'idle' | 'copying' | 'copied' | 'failed';

export interface ResultActionsProps {
  readonly onRetry: () => void;
  readonly onCopy: () => void;
  readonly copyState: ResultCopyState;
  readonly copyButtonLabel: string;
  readonly shareText: string;
  readonly onOpenCard?: () => void;
  readonly cardTriggerRef?: RefObject<HTMLButtonElement | null>;
}

export function ResultActions({
  onRetry,
  onCopy,
  copyState,
  copyButtonLabel,
  shareText,
  onOpenCard,
  cardTriggerRef,
}: ResultActionsProps) {
  const locale = useLocale();
  const dict = useDictionary();

  return (
    <>
      <div className={styles.actions} data-testid="result-actions">
        <button
          type="button"
          className={`${styles.primaryBtn} ${styles.retryPrimaryBtn}`}
          data-testid="retry-btn"
          onClick={onRetry}
        >
          {dict.gameShell.playAgain}
        </button>
        <button
          type="button"
          className={`${styles.secondaryBtn} ${styles.shareSecondaryBtn}`}
          data-testid="copy-result-btn"
          disabled={copyState === 'copying'}
          onClick={onCopy}
        >
          {copyState === 'copied' ? dict.gameShell.copied : copyButtonLabel}
        </button>
      </div>

      {onOpenCard ? (
        <div className={styles.shareToolsRow}>
          <button
            ref={cardTriggerRef}
            type="button"
            className={styles.shareToolBtn}
            data-testid="open-result-card-btn"
            onClick={onOpenCard}
          >
            {locale === 'en' ? 'Download image card' : 'Tải thẻ ảnh'}
          </button>
        </div>
      ) : null}

      {copyState === 'copied' ? (
        <p
          className={styles.clipboardSuccess}
          role="status"
          aria-live="polite"
          data-testid="clipboard-success"
        >
          {locale === 'en'
            ? 'Challenge copied! Send it to your friends.'
            : 'Đã sao chép thử thách! Gửi cho bạn bè ngay nhé.'}
        </p>
      ) : null}

      {copyState === 'failed' ? (
        <div
          className={styles.clipboardFallback}
          role="region"
          aria-live="polite"
          data-testid="clipboard-fallback"
        >
          <p className={styles.clipboardFallbackLabel}>
            {locale === 'en'
              ? 'Could not copy automatically. Copy manually:'
              : 'Không thể tự sao chép. Hãy sao chép thủ công:'}
          </p>
          <input
            type="text"
            readOnly
            value={shareText}
            aria-label={
              locale === 'en'
                ? 'Result text to copy'
                : 'Nội dung kết quả để sao chép'
            }
            className={styles.clipboardFallbackInput}
            onFocus={(event) => event.currentTarget.select()}
          />
        </div>
      ) : null}
    </>
  );
}
