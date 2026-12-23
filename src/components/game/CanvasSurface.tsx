'use client';

import { useEffect, useRef } from 'react';
import type {
  GameDefinition,
  GameEngine,
  GameEngineSnapshot,
} from '../../core/engine/index.ts';
import {
  applyLogicalTransformToContext,
  attachCanvasInputAdapter,
  computeCanvasBackingMetrics,
  type CanvasBackingMetrics,
} from '../../core/input/index.ts';
import styles from './GameShell.module.css';

export interface CanvasSurfaceProps {
  readonly engine: GameEngine | null;
  readonly snapshot: GameEngineSnapshot;
  readonly definition: GameDefinition;
  readonly ariaLabel?: string;
  readonly surfaceBackground?: string;
  readonly tabIndex?: number;
  readonly useCoalescedEvents?: boolean;
  readonly onCanvasFocus?: () => void;
  readonly shouldHandleKeyDown?: (event: KeyboardEvent) => boolean;
  readonly repeatAllowedKeys?: readonly string[];
  readonly preventDefaultKeys?: readonly string[];
}

export function CanvasSurface({
  engine,
  snapshot,
  definition,
  ariaLabel,
  surfaceBackground,
  tabIndex,
  useCoalescedEvents,
  onCanvasFocus,
  shouldHandleKeyDown,
  repeatAllowedKeys,
  preventDefaultKeys,
}: CanvasSurfaceProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const metricsRef = useRef<CanvasBackingMetrics | null>(null);
  const inputSessionRef = useRef<ReturnType<typeof attachCanvasInputAdapter> | null>(
    null,
  );
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;
  const shouldHandleKeyDownRef = useRef(shouldHandleKeyDown);
  shouldHandleKeyDownRef.current = shouldHandleKeyDown;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !engine) {
      return;
    }

    let rafId: number | null = null;
    let disposed = false;

    const drawNow = (): void => {
      rafId = null;
      if (disposed) {
        return;
      }
      const metrics = metricsRef.current;
      if (!metrics || metrics.isZeroSize) {
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return;
      }

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      applyLogicalTransformToContext(ctx, metrics);

      engine.render({
        context: ctx,
        logicalWidth: metrics.logicalWidth,
        logicalHeight: metrics.logicalHeight,
        cssWidth: metrics.cssWidth,
        cssHeight: metrics.cssHeight,
        backingWidth: metrics.backingWidth,
        backingHeight: metrics.backingHeight,
        dpr: metrics.dpr,
      });
    };

    const scheduleRender = (): void => {
      if (disposed || rafId !== null) {
        return;
      }
      if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
        rafId = window.requestAnimationFrame(drawNow);
      } else {
        drawNow();
      }
    };

    const syncMetrics = (): void => {
      if (disposed) {
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const dpr =
        typeof window !== 'undefined' && Number.isFinite(window.devicePixelRatio)
          ? window.devicePixelRatio
          : 1;
      const metrics = computeCanvasBackingMetrics(
        rect.width,
        rect.height,
        dpr,
        definition.logicalSize,
        definition.aspectMode ?? 'contain',
      );
      metricsRef.current = metrics;

      if (!metrics.isZeroSize) {
        if (canvas.width !== metrics.backingWidth) {
          canvas.width = metrics.backingWidth;
        }
        if (canvas.height !== metrics.backingHeight) {
          canvas.height = metrics.backingHeight;
        }
      }

      scheduleRender();
    };

    const inputSession = attachCanvasInputAdapter(
      canvas,
      {
        onPointerDown(event) {
          engine.dispatchPointerDown(event);
        },
        onPointerMove(event) {
          engine.dispatchPointerMove(event);
        },
        onPointerUp(event) {
          engine.dispatchPointerUp(event);
        },
        onPointerCancel() {
          engine.dispatchPointerCancel({
            logicalX: 0,
            logicalY: 0,
            cssX: 0,
            cssY: 0,
            inputType: 'unknown',
            pointerId: -1,
            isInsideBounds: false,
          });
        },
        onKeyDown(event) {
          engine.dispatchKeyDown(event);
        },
      },
      {
        logicalSize: definition.logicalSize,
        aspectMode: definition.aspectMode ?? 'contain',
        useCoalescedEvents,
        ignoreRepeatKeys: true,
        repeatAllowedKeys,
        preventDefaultKeys: preventDefaultKeys ?? [
          ' ',
          'ArrowUp',
          'ArrowDown',
          'ArrowLeft',
          'ArrowRight',
        ],
        shouldHandleKeyDown: (event) =>
          shouldHandleKeyDownRef.current
            ? shouldHandleKeyDownRef.current(event)
            : true,
      },
    );
    inputSessionRef.current = inputSession;

    const unsubscribeRender = engine.subscribeRender(scheduleRender);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        syncMetrics();
      });
      resizeObserver.observe(canvas);
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('resize', syncMetrics);
    }

    syncMetrics();

    return () => {
      disposed = true;
      if (rafId !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(rafId);
      }
      unsubscribeRender();
      inputSession.detach();
      if (inputSessionRef.current === inputSession) {
        inputSessionRef.current = null;
      }
      resizeObserver?.disconnect();
      if (typeof window !== 'undefined') {
        window.removeEventListener('resize', syncMetrics);
      }
    };
  }, [engine, definition, useCoalescedEvents]);

  useEffect(() => {
    const state = snapshot.session.state;
    if (state === 'COMPLETED' || state === 'CANCELLED' || state === 'READY') {
      inputSessionRef.current?.releaseActivePointer();
    }
    engine?.requestRender();
  }, [engine, snapshot]);

  return (
    <div
      className={styles.art}
      style={{ background: surfaceBackground ?? definition.accentColor }}
      data-testid="game-stage-surface"
    >
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        role="img"
        tabIndex={tabIndex}
        aria-label={ariaLabel ?? `Vùng chơi ${definition.title}`}
        data-testid="game-canvas"
        onFocus={onCanvasFocus}
      />
    </div>
  );
}
