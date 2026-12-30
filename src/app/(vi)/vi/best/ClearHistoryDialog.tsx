'use client';

import { useEffect, useRef } from 'react';
import { useDictionary, useLocale } from '../../../../i18n/LocaleContext.tsx';
import styles from './PersonalRecords.module.css';

export interface ClearHistoryDialogProps {
  readonly open: boolean;
  readonly targetLabel: string;
  readonly includeLegacyDisclosure: boolean;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}

export function ClearHistoryDialog({
  open,
  targetLabel,
  includeLegacyDisclosure,
  onCancel,
  onConfirm,
}: ClearHistoryDialogProps) {
  const locale = useLocale();
  const dict = useDictionary();
  const isEn = locale === 'en';
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);
  const confirmBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    const previousFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    cancelBtnRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCancel();
        return;
      }

      if (event.key === 'Tab') {
        const focusables = [cancelBtnRef.current, confirmBtnRef.current].filter(
          (el): el is HTMLButtonElement => el !== null && !el.disabled,
        );
        if (focusables.length === 0) {
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey) {
          if (document.activeElement === first || !dialogRef.current?.contains(document.activeElement)) {
            event.preventDefault();
            last.focus();
          }
        } else if (
          document.activeElement === last ||
          !dialogRef.current?.contains(document.activeElement)
        ) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (previousFocused && previousFocused.isConnected) {
        previousFocused.focus();
      }
    };
  }, [open, onCancel]);

  if (!open) {
    return null;
  }

  return (
    <div
      className={styles.dialogBackdrop}
      role="presentation"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          onCancel();
        }
      }}
    >
      <div
        ref={dialogRef}
        className={styles.dialogPanel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="clear-dialog-title"
        aria-describedby="clear-dialog-description"
        data-testid="clear-history-dialog"
      >
        <h2 id="clear-dialog-title" className={styles.dialogTitle}>
          {dict.records.confirmClearTitle}
        </h2>
        <p id="clear-dialog-description" className={styles.dialogBody}>
          {isEn
            ? `This will clear the selected history and personal best (${targetLabel}) on this device.`
            : `Hành động này sẽ xóa lịch sử và kỷ lục được chọn (${targetLabel}) trên thiết bị này.`}
        </p>

        {includeLegacyDisclosure ? (
          <p className={styles.dialogDisclosure} data-testid="legacy-clear-disclosure">
            {isEn
              ? 'Note: Original legacy browser data is kept intact and will not be re-imported automatically after clearing.'
              : 'Lưu ý: Dữ liệu gốc từ phiên bản cũ trên trình duyệt vẫn được giữ nguyên và sẽ không tự động nhập lại sau khi xóa.'}
          </p>
        ) : null}

        <div className={styles.dialogActions}>
          <button
            ref={cancelBtnRef}
            type="button"
            className={styles.secondaryBtn}
            data-testid="clear-dialog-cancel"
            onClick={onCancel}
          >
            Hủy
          </button>
          <button
            ref={confirmBtnRef}
            type="button"
            className={styles.dangerBtn}
            data-testid="clear-dialog-confirm"
            onClick={onConfirm}
          >
            Xóa dữ liệu
          </button>
        </div>
      </div>
    </div>
  );
}
