'use client';

import Link from 'next/link';
import type { CancelReason } from '../../core/engine/index.ts';
import { getLocalizedHomePath } from '../../i18n/index.ts';
import { useDictionary, useLocale } from '../../i18n/LocaleContext.tsx';
import styles from './GameShell.module.css';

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
  const locale = useLocale();
  const dict = useDictionary();
  const homePath = getLocalizedHomePath(locale);
  const key = cancelReason ?? 'USER_CANCELLED';
  const reasonText =
    dict.gameShell.cancelReasons[key] ??
    dict.gameShell.cancelReasons.USER_CANCELLED;
  const noteText =
    locale === 'en'
      ? 'This attempt was not recorded.'
      : 'Kết quả lượt này không được ghi nhận.';

  return (
    <>
      <h2 className={styles.cancelledTitle} data-testid="cancelled-heading">
        {dict.gameShell.cancelledTitle}
      </h2>
      <div className={styles.detail} aria-live="polite" data-testid="cancelled-detail">
        <p className={styles.cancelReason}>{reasonText}</p>
        <p className={styles.cancelNote}>{noteText}</p>
      </div>
      <div className={styles.actions}>
        <button type="button" className={styles.primaryBtn} onClick={onRetry}>
          {dict.gameShell.retry}
        </button>
        {onGoHome ? (
          <button type="button" className={styles.secondaryBtn} onClick={onGoHome}>
            {dict.nav.home}
          </button>
        ) : (
          <Link href={homePath} prefetch={false} className={styles.actionLink}>
            {dict.nav.home}
          </Link>
        )}
      </div>
    </>
  );
}
