'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CENTER_MAGNIFIER_ZOOM_LEVELS,
  buildFindCenterVisualModel,
  computeCenterMagnifierViewport,
  formatCenterZoomLabel,
  renderFindCenterAdaptiveMagnifier,
  type CenterZoomMode,
  type FindCenterMetadata,
} from '../../../../games/find-center/index.ts';
import styles from './FindCenterGame.module.css';

export interface CenterZoomDetailProps {
  readonly meta: FindCenterMetadata;
  readonly formattedError: string;
  readonly zoomMode?: CenterZoomMode;
  readonly onChangeZoomMode?: (mode: CenterZoomMode) => void;
  readonly showOverlays?: boolean;
  readonly showProjectionGuides?: boolean;
  readonly onToggleProjectionGuides?: () => void;
}

const DEFAULT_ZOOM_CSS_SIZE = 160;

export function CenterZoomDetail({
  meta,
  formattedError,
  zoomMode: controlledZoomMode,
  onChangeZoomMode,
  showOverlays = true,
  showProjectionGuides: controlledGuides,
  onToggleProjectionGuides,
}: CenterZoomDetailProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cssSize, setCssSize] = useState(DEFAULT_ZOOM_CSS_SIZE);
  const [dpr, setDpr] = useState(1);
  const [localZoomMode, setLocalZoomMode] = useState<CenterZoomMode>('auto');
  const [localGuides, setLocalGuides] = useState(false);

  const zoomMode = controlledZoomMode ?? localZoomMode;
  const setZoomMode = onChangeZoomMode ?? setLocalZoomMode;
  const showProjectionGuides = controlledGuides ?? localGuides;
  const toggleGuides =
    onToggleProjectionGuides ?? (() => setLocalGuides((prev) => !prev));

  const model = useMemo(() => buildFindCenterVisualModel(meta), [meta]);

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
          ? Math.min(rect.width, 200)
          : wrap.clientWidth > 0
            ? Math.min(wrap.clientWidth, 200)
            : DEFAULT_ZOOM_CSS_SIZE;
      const nextDpr =
        typeof window !== 'undefined' &&
        Number.isFinite(window.devicePixelRatio) &&
        window.devicePixelRatio > 0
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

  const viewport = useMemo(
    () =>
      computeCenterMagnifierViewport({
        model,
        cssWidth: cssSize,
        cssHeight: cssSize,
        mode: zoomMode,
        dpr,
      }),
    [model, cssSize, zoomMode, dpr],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !model || !viewport) {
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
    renderFindCenterAdaptiveMagnifier(ctx, {
      model,
      viewport,
      showOverlays,
      showProjectionGuides: showOverlays && showProjectionGuides,
    });
  }, [model, viewport, showOverlays, showProjectionGuides, dpr]);

  const zoomLabel = viewport
    ? formatCenterZoomLabel(zoomMode, viewport.effectiveZoom)
    : formatCenterZoomLabel(zoomMode, 8);

  const isOffscreen =
    viewport !== null &&
    !model?.isExactCenter &&
    viewport.visibilityStatus !== 'visible' &&
    viewport.visibilityStatus !== 'exact-center';

  return (
    <section
      className={styles.zoomCard}
      aria-labelledby="zoom-detail-heading"
      data-testid="center-zoom-detail"
    >
      <div className={styles.zoomHeader}>
        <h2 id="zoom-detail-heading" className={styles.zoomTitle}>
          Cận cảnh vùng tâm
        </h2>
        <span className={styles.zoomBadge} data-testid="center-zoom-label">
          {zoomLabel}
        </span>
      </div>

      <div
        className={styles.zoomBtnRow}
        role="group"
        aria-label="Chọn mức phóng đại vùng tâm"
      >
        <button
          type="button"
          className={`${styles.zoomBtn} ${zoomMode === 'auto' ? styles.zoomBtnActive : ''}`}
          aria-pressed={zoomMode === 'auto'}
          data-testid="center-zoom-auto"
          onClick={() => setZoomMode('auto')}
        >
          Tự động
        </button>
        {CENTER_MAGNIFIER_ZOOM_LEVELS.map((level) => {
          const active = zoomMode === level;
          return (
            <button
              key={level}
              type="button"
              className={`${styles.zoomBtn} ${active ? styles.zoomBtnActive : ''}`}
              aria-pressed={active}
              data-testid={`center-zoom-${level}x`}
              onClick={() => setZoomMode(level)}
            >
              {level}×
            </button>
          );
        })}
        {!model?.isExactCenter ? (
          <button
            type="button"
            className={`${styles.zoomBtn} ${showProjectionGuides ? styles.zoomBtnActive : ''}`}
            aria-pressed={showProjectionGuides}
            data-testid="center-magnifier-guides-toggle"
            onClick={toggleGuides}
          >
            Đường gióng
          </button>
        ) : null}
      </div>

      <div className={styles.zoomBody}>
        <div ref={wrapRef} className={styles.zoomCanvasWrap}>
          <canvas
            ref={canvasRef}
            className={styles.zoomCanvas}
            role="img"
            aria-label={`Hình phóng đại ${zoomLabel} khoảng cách giữa Tâm thật và Bạn chọn: ${formattedError}`}
            data-testid="center-zoom-canvas"
          />
        </div>
        <div className={styles.zoomDetails}>
          {showOverlays ? (
            <>
              <p>
                <strong>Tâm thật:</strong> ({meta.centerX}, {meta.centerY})
              </p>
              <p>
                <strong>Bạn chọn:</strong> ({meta.selectedX}, {meta.selectedY})
              </p>
              <p>
                <strong>Lưới:</strong> 1.000 × 1.000
              </p>
              {model?.isExactCenter ? (
                <p data-testid="center-magnifier-perfect">
                  Trùng khớp tuyệt đối — không có sai lệch cần điều chỉnh.
                </p>
              ) : null}
            </>
          ) : (
            <p>
              Đang ẩn lớp gợi ý — bấm &ldquo;Hiện gợi ý&rdquo; để xem tâm thật và
              mũi tên điều chỉnh.
            </p>
          )}

          {isOffscreen ? (
            <div
              className={styles.magnifierOffscreenNote}
              data-testid="center-magnifier-offscreen-note"
            >
              <p style={{ margin: '0 0 6px' }}>
                Điểm đo nằm ngoài vùng phóng đại hiện tại. Chọn Tự động để xem cả
                hai điểm.
              </p>
              <button
                type="button"
                className={styles.inspectBtn}
                data-testid="center-zoom-return-auto"
                onClick={() => setZoomMode('auto')}
              >
                Về Tự động
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
