'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import { useLocale } from '../../i18n/LocaleContext.tsx';
import type { ResultCardData } from '../../lib/resultCardCanvas.ts';
import { shareFileViaNativeApi } from '../../lib/shareResult.ts';
import styles from './GameShell.module.css';

export interface ResultCardModalProps {
  readonly open: boolean;
  readonly cardData: ResultCardData;
  readonly onClose: () => void;
  readonly returnFocusRef?: RefObject<HTMLButtonElement | null>;
}

/**
 * Accessible dialog displaying a preview of the generated 1080x1080 PNG
 * achievement card. Dynamically imports `resultCardCanvas.ts` only when opened
 * so no extra Canvas code loads eagerly on the homepage.
 */
export function ResultCardModal({
  open,
  cardData,
  onClose,
  returnFocusRef,
}: ResultCardModalProps) {
  const locale = useLocale();
  const isEn = locale === 'en';
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    let cancelled = false;
    setLoading(true);
    setStatusMessage(null);
    setDataUrl(null);
    setBlob(null);

    import('../../lib/resultCardCanvas.ts')
      .then(({ renderResultCardPng }) => renderResultCardPng(cardData))
      .then((rendered) => {
        if (cancelled) {
          return;
        }
        setDataUrl(rendered.dataUrl);
        setBlob(rendered.blob);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) {
          return;
        }
        setStatusMessage(
          isEn
            ? 'Could not generate result image. Please try again.'
            : 'Không thể tạo ảnh kết quả. Vui lòng thử lại.',
        );
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, cardData, isEn]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtnRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      returnFocusRef?.current?.focus();
    };
  }, [open, onClose, returnFocusRef]);

  if (!open) {
    return null;
  }

  const filename = `almost100-${cardData.gameId}.png`;

  const triggerDownload = (): void => {
    if (!dataUrl) {
      return;
    }
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setStatusMessage(
      isEn
        ? 'Downloaded PNG result card (1080×1080).'
        : 'Đã tải thẻ kết quả PNG (1080×1080).',
    );
  };

  const handleShareOrDownload = async (): Promise<void> => {
    if (!blob) {
      triggerDownload();
      return;
    }
    const outcome = await shareFileViaNativeApi(
      blob,
      filename,
      `Almost100 — ${cardData.gameTitle}`,
      isEn
        ? `I scored ${cardData.formattedScore}!`
        : `Tôi đạt ${cardData.formattedScore}!`,
    );
    if (outcome === 'shared') {
      setStatusMessage(
        isEn ? 'Result card shared!' : 'Đã chia sẻ thẻ kết quả!',
      );
    } else if (outcome === 'cancelled') {
      setStatusMessage(isEn ? 'Sharing cancelled.' : 'Đã hủy chia sẻ.');
    } else {
      triggerDownload();
    }
  };

  return (
    <div
      className={styles.cardModalBackdrop}
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className={styles.cardModalDialog}
        role="dialog"
        aria-modal="true"
        aria-label={
          isEn
            ? 'Almost100 achievement card preview'
            : 'Xem trước thẻ thành tích Almost100'
        }
        data-testid="result-card-modal"
      >
        <div className={styles.cardModalHeader}>
          <h2 className={styles.cardModalTitle}>
            {isEn
              ? 'Achievement card (1080×1080)'
              : 'Thẻ thành tích (1080×1080)'}
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            className={styles.secondaryBtn}
            onClick={onClose}
            data-testid="result-card-close-btn"
          >
            {isEn ? 'Close' : 'Đóng'}
          </button>
        </div>

        <div className={styles.cardModalPreview}>
          {loading ? (
            <p className={styles.detail}>
              {isEn ? 'Generating image…' : 'Đang tạo ảnh…'}
            </p>
          ) : dataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={dataUrl}
              alt={
                isEn
                  ? `Achievement card for ${cardData.gameTitle} scoring ${cardData.formattedScore}`
                  : `Thẻ thành tích ${cardData.gameTitle} đạt ${cardData.formattedScore}`
              }
              className={styles.cardModalImage}
              data-testid="result-card-preview-img"
            />
          ) : null}
        </div>

        {statusMessage ? (
          <p
            className={styles.clipboardSuccess}
            role="status"
            aria-live="polite"
            data-testid="result-card-status"
          >
            {statusMessage}
          </p>
        ) : null}

        <div className={styles.cardModalActions}>
          <button
            type="button"
            className={styles.primaryBtn}
            disabled={!dataUrl}
            onClick={triggerDownload}
            data-testid="result-card-download-btn"
          >
            {isEn ? 'Download PNG' : 'Tải ảnh PNG'}
          </button>
          <button
            type="button"
            className={styles.secondaryBtn}
            disabled={!blob}
            onClick={() => {
              void handleShareOrDownload();
            }}
            data-testid="result-card-share-btn"
          >
            {isEn ? 'Share image' : 'Chia sẻ ảnh'}
          </button>
        </div>
      </div>
    </div>
  );
}
