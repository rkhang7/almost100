'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  getLocalizedPath,
  persistLocalePreference,
  type Locale,
} from '../../i18n/index.ts';
import { useDictionary, useLocale } from '../../i18n/LocaleContext.tsx';
import styles from './LanguageSwitcher.module.css';

export interface LanguageSwitcherProps {
  readonly className?: string;
}

export function LanguageSwitcher({ className }: LanguageSwitcherProps) {
  const locale = useLocale();
  const dict = useDictionary();
  const pathname = usePathname() || '/';

  const viHref = getLocalizedPath(pathname, 'vi');
  const enHref = getLocalizedPath(pathname, 'en');

  const handleSelect = (target: Locale) => {
    persistLocalePreference(target);
  };

  return (
    <div
      className={className ? `${styles.switcher} ${className}` : styles.switcher}
      role="group"
      aria-label={dict.nav.languageSwitcherLabel}
      data-testid="language-switcher"
    >
      <Link
        href={viHref}
        prefetch={false}
        hrefLang="vi"
        aria-label={dict.nav.switchToVi}
        aria-current={locale === 'vi' ? 'true' : undefined}
        data-testid="lang-switch-vi"
        className={locale === 'vi' ? `${styles.option} ${styles.active}` : styles.option}
        onClick={() => handleSelect('vi')}
      >
        VI
      </Link>
      <Link
        href={enHref}
        prefetch={false}
        hrefLang="en"
        aria-label={dict.nav.switchToEn}
        aria-current={locale === 'en' ? 'true' : undefined}
        data-testid="lang-switch-en"
        className={locale === 'en' ? `${styles.option} ${styles.active}` : styles.option}
        onClick={() => handleSelect('en')}
      >
        EN
      </Link>
    </div>
  );
}
