'use client';

import { useState } from 'react';
import type { StorageStatus } from '../../../core/storage/index.ts';
import { describeStorageStatus } from '../../../lib/gameNavigation.ts';
import styles from './PersonalRecords.module.css';

export interface StorageStatusBannerProps {
  readonly storageStatus: StorageStatus;
  readonly onReloadFromStorage: () => void;
}

export function StorageStatusBanner({
  storageStatus,
  onReloadFromStorage,
}: StorageStatusBannerProps) {
  const [confirmingReload, setConfirmingReload] = useState(false);
  const info = describeStorageStatus(storageStatus);

  const bannerClass =
    info.kind === 'conflict'
      ? `${styles.statusBanner} ${styles.statusConflict}`
      : info.kind === 'warning'
        ? `${styles.statusBanner} ${styles.statusWarning}`
        : info.kind === 'temporary'
          ? `${styles.statusBanner} ${styles.statusTemporary}`
          : `${styles.statusBanner} ${styles.statusPersistent}`;

  return (
    <section
      className={bannerClass}
      role="status"
      aria-live="polite"
      data-testid="records-storage-banner"
      data-storage-mode={storageStatus.mode}
      data-storage-reason={storageStatus.reason ?? 'none'}
    >
      <div className={styles.statusHeader}>
        <h2 className={styles.statusTitle}>{info.title}</h2>
        {info.canReload && !confirmingReload ? (
          <button
            type="button"
            className={styles.secondaryBtn}
            data-testid="conflict-reload-btn"
            onClick={() => setConfirmingReload(true)}
          >
            Tải lại từ bộ nhớ
          </button>
        ) : null}
      </div>
      <p className={styles.statusMessage}>{info.message}</p>

      {info.canReload && confirmingReload ? (
        <div
          className={styles.reloadPromptBox}
          role="region"
          aria-label="Xác nhận tải lại dữ liệu"
          data-testid="conflict-reload-warning"
        >
          <p className={styles.reloadPromptText}>
            Cảnh báo: Tải lại sẽ bỏ qua các kết quả tạm chưa lưu trong tab này
            để đồng bộ với dữ liệu mới nhất trên trình duyệt. Bạn có muốn tiếp
            tục?
          </p>
          <div className={styles.conflictActions}>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => setConfirmingReload(false)}
            >
              Hủy
            </button>
            <button
              type="button"
              className={styles.primaryBtnLink}
              data-testid="conflict-reload-confirm"
              onClick={() => {
                setConfirmingReload(false);
                onReloadFromStorage();
              }}
            >
              Xác nhận tải lại
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
