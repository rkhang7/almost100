'use client';

import type { SaveResultOutcome, StorageStatus } from '../../core/storage/index.ts';
import styles from './GameShell.module.css';

export interface StorageNoticeProps {
  readonly storageStatus: StorageStatus;
  readonly lastSaveOutcome: SaveResultOutcome | null;
}

export function StorageNotice({
  storageStatus,
  lastSaveOutcome,
}: StorageNoticeProps) {
  const isTemporary =
    !storageStatus.isPersistent ||
    (lastSaveOutcome !== null && !lastSaveOutcome.persisted);

  if (!isTemporary) {
    return null;
  }

  const isConflict = storageStatus.reason === 'conflict';
  const message = isConflict
    ? 'Dữ liệu đã thay đổi ở tab khác. Kết quả mới chỉ được giữ tạm trong tab này.'
    : 'Kết quả đang được lưu tạm trong phiên này.';

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="storage-notice"
      data-storage-mode={storageStatus.mode}
      data-storage-reason={storageStatus.reason ?? 'none'}
      className={
        isConflict
          ? `${styles.storageNotice} ${styles.storageNoticeConflict}`
          : styles.storageNotice
      }
    >
      {message}
    </div>
  );
}
