'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CIRCLE_MAGNIFIER_ZOOM_LEVELS,
  buildCircleVisualFocus,
  computeMagnifierViewport,
  formatCircleUnits,
  formatMagnifierZoomLabel,
  renderPerfectCircleMagnifier,
  type CircleZoomMode,
  type PerfectCircleEvaluation,
} from '../../../../games/perfect-circle/index.ts';
import styles from './PerfectCircleGame.module.css';

export interface CircleMagnifierPanelProps {
  readonly evaluation: PerfectCircleEvaluation;
  readonly zoomMode: CircleZoomMode;
  readonly onChangeZoomMode: (mode: CircleZoomMode) => void;
  readonly showOverlays: boolean;
}

const DEFAULT_CANVAS_CSS_SIZE = 180;

/**
 * High-DPI vector precision magnifier supporting Auto framing (default) and
 * manual zoom levels (2Ã—â€“32Ã—). Redraws only when state or size changes.
 */
export function CircleMagnifierPanel({
  evaluation,
  zoomMode,
  onChangeZoomMode,
  showOverlays,
}: CircleMagnifierPanelProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cssSize, setCssSize] = useState(DEFAULT_CANVAS_CSS_SIZE);
  const [dpr, setDpr] = useState(1);

  const visualFocus = useMemo(
    () => buildCircleVisualFocus(evaluation),
    [evaluation],
  );

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) {
      return;
    }

    const syncSize = (): void => {
      const target = canvasRef.current ?? wrap;
      const rect = target.getBoundingClientRect();
      const nextCss =
        rect.width > 0
          ? Math.min(rect.width, 220)
          : wrap.clientWidth > 0
            ? Math.min(wrap.clientWidth, 220)
            : DEFAULT_CANVAS_CSS_SIZE;
      const nextDpr =
        typeof window !== 'undefined' && Number.isFinite(window.devicePixelRatio) && window.devicePixelRatio > 0
          ? window.devicePixelRatio
          : 1;
      setCssSize((prev) => (Math.abs(prev - nextCss) >= 0.5 ? nextCss : prev));
      setDpr((prev) => (prev !== nextDpr ? nextDpr : prev));
    };

    syncSize();
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(syncSize);
      observer.observe(wrap);
    }
    window.addEventListener('resize', syncSize);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', syncSize);
    };
  }, []);

  const actualPoint =
    visualFocus.kind === 'worst-deviation' && visualFocus.annotation !== null
      ? visualFocus.annotation.projection.actualPoint
      : visualFocus.kind === 'closure-gap' && evaluation.points.length >= 2
        ? evaluation.points[0]
        : null;

  const referencePoint =
    visualFocus.kind === 'worst-deviation' && visualFocus.annotation !== null
      ? visualFocus.annotation.projection.referencePoint
      : visualFocus.kind === 'closure-gap' && evaluation.points.length >= 2
        ? evaluation.points[evaluation.points.length - 1]
        : null;

  const absFocusDeviation =
    visualFocus.kind === 'worst-deviation' && visualFocus.annotation !== null
      ? visualFocus.annotation.projection.absDeviation
      : visualFocus.kind === 'closure-gap'
        ? visualFocus.gapLength
        : 0;

  const viewport = useMemo(
    () =>
      computeMagnifierViewport({
        focusPoint: visualFocus.focusPoint,
        actualPoint,
        referencePoint,
        cssWidth: cssSize,
        cssHeight: cssSize,
        mode: zoomMode,
        dpr,
        absDeviation: absFocusDeviation,
      }),
    [visualFocus.focusPoint, actualPoint, referencePoint, cssSize, zoomMode, dpr, absFocusDeviation],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !viewport) {
      return;
    }

    if (canvas.width !== viewport.backingWidth) {
      canvas.width = viewport.backingWidth;
    }
    if (canvas.height !== viewport.backingHeight) {
      canvas.height = viewport.backingHeight;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderPerfectCircleMagnifier(ctx, {
      evaluation,
      viewport,
      visualFocus,
      showOverlays,
    });
  }, [evaluation, viewport, visualFocus, showOverlays, dpr]);

  if (visualFocus.isExactPerfect) {
    return (
      <section
        className={styles.magnifierPanel}
        aria-labelledby="circle-magnifier-heading"
        data-testid="circle-magnifier-panel"
      >
        <div className={styles.magnifierHeader}>
          <h2 id="circle-magnifier-heading" className={styles.magnifierTitle}>
            Cáº­n cáº£nh sai lá»‡ch
          </h2>
        </div>
        <p className={styles.magnifierNotice} data-testid="circle-magnifier-perfect">
          ÄÃºng tÃ¢m vÃ  khÃ©p kÃ­n tuyá»‡t Ä‘á»‘i â€” khÃ´ng cÃ³ sai lá»‡ch cáº§n phÃ³ng Ä‘áº¡i.
        </p>
      </section>
    );
  }

  const zoomLabel = viewport
    ? formatMagnifierZoomLabel(zoomMode, viewport.effectiveZoom)
    : formatMagnifierZoomLabel(zoomMode, 8);

  return (
    <section
      className={styles.magnifierPanel}
      aria-labelledby="circle-magnifier-heading"
      data-testid="circle-magnifier-panel"
    >
      <div className={styles.magnifierHeader}>
        <h2 id="circle-magnifier-heading" className={styles.magnifierTitle}>
          Cáº­n cáº£nh sai lá»‡ch
        </h2>
        <span className={styles.magnifierZoomBadge} data-testid="circle-magnifier-zoom-label">
          {zoomLabel}
        </span>
      </div>

      <div
        className={styles.zoomBtnRow}
        role="group"
        aria-label="Chá»n má»©c phÃ³ng Ä‘áº¡i"
      >
        <button
          type="button"
          className={`${styles.zoomBtn} ${zoomMode === 'auto' ? styles.zoomBtnActive : ''}`}
          aria-pressed={zoomMode === 'auto'}
          data-testid="circle-zoom-auto"
          onClick={() => onChangeZoomMode('auto')}
        >
          Tá»± Ä‘á»™ng
        </button>
        {CIRCLE_MAGNIFIER_ZOOM_LEVELS.map((level) => {
          const active = zoomMode === level;
          return (
            <button
              key={level}
              type="button"
              className={`${styles.zoomBtn} ${active ? styles.zoomBtnActive : ''}`}
              aria-pressed={active}
              data-testid={`circle-zoom-${level}x`}
              onClick={() => onChangeZoomMode(level)}
            >
              {level}Ã—
            </button>
          );
        })}
      </div>

      <div className={styles.magnifierBody}>
        <div ref={wrapRef} className={styles.magnifierCanvasWrap}>
          <canvas
            ref={canvasRef}
            className={styles.magnifierCanvas}
            role="img"
            aria-label={`áº¢nh phÃ³ng Ä‘áº¡i ${zoomLabel} táº¡i ${visualFocus.summaryLabel}`}
            data-testid="circle-magnifier-canvas"
          />
        </div>

        <div className={styles.magnifierInfo}>
          <p className={styles.magnifierSummary} data-testid="circle-magnifier-summary">
            {visualFocus.summaryLabel}
          </p>
          {visualFocus.annotation ? (
            <p className={styles.magnifierMeta}>
              <span
                className={
                  visualFocus.annotation.projection.direction === 'outward'
                    ? styles.dirBadgeOutward
                    : styles.dirBadgeInward
                }
              >
                {visualFocus.annotation.shortBadgeLabel}
              </span>{' '}
              <span>{visualFocus.annotation.magnitudeLabel}</span>
            </p>
          ) : null}
          {visualFocus.gapLength > 0 && visualFocus.kind === 'worst-deviation' ? (
            <p className={styles.magnifierMeta}>
              Khe há»Ÿ hai Ä‘áº§u: {formatCircleUnits(visualFocus.gapLength)} Ä‘Æ¡n vá»‹.
            </p>
          ) : null}

          {viewport?.visibilityStatus === 'reference-offscreen' ||
          viewport?.visibilityStatus === 'actual-offscreen' ? (
            <div className={styles.magnifierTinyNote} data-testid="circle-magnifier-offscreen-note">
              <p style={{ margin: '0 0 6px' }}>
                Äiá»ƒm chuáº©n náº±m ngoÃ i vÃ¹ng phÃ³ng Ä‘áº¡i. Chá»n Tá»± Ä‘á»™ng Ä‘á»ƒ xem cáº£ hai Ä‘iá»ƒm.
              </p>
              <button
                type="button"
                className={styles.inspectBtn}
                data-testid="circle-zoom-return-auto"
                onClick={() => onChangeZoomMode('auto')}
              >
                Vá» Tá»± Ä‘á»™ng
              </button>
            </div>
          ) : null}

          {viewport?.visibilityStatus === 'max-zoom-too-small' ? (
            <p className={styles.magnifierTinyNote} data-testid="circle-magnifier-tiny-note">
              ÄÃ£ Ä‘áº¡t giá»›i háº¡n phÃ³ng Ä‘áº¡i an toÃ n. Sai lá»‡ch quÃ¡ nhá» Ä‘á»ƒ phÃ¢n biá»‡t á»Ÿ má»©c phÃ³ng Ä‘áº¡i nÃ y.
            </p>
          ) : viewport?.visibilityStatus === 'too-small' ? (
            <p className={styles.magnifierTinyNote} data-testid="circle-magnifier-tiny-note">
              Sai lá»‡ch quÃ¡ nhá» Ä‘á»ƒ phÃ¢n biá»‡t á»Ÿ má»©c phÃ³ng Ä‘áº¡i nÃ y.
            </p>
          ) : null}

          {!showOverlays ? (
            <p className={styles.magnifierHint}>
              Äang áº©n lá»›p gá»£i Ã½ â€” báº¥m &ldquo;Hiá»‡n gá»£i Ã½&rdquo; Ä‘á»ƒ Ä‘á»‘i chiáº¿u vÃ²ng chuáº©n.
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
