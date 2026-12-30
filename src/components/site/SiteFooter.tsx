'use client';

import Link from 'next/link';
import {
  getLocalizedAboutPath,
  getLocalizedHomePath,
  getLocalizedRecordsPath,
} from '../../i18n/index.ts';
import { useDictionary, useLocale } from '../../i18n/LocaleContext.tsx';
import styles from './SiteNavigation.module.css';

export function SiteFooter() {
  const locale = useLocale();
  const dict = useDictionary();
  const homePath = getLocalizedHomePath(locale);
  const recordsPath = getLocalizedRecordsPath(locale);
  const aboutPath = getLocalizedAboutPath(locale);

  return (
    <footer className={styles.footer} data-testid="site-footer">
      <div className={styles.footerBrand}>
        <b>{dict.siteName}</b>
        <span>· {dict.footer.tagline}</span>
      </div>
      <nav className={styles.footerLinks} aria-label={dict.nav.footerNavLabel}>
        <Link href={homePath} prefetch={false}>{dict.nav.home}</Link>
        <Link href={recordsPath} prefetch={false}>{dict.nav.records}</Link>
        <Link href={aboutPath} prefetch={false}>{dict.nav.about}</Link>
      </nav>
    </footer>
  );
}
