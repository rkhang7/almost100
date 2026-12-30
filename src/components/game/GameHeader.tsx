'use client';

import Link from 'next/link';
import { getLocalizedHomePath } from '../../i18n/index.ts';
import { useDictionary, useLocale } from '../../i18n/LocaleContext.tsx';
import { LanguageSwitcher } from '../site/LanguageSwitcher.tsx';
import styles from './GameShell.module.css';

export interface GameHeaderProps {
  readonly onExit?: () => void;
}

export function GameHeader({ onExit }: GameHeaderProps) {
  const locale = useLocale();
  const dict = useDictionary();
  const homePath = getLocalizedHomePath(locale);

  return (
    <header className={styles.header}>
      <Link
        href={homePath}
        prefetch={false}
        className={styles.brand}
        aria-label={`${dict.siteName} — ${dict.gameShell.backToHome}`}
      >
        <i className={styles.logo} aria-hidden="true" />
        <span>{dict.siteName}</span>
      </Link>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <LanguageSwitcher />
        {onExit ? (
          <button
            type="button"
            className={styles.exitBtn}
            aria-label={dict.gameShell.exitGameAria}
            onClick={onExit}
          >
            {locale === 'en' ? 'Exit' : 'Thoát'}
          </button>
        ) : (
          <Link
            href={homePath}
            prefetch={false}
            className={styles.exitBtn}
            aria-label={dict.gameShell.exitGameAria}
          >
            {locale === 'en' ? 'Exit' : 'Thoát'}
          </Link>
        )}
      </div>
    </header>
  );
}
