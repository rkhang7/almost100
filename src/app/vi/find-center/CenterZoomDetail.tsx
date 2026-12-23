'use client';

import { useEffect, useRef } from 'react';
import {
  renderFindCenterZoomDetail,
  type AxisDeviationLabels,
  type FindCenterMetadata,
} from '../../../games/find-center/index.ts';
import styles from './FindCenterGame.module.css';

export interface CenterZoomDetailProps {
  readonly meta: FindCenterMetadata;
  readonly formattedError: string;
  readonly axisLabels: AxisDeviationLabels;
}

const ZOOM_CANVAS_CSS_SIZE = 128;

export function CenterZoomDetail({
  meta,
  formattedError,
  axisLabels,
}: CenterZoomDetailProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const dpr =
      typeof window !== 'undefined' && Number.isFinite(window.devicePixelRatio)
        ? Math.max(1, window.devicePixelRatio)
        : 1;
    const backing = Math.round(ZOOM_CANVAS_CSS_SIZE * dpr);
    if (canvas.width !== backing) {
      canvas.width = backing;
    }
    if (canvas.height !== backing) {
      canvas.height = backing;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderFindCenterZoomDetail(ctx, {
      size: ZOOM_CANVAS_CSS_SIZE,
      centerX: meta.centerX,
      centerY: meta.centerY,
      selectedX: meta.selectedX,
      selectedY: meta.selectedY,
    });
  }, [meta]);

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
        <span className={styles.zoomBadge}>Phóng đại</span>
      </div>

      <div className={styles.zoomBody}>
        <div className={styles.zoomCanvasWrap}>
          <canvas
            ref={canvasRef}
            className={styles.zoomCanvas}
            role="img"
            aria-label={`Hình phóng đại khoảng cách giữa Tâm thật và Bạn chọn: ${formattedError}`}
            data-testid="center-zoom-canvas"
          />
        </div>
        <div className={styles.zoomDetails}>
          <p>
            <strong>Độ lệch:</strong> {formattedError}
          </p>
          <p>
            <strong>Ngang:</strong> {axisLabels.horizontalText}
          </p>
          <p>
            <strong>Dọc:</strong> {axisLabels.verticalText}
          </p>
        </div>
      </div>
    </section>
  );
}
