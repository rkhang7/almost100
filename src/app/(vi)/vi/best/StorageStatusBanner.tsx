'use client';

import { useState } from 'react';
import type { StorageStatus } from '../../../../core/storage/index.ts';
import { useDictionary, useLocale } from '../../../../i18n/LocaleContext.tsx';
import { describeStorageStatus } from '../../../../lib/gameNavigation.ts';
import styles from './PersonalRecords.module.css';

export interface StorageStatusBannerProps {
  readonly storageStatus: StorageStatus;
  readonly onReloadFromStorage: () => void;
}

export function StorageStatusBanner({
  storageStatus,
  onReloadFromStorage,
}: StorageStatusBannerProps) {
  const locale = useLocale();
  const dict = useDictionary();
  const isEn = locale === 'en';
  const [confirmingReload, setConfirmingReload] = useState(false);
  const info = describeStorageStatus(storageStatus);

  const title = isEn ? dict.storage.persistentTitle : info.title;
  const message = isEn ? dict.storage.persistentMessage : info.message;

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
        <h2 className={styles.statusTitle}>{title}</h2>
        {info.canReload && !confirmingReload ? (
          <button
            type="button"
            className={styles.secondaryBtn}
            data-testid="conflict-reload-btn"
            onClick={() => setConfirmingReload(true)}
          >
            {dict.storage.reloadButton}
          </button>
        ) : null}
      </div>
      <p className={styles.statusMessage}>{message}</p>

      {info.canReload && confirmingReload ? (
        <div
          className={styles.reloadPromptBox}
          role="region"
          aria-label={isEn ? 'Confirm reload' : 'Xác nhận tải lại dữ liệu'}
          data-testid="conflict-reload-warning"
        >
          <p className={styles.reloadPromptText}>
            {isEn
              ? 'Warning: Reloading discards unsaved temporary results in this tab to sync with the latest browser storage. Continue?'
              : 'Cảnh báo: Tải lại sẽ bỏ qua các kết quả tạm chưa lưu trong tab này để đồng bộ với dữ liệu mới nhất trên trình duyệt. Bạn có muốn tiếp tục?'}
          </p>
          <div className={styles.conflictActions}>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => setConfirmingReload(false)}
            >
              {dict.records.cancel}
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
              {dict.records.confirm}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
