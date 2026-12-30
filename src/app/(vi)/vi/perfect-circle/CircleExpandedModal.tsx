'use client';

import { useEffect, useMemo, useRef, type RefObject } from 'react';
import {
  PERFECT_CIRCLE_DEFINITION,
  buildCircleVisualFocus,
  renderPerfectCircleBoard,
  type PerfectCircleEvaluation,
} from '../../../../games/perfect-circle/index.ts';
import {
  applyLogicalTransformToContext,
  computeCanvasBackingMetrics,
} from '../../../../core/input/index.ts';
import styles from './PerfectCircleGame.module.css';

export interface CircleExpandedModalProps {
  readonly open: boolean;
  readonly evaluation: PerfectCircleEvaluation;
  readonly formattedScore: string;
  readonly showOverlays: boolean;
  readonly onToggleOverlays: () => void;
  readonly onClose: () => void;
  readonly returnFocusRef?: RefObject<HTMLButtonElement | null>;
}

/**
 * Accessible expanded inspection dialog for G01 Perfect Circle.
 * Reuses the authoritative vector renderer without modifying scores, starting
 * rounds, entering browser fullscreen, or persisting dialog state.
 */
export function CircleExpandedModal({
  open,
  evaluation,
  formattedScore,
  showOverlays,
  onToggleOverlays,
  onClose,
  returnFocusRef,
}: CircleExpandedModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const savedScrollRef = useRef<{ x: number; y: number; overflow: string } | null>(null);

  const visualFocus = useMemo(
    () => buildCircleVisualFocus(evaluation),
    [evaluation],
  );

  // Focus management, Escape close, focus trap, and scroll lock/restoration
  useEffect(() => {
    if (!open || typeof window === 'undefined') {
      return;
    }

    const triggerEl = returnFocusRef?.current ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    savedScrollRef.current = {
      x: window.scrollX,
      y: window.scrollY,
      overflow: document.body.style.overflow,
    };
    document.body.style.overflow = 'hidden';

    // Move focus immediately to obvious close action
    closeBtnRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), summary, [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusable.length === 0) {
          event.preventDefault();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;
        if (event.shiftKey) {
          if (active === first || !dialogRef.current.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last || !dialogRef.current.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      if (savedScrollRef.current) {
        document.body.style.overflow = savedScrollRef.current.overflow;
        window.scrollTo(savedScrollRef.current.x, savedScrollRef.current.y);
        savedScrollRef.current = null;
      }
      if (triggerEl && typeof triggerEl.focus === 'function') {
        triggerEl.focus();
      }
    };
  }, [open, onClose, returnFocusRef]);

  // High-DPI vector canvas rendering synchronized with ResizeObserver and overlay toggle
  useEffect(() => {
    if (!open) {
      return;
    }
    const wrap = canvasWrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) {
      return;
    }

    let rafId: number | null = null;
    let disposed = false;

    const draw = (): void => {
      rafId = null;
      if (disposed) {
        return;
      }
      const rect = wrap.getBoundingClientRect();
      const dpr =
        typeof window !== 'undefined' && Number.isFinite(window.devicePixelRatio) && window.devicePixelRatio > 0
          ? window.devicePixelRatio
          : 1;
      const metrics = computeCanvasBackingMetrics(
        rect.width,
        rect.height,
        dpr,
        PERFECT_CIRCLE_DEFINITION.logicalSize,
        'contain',
      );
      if (metrics.isZeroSize) {
        return;
      }
      if (canvas.width !== metrics.backingWidth) {
        canvas.width = metrics.backingWidth;
      }
      if (canvas.height !== metrics.backingHeight) {
        canvas.height = metrics.backingHeight;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      applyLogicalTransformToContext(ctx, metrics);
      renderPerfectCircleBoard(ctx, {
        state: 'COMPLETED',
        activeStroke: evaluation.points,
        evaluation,
        showOverlays,
      });
    };

    const schedule = (): void => {
      if (disposed || rafId !== null) {
        return;
      }
      if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
        rafId = window.requestAnimationFrame(draw);
      } else {
        draw();
      }
    };

    schedule();
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(schedule);
      observer.observe(wrap);
    }
    window.addEventListener('resize', schedule);
    return () => {
      disposed = true;
      if (rafId !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(rafId);
      }
      observer?.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, [open, evaluation, showOverlays]);

  if (!open) {
    return null;
  }

  return (
    <div
      className={styles.modalBackdrop}
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      data-testid="circle-expanded-backdrop"
    >
      <div
        ref={dialogRef}
        className={styles.modalDialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="circle-expanded-title"
        data-testid="circle-expanded-dialog"
      >
        <div className={styles.modalHeader}>
          <div className={styles.modalTitleGroup}>
            <h2 id="circle-expanded-title" className={styles.modalTitle}>
              Xem lá»›n nÃ©t váº½
            </h2>
            <span className={styles.modalScoreBadge} data-testid="circle-expanded-score">
              {formattedScore}
            </span>
          </div>
          <div className={styles.modalHeaderActions}>
            <button
              type="button"
              className={`${styles.inspectBtn} ${showOverlays ? styles.inspectBtnActive : ''}`}
              aria-pressed={showOverlays}
              data-testid="circle-expanded-overlay-toggle"
              onClick={onToggleOverlays}
            >
              {showOverlays ? 'áº¨n gá»£i Ã½' : 'Hiá»‡n gá»£i Ã½'}
            </button>
            <button
              ref={closeBtnRef}
              type="button"
              className={styles.modalCloseBtn}
              data-testid="circle-expanded-close"
              onClick={onClose}
            >
              ÄÃ³ng
            </button>
          </div>
        </div>

        <div ref={canvasWrapRef} className={styles.modalCanvasWrap}>
          <canvas
            ref={canvasRef}
            className={styles.modalCanvas}
            role="img"
            aria-label={`Báº£n xem lá»›n vÃ²ng trÃ²n Ä‘áº¡t ${formattedScore}. ${visualFocus.summaryLabel}`}
            data-testid="circle-expanded-canvas"
          />
        </div>

        <p className={styles.modalSummary} data-testid="circle-expanded-summary">
          {visualFocus.summaryLabel}
        </p>
      </div>
    </div>
  );
}
