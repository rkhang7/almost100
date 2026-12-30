'use client';

import { useMemo, useState } from 'react';
import {
  evaluatePerfectCircleStroke,
  type CircleZoomMode,
} from '../../../../games/perfect-circle/index.ts';
import { CircleMagnifierPanel } from '../../vi/perfect-circle/CircleMagnifierPanel.tsx';

function buildFixturePoints(amp: number) {
  return Array.from({ length: 241 }, (_, i) => {
    const angle = ((i % 240) * Math.PI) / 120;
    const radius = 260 + amp * Math.cos(2 * angle);
    return {
      x: 500 + radius * Math.cos(angle),
      y: 500 + radius * Math.sin(angle),
    };
  });
}

/**
 * Dev-only test harness for deterministic high-precision magnifier fixtures
 * (excluded from static production `out/` via `.dev.tsx` pageExtensions).
 */
export default function CircleMagnifierHarnessPage() {
  const [amp, setAmp] = useState<number>(0.004);
  const [zoomMode, setZoomMode] = useState<CircleZoomMode>('auto');
  const [showOverlays, setShowOverlays] = useState(true);

  const evaluation = useMemo(() => {
    const outcome = evaluatePerfectCircleStroke(buildFixturePoints(amp));
    if (!outcome.valid) {
      throw new Error(`Unexpected invalid fixture: ${outcome.reason}`);
    }
    return outcome.evaluation;
  }, [amp]);

  return (
    <main style={{ padding: 20, maxWidth: 680, margin: '0 auto', fontFamily: 'sans-serif' }}>
      <p
        style={{
          fontSize: 12,
          fontWeight: 'bold',
          padding: '4px 8px',
          background: '#fff4af',
          border: '2px solid #231a42',
          display: 'inline-block',
        }}
        data-testid="harness-banner"
      >
        DEV-ONLY FIXTURE HARNESS (NOT IN PRODUCTION)
      </p>
      <h1>G01 Magnifier Harness</h1>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
        <button type="button" data-testid="harness-near-perfect" onClick={() => setAmp(0.004)}>
          0,008 Ä‘Æ¡n vá»‹ (99,99%)
        </button>
        <button type="button" data-testid="harness-large" onClick={() => setAmp(32)}>
          64 Ä‘Æ¡n vá»‹ (89,26%)
        </button>
        <button
          type="button"
          data-testid="harness-overlay-toggle"
          onClick={() => setShowOverlays((v) => !v)}
        >
          {showOverlays ? 'áº¨n gá»£i Ã½' : 'Hiá»‡n gá»£i Ã½'}
        </button>
      </div>
      <p data-testid="harness-score">{evaluation.formattedScore}</p>
      <CircleMagnifierPanel
        evaluation={evaluation}
        zoomMode={zoomMode}
        onChangeZoomMode={setZoomMode}
        showOverlays={showOverlays}
      />
    </main>
  );
}
