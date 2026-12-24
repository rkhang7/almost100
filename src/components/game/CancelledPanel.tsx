'use client';

import Link from 'next/link';
import type { CancelReason } from '../../core/engine/index.ts';
import styles from './GameShell.module.css';

const CANCEL_EXPLANATIONS: Readonly<Record<CancelReason, string>> = {
  USER_CANCELLED: 'Bạn đã hủy lượt chơi này.',
  TAB_HIDDEN: 'Lượt chơi đã bị hủy vì bạn chuyển sang tab khác.',
  WINDOW_BLUR: 'Lượt chơi đã bị hủy vì cửa sổ mất tiêu điểm.',
  INPUT_CHANGED: 'Lượt chơi đã bị hủy vì bạn đổi phương thức nhập giữa lượt.',
  POINTER_CANCELLED: 'Thao tác của bạn đã bị gián đoạn.',
};

export interface CancelledPanelProps {
  readonly cancelReason: CancelReason | null;
  readonly onRetry: () => void;
  readonly onGoHome?: () => void;
}

export function CancelledPanel({
  cancelReason,
  onRetry,
  onGoHome,
}: CancelledPanelProps) {
  const reasonText =
    cancelReason !== null
      ? CANCEL_EXPLANATIONS[cancelReason]
      : CANCEL_EXPLANATIONS.USER_CANCELLED;

  return (
    <>
      <h2 className={styles.cancelledTitle} data-testid="cancelled-heading">
        Lượt chơi đã hủy
      </h2>
      <div className={styles.detail} aria-live="polite" data-testid="cancelled-detail">
        <p className={styles.cancelReason}>{reasonText}</p>
        <p className={styles.cancelNote}>Kết quả lượt này không được ghi nhận.</p>
      </div>
      <div className={styles.actions}>
        <button type="button" className={styles.primaryBtn} onClick={onRetry}>
          Thử lại
        </button>
        {onGoHome ? (
          <button type="button" className={styles.secondaryBtn} onClick={onGoHome}>
            Trang chủ
          </button>
        ) : (
          <Link href="/" prefetch={false} className={styles.actionLink}>
            Trang chủ
          </Link>
        )}
      </div>
    </>
  );
}
