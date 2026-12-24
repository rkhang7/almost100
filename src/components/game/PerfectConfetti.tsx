'use client';

import { useEffect, useRef } from 'react';

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vr: number;
  alpha: number;
}

const CONFETTI_COLORS: readonly string[] = [
  '#6434dc',
  '#ffc400',
  '#41e49e',
  '#ff6454',
  '#56c7ff',
];

const DURATION_MS = 1400;

export interface PerfectConfettiProps {
  readonly activeKey: string;
}

/**
 * Lightweight browser-native Canvas confetti burst for exact 100,00% results.
 * Non-blocking (`pointer-events: none`), short (~1.4s), cleans up RAF on unmount,
 * and disables itself completely when `prefers-reduced-motion: reduce`.
 */
export function PerfectConfetti({ activeKey }: PerfectConfettiProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') {
      return;
    }

    const prefersReduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (prefersReduced) {
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    const width = Math.min(window.innerWidth, 1280);
    const height = Math.min(window.innerHeight, 900);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const originX = width * 0.5;
    const originY = height * 0.28;
    const particles: ConfettiParticle[] = Array.from({ length: 42 }, (_, i) => {
      const angle = (i / 42) * Math.PI * 2 + (i % 3) * 0.12;
      const speed = 2.6 + (i % 7) * 0.65;
      return {
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.8,
        size: 6 + (i % 4) * 2,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        rotation: (i * 0.4) % (Math.PI * 2),
        vr: (i % 2 === 0 ? 1 : -1) * (0.06 + (i % 5) * 0.02),
        alpha: 1,
      };
    });

    const startTime = performance.now();
    let rafId = 0;

    const frame = (now: number): void => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / DURATION_MS);
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.16;
        p.rotation += p.vr;
        p.alpha = Math.max(0, 1 - progress * progress);

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.5, -p.size * 0.3, p.size, p.size * 0.6);
        ctx.restore();
      }

      if (progress < 1) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [activeKey]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="perfect-confetti"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        pointerEvents: 'none',
        zIndex: 50,
      }}
    />
  );
}
