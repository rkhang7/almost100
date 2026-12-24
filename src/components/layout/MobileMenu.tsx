'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import styles from '../site/SiteNavigation.module.css';

export interface MobileMenuProps {
  readonly currentPath?: string;
}

export function MobileMenu({ currentPath = '/' }: MobileMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        buttonRef.current?.focus();
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (
        containerRef.current &&
        target instanceof Node &&
        !containerRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [open]);

  const isBest = currentPath === '/vi/best/';
  const isAbout = currentPath === '/vi/about/';

  return (
    <div className={`${styles.mobileNav} mobile-nav`} ref={containerRef}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.menuToggle}
        aria-expanded={open}
        aria-controls="mobile-nav-menu"
        aria-label={open ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
        onClick={() => setOpen((prev) => !prev)}
      >
        <svg
          aria-hidden="true"
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="round"
        >
          {open ? (
            <>
              <path d="M6 6L18 18" />
              <path d="M18 6L6 18" />
            </>
          ) : (
            <>
              <path d="M4 7H20" />
              <path d="M4 12H20" />
              <path d="M4 17H20" />
            </>
          )}
        </svg>
      </button>
      {open ? (
        <nav
          id="mobile-nav-menu"
          className={styles.mobileMenu}
          aria-label="Điều hướng di động"
        >
          <Link
            href="/vi/best/"
            prefetch={false}
            aria-current={isBest ? 'page' : undefined}
            className={isBest ? styles.mobileMenuActive : styles.mobileMenuLink}
            onClick={() => setOpen(false)}
          >
            Kỷ lục
          </Link>
          <Link
            href="/vi/about/"
            prefetch={false}
            aria-current={isAbout ? 'page' : undefined}
            className={isAbout ? styles.mobileMenuActive : styles.mobileMenuLink}
            onClick={() => setOpen(false)}
          >
            Giới thiệu
          </Link>
        </nav>
      ) : null}
    </div>
  );
}
