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
 * manual zoom levels (2×–32×). Redraws only when state or size changes.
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
            Cận cảnh sai lệch
          </h2>
        </div>
        <p className={styles.magnifierNotice} data-testid="circle-magnifier-perfect">
          Đúng tâm và khép kín tuyệt đối — không có sai lệch cần phóng đại.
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
          Cận cảnh sai lệch
        </h2>
        <span className={styles.magnifierZoomBadge} data-testid="circle-magnifier-zoom-label">
          {zoomLabel}
        </span>
      </div>

      <div
        className={styles.zoomBtnRow}
        role="group"
        aria-label="Chọn mức phóng đại"
      >
        <button
          type="button"
          className={`${styles.zoomBtn} ${zoomMode === 'auto' ? styles.zoomBtnActive : ''}`}
          aria-pressed={zoomMode === 'auto'}
          data-testid="circle-zoom-auto"
          onClick={() => onChangeZoomMode('auto')}
        >
          Tự động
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
              {level}×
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
            aria-label={`Ảnh phóng đại ${zoomLabel} tại ${visualFocus.summaryLabel}`}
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
              Khe hở hai đầu: {formatCircleUnits(visualFocus.gapLength)} đơn vị.
            </p>
          ) : null}

          {viewport?.visibilityStatus === 'reference-offscreen' ||
          viewport?.visibilityStatus === 'actual-offscreen' ? (
            <div className={styles.magnifierTinyNote} data-testid="circle-magnifier-offscreen-note">
              <p style={{ margin: '0 0 6px' }}>
                Điểm chuẩn nằm ngoài vùng phóng đại. Chọn Tự động để xem cả hai điểm.
              </p>
              <button
                type="button"
                className={styles.inspectBtn}
                data-testid="circle-zoom-return-auto"
                onClick={() => onChangeZoomMode('auto')}
              >
                Về Tự động
              </button>
            </div>
          ) : null}

          {viewport?.visibilityStatus === 'max-zoom-too-small' ? (
            <p className={styles.magnifierTinyNote} data-testid="circle-magnifier-tiny-note">
              Đã đạt giới hạn phóng đại an toàn. Sai lệch quá nhỏ để phân biệt ở mức phóng đại này.
            </p>
          ) : viewport?.visibilityStatus === 'too-small' ? (
            <p className={styles.magnifierTinyNote} data-testid="circle-magnifier-tiny-note">
              Sai lệch quá nhỏ để phân biệt ở mức phóng đại này.
            </p>
          ) : null}

          {!showOverlays ? (
            <p className={styles.magnifierHint}>
              Đang ẩn lớp gợi ý — bấm &ldquo;Hiện gợi ý&rdquo; để đối chiếu vòng chuẩn.
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
