'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  getLocalizedAboutPath,
  getLocalizedHomePath,
  getLocalizedRecordsPath,
} from '../../i18n/index.ts';
import { useDictionary, useLocale } from '../../i18n/LocaleContext.tsx';
import { MobileMenu } from '../layout/MobileMenu.tsx';
import { LanguageSwitcher } from './LanguageSwitcher.tsx';
import styles from './SiteNavigation.module.css';
import { StorageBootstrap } from './StorageBootstrap.tsx';

function normalizePathname(pathname: string | null): string {
  if (!pathname) {
    return '/';
  }
  return pathname.endsWith('/') ? pathname : `${pathname}/`;
}

export function SiteHeader() {
  const locale = useLocale();
  const dict = useDictionary();
  const pathname = normalizePathname(usePathname());
  const homePath = getLocalizedHomePath(locale);
  const recordsPath = getLocalizedRecordsPath(locale);
  const aboutPath = getLocalizedAboutPath(locale);
  const isBest = pathname === recordsPath;
  const isAbout = pathname === aboutPath;

  return (
    <header className={styles.header} data-testid="site-header">
      <StorageBootstrap />
      <a href="#main-content" className={styles.skipLink}>
        {dict.skipToContent}
      </a>
      <Link
        href={homePath}
        prefetch={false}
        className={`${styles.brand} brand`}
        aria-label={`${dict.siteName} — ${dict.gameShell.backToHome}`}
      >
        <i className={styles.logo} aria-hidden="true" />
        <span>{dict.siteName}</span>
      </Link>
      <div className={styles.headerRight}>
        <nav
          className={`${styles.desktopNav} desktop-nav`}
          aria-label={dict.nav.mainNavLabel}
        >
          <Link
            href={recordsPath}
            prefetch={false}
            aria-current={isBest ? 'page' : undefined}
            className={isBest ? styles.navActive : styles.navLink}
          >
            {dict.nav.records}
          </Link>
          <Link
            href={aboutPath}
            prefetch={false}
            aria-current={isAbout ? 'page' : undefined}
            className={isAbout ? styles.navActive : styles.navLink}
          >
            {dict.nav.about}
          </Link>
        </nav>
        <LanguageSwitcher />
        <MobileMenu currentPath={pathname} />
      </div>
    </header>
  );
}
