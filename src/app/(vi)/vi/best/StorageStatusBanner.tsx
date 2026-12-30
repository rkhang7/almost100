'use client';

import { useState } from 'react';
import type { StorageStatus } from '../../../../core/storage/index.ts';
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
            Táº£i láº¡i tá»« bá»™ nhá»›
          </button>
        ) : null}
      </div>
      <p className={styles.statusMessage}>{info.message}</p>

      {info.canReload && confirmingReload ? (
        <div
          className={styles.reloadPromptBox}
          role="region"
          aria-label="XÃ¡c nháº­n táº£i láº¡i dá»¯ liá»‡u"
          data-testid="conflict-reload-warning"
        >
          <p className={styles.reloadPromptText}>
            Cáº£nh bÃ¡o: Táº£i láº¡i sáº½ bá» qua cÃ¡c káº¿t quáº£ táº¡m chÆ°a lÆ°u trong tab nÃ y
            Ä‘á»ƒ Ä‘á»“ng bá»™ vá»›i dá»¯ liá»‡u má»›i nháº¥t trÃªn trÃ¬nh duyá»‡t. Báº¡n cÃ³ muá»‘n tiáº¿p
            tá»¥c?
          </p>
          <div className={styles.conflictActions}>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => setConfirmingReload(false)}
            >
              Há»§y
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
              XÃ¡c nháº­n táº£i láº¡i
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
