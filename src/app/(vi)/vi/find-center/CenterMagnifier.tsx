'use client';

import { useEffect, useRef, type RefObject } from 'react';
import {
  FIND_CENTER_LOGICAL_SIZE,
  computeMagnifierPlacement,
  renderFindCenterMagnifier,
  type TouchMagnifierState,
} from '../../../../games/find-center/index.ts';
import styles from './FindCenterGame.module.css';

export interface CenterMagnifierProps {
  readonly magnifier: TouchMagnifierState | null;
  readonly stageRef: RefObject<HTMLDivElement | null>;
}

export function CenterMagnifier({
  magnifier,
  stageRef,
}: CenterMagnifierProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const stageEl = stageRef.current;
  const stageRect = stageEl?.getBoundingClientRect();
  const viewportWidth =
    typeof window !== 'undefined' ? window.innerWidth : 390;
  const viewportHeight =
    typeof window !== 'undefined' ? window.innerHeight : 844;

  const placement =
    magnifier !== null && stageRect && stageRect.width > 0 && stageRect.height > 0
      ? computeMagnifierPlacement({
          pointerCssX: magnifier.cssX,
          pointerCssY: magnifier.cssY,
          pointerLogicalX: magnifier.logicalX,
          pointerLogicalY: magnifier.logicalY,
          stageLeft: stageRect.left,
          stageTop: stageRect.top,
          stageWidth: stageRect.width,
          stageHeight: stageRect.height,
          viewportWidth,
          viewportHeight,
        })
      : null;

  useEffect(() => {
    if (!magnifier || !placement || !stageRect) {
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const dpr =
      typeof window !== 'undefined' && Number.isFinite(window.devicePixelRatio)
        ? Math.max(1, window.devicePixelRatio)
        : 1;
    const backingSize = Math.max(1, Math.round(placement.size * dpr));
    if (canvas.width !== backingSize) {
      canvas.width = backingSize;
    }
    if (canvas.height !== backingSize) {
      canvas.height = backingSize;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const logicalToCssScale =
      Math.min(stageRect.width, stageRect.height) / FIND_CENTER_LOGICAL_SIZE;

    renderFindCenterMagnifier(ctx, {
      width: placement.size,
      height: placement.size,
      focusLogicalX: placement.focusLogicalX,
      focusLogicalY: placement.focusLogicalY,
      zoomFactor: placement.zoomFactor,
      challenge: magnifier.challenge,
      logicalToCssScale,
    });
  }, [magnifier, placement, stageRect]);

  if (!magnifier || !placement) {
    return null;
  }

  return (
    <div
      className={styles.magnifier}
      data-testid="touch-magnifier"
      aria-hidden="true"
      style={{
        left: `${placement.leftCss}px`,
        top: `${placement.topCss}px`,
        width: `${placement.size}px`,
        height: `${placement.size}px`,
      }}
    >
      <canvas ref={canvasRef} className={styles.magnifierCanvas} />
    </div>
  );
}
