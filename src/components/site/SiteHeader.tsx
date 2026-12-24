'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { MobileMenu } from '../layout/MobileMenu.tsx';
import styles from './SiteNavigation.module.css';
import { StorageBootstrap } from './StorageBootstrap.tsx';

function normalizePathname(pathname: string | null): string {
  if (!pathname) {
    return '/';
  }
  return pathname.endsWith('/') ? pathname : `${pathname}/`;
}

export function SiteHeader() {
  const pathname = normalizePathname(usePathname());
  const isBest = pathname === '/vi/best/';
  const isAbout = pathname === '/vi/about/';

  return (
    <header className={styles.header} data-testid="site-header">
      <StorageBootstrap />
      <Link
        href="/"
        prefetch={false}
        className={`${styles.brand} brand`}
        aria-label="Almost100 — Về trang chủ"
      >
        <i className={styles.logo} aria-hidden="true" />
        <span>Almost100</span>
      </Link>
      <nav
        className={`${styles.desktopNav} desktop-nav`}
        aria-label="Điều hướng chính"
      >
        <Link
          href="/vi/best/"
          prefetch={false}
          aria-current={isBest ? 'page' : undefined}
          className={isBest ? styles.navActive : styles.navLink}
        >
          Kỷ lục
        </Link>
        <Link
          href="/vi/about/"
          prefetch={false}
          aria-current={isAbout ? 'page' : undefined}
          className={isAbout ? styles.navActive : styles.navLink}
        >
          Giới thiệu
        </Link>
      </nav>
      <MobileMenu currentPath={pathname} />
    </header>
  );
}
