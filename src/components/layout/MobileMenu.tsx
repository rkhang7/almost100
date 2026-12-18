'use client';

import { useEffect, useRef, useState } from 'react';

export function MobileMenu() {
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
      if (containerRef.current && target instanceof Node && !containerRef.current.contains(target)) {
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

  return (
    <div className="mobile-nav" ref={containerRef}>
      <button
        ref={buttonRef}
        type="button"
        className="menu-toggle"
        aria-expanded={open}
        aria-controls="mobile-nav-menu"
        aria-label={open ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
        onClick={() => setOpen((prev) => !prev)}
      >
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round">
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
        <nav id="mobile-nav-menu" className="mobile-menu" aria-label="Điều hướng di động">
          <a href="prototype.html?view=best" onClick={() => setOpen(false)}>
            Kỷ lục
          </a>
          <a href="prototype.html?view=rank" onClick={() => setOpen(false)}>
            Xếp hạng mẫu
          </a>
        </nav>
      ) : null}
    </div>
  );
}
