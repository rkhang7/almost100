'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import {
  CanvasSurface,
  GameShell,
  RecentAttemptsList,
} from '../../../../components/game/index.ts';
import {
  areResultsCanonicallyEqual,
  comparePreviousAttempt,
} from '../../../../core/results/index.ts';
import {
  SAME_SIZE_DEFINITION,
  SAME_SIZE_MAX_RADIUS,
  SAME_SIZE_MIN_RADIUS,
  buildSameSizeShareText,
  createSameSizeController,
  getSameSizeComparisonDescription,
  getShareableSameSizeUrl,
  type SameSizeController,
} from '../../../../games/same-size/index.ts';
import { useGameEngine } from '../../../../hooks/useGameEngine.ts';
import { formatGenericAttemptComparison } from '../../../../lib/attemptComparison.ts';
import styles from './SameSizeGame.module.css';

export function SameSizeGame() {
  const controllerRef = useRef<SameSizeController | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const initialSizeRef = useRef<{ width: number; height: number } | null>(null);
  const [, setUiRevision] = useState(0);

  const controllerFactory = useCallback(() => {
    const ctrl = createSameSizeController();
    controllerRef.current = ctrl;
    return ctrl;
  }, []);

  const { engine, snapshot, controller, retry, cancel } = useGameEngine({
    definition: SAME_SIZE_DEFINITION,
    controllerFactory,
  });

  const activeController =
    (controller as SameSizeController | null) ?? controllerRef.current;

  useEffect(() => {
    if (!activeController) return;
    return activeController.subscribeUI(() => {
      setUiRevision((rev) => rev + 1);
    });
  }, [activeController]);

  // Cancel active round when the logical drawing viewport size changes
  // (device rotation / window resize), while safely ignoring the initial
  // ResizeObserver delivery.
  useEffect(() => {
    if (!engine || !activeController || typeof ResizeObserver === 'undefined') {
      return;
    }
    const target = canvasWrapRef.current;
    if (!target) return;

    initialSizeRef.current = null;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.round(entry.contentRect.width);
      const h = Math.round(entry.contentRect.height);
      if (w <= 0 || h <= 0) return;

      if (initialSizeRef.current === null) {
        initialSizeRef.current = { width: w, height: h };
        return;
      }

      const prev = initialSizeRef.current;
      const changed = Math.abs(w - prev.width) >= 2 || Math.abs(h - prev.height) >= 2;
      if (changed) {
        initialSizeRef.current = { width: w, height: h };
        const state = engine.getSnapshot().session.state;
        if (state === 'PLAYING') {
          activeController.cancelForResize(engine.getRoundContext());
        }
      }
    });
    observer.observe(target);
    return () => {
      observer.disconnect();
    };
  }, [engine, activeController]);

  const { session, previousAttempt, previousBest, lastSaveOutcome } = snapshot;
  const state = session.state;
  const uiState = activeController?.getUIState(snapshot) ?? {
    phase: 'READY' as const,
    seed: null,
    selectedRadius: 200,
    lastEvaluation: null,
    showOverlay: true,
    cancelMessage: null,
  };

  const handleActiveAction = useCallback(() => {
    if (!engine || !activeController) return;
    if (engine.getSnapshot().session.state === 'READY') {
      // Snapshot current viewport size when starting a round
      const el = canvasWrapRef.current;
      if (el) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          initialSizeRef.current = {
            width: Math.round(rect.width),
            height: Math.round(rect.height),
          };
        }
      }
      activeController.startRound(engine.getRoundContext());
    } else if (uiState.phase === 'ADJUSTING') {
      activeController.confirm(engine.getRoundContext());
    }
  }, [engine, activeController, uiState.phase]);

  const handleSliderChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      if (!engine || !activeController) return;
      const radius = Number(event.target.value);
      activeController.setSelectedRadius(engine.getRoundContext(), radius);
    },
    [engine, activeController],
  );

  const handleSliderKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLInputElement>) => {
      if (!engine || !activeController) return;
      if (event.key === 'Enter') {
        event.preventDefault();
        activeController.confirm(engine.getRoundContext(), 'keyboard');
        return;
      }
      if (
        event.key === 'ArrowLeft' ||
        event.key === 'ArrowDown' ||
        event.key === 'ArrowRight' ||
        event.key === 'ArrowUp'
      ) {
        event.preventDefault();
        const sign = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 1 : -1;
        const step = event.shiftKey ? 10 : 1;
        activeController.stepRadius(
          engine.getRoundContext(),
          sign * step,
          'keyboard',
        );
      }
    },
    [engine, activeController],
  );

  const handleToggleOverlay = useCallback(() => {
    if (!engine || !activeController) return;
    activeController.toggleOverlay(engine.getRoundContext());
  }, [engine, activeController]);

  const shareTextBuilder = useCallback(
    (result: NonNullable<typeof session.result>) => {
      const origin =
        typeof window !== 'undefined' ? window.location.origin : null;
      return buildSameSizeShareText(result, getShareableSameSizeUrl(origin));
    },
    [],
  );

  const recordImprovementDetail = useMemo(() => {
    if (
      state !== 'COMPLETED' ||
      session.result === null ||
      lastSaveOutcome?.decision.reason !== 'improved' ||
      previousBest === null
    ) {
      return null;
    }
    const improvedPp = (previousBest.normalizedError - session.result.normalizedError) * 100;
    if (!Number.isFinite(improvedPp) || improvedPp <= 0) return null;
    return improvedPp < 0.01
      ? 'ChÃ­nh xÃ¡c hÆ¡n ká»· lá»¥c cÅ© dÆ°á»›i 0,01 Ä‘iá»ƒm %.'
      : `ChÃ­nh xÃ¡c hÆ¡n ká»· lá»¥c cÅ© ${improvedPp.toFixed(2).replace('.', ',')} Ä‘iá»ƒm %.`;
  }, [state, session.result, lastSaveOutcome, previousBest]);

  const previousAttemptComparison = useMemo(() => {
    if (state !== 'COMPLETED' || !session.result || !previousAttempt) return null;
    if (
      recordImprovementDetail !== null &&
      previousBest !== null &&
      areResultsCanonicallyEqual(previousAttempt, previousBest)
    ) {
      return null;
    }
    return formatGenericAttemptComparison(
      comparePreviousAttempt(session.result, previousAttempt),
    );
  }, [state, session.result, previousAttempt, previousBest, recordImprovementDetail]);

  const recentAttempts = useMemo(() => {
    if (!engine) return [];
    return engine.getHistory().slice(0, 3);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, snapshot]);

  const evaluation = uiState.lastEvaluation;

  return (
    <GameShell
      definition={SAME_SIZE_DEFINITION}
      engine={engine}
      snapshot={snapshot}
      controller={controller}
      activeStatusLabel={
        state === 'PLAYING'
          ? uiState.phase === 'MEMORIZING'
            ? 'Ghi nhá»›...'
            : 'Chá»‰nh láº¡i'
          : undefined
      }
      activeFeedbackMessage={
        state === 'CANCELLED' ? uiState.cancelMessage : null
      }
      onActiveAction={handleActiveAction}
      onRetry={() => {
        void retry();
      }}
      onCancel={(reason) => {
        cancel(reason);
      }}
      resultCopyTextBuilder={shareTextBuilder}
      resultCardDataBuilder={(result, formattedScore, feedbackText) => ({
        gameId: SAME_SIZE_DEFINITION.id,
        gameTitle: SAME_SIZE_DEFINITION.title,
        formattedScore,
        feedbackText,
        measuredSummary: evaluation
          ? evaluation.isPerfect
            ? `BÃ¡n kÃ­nh ${evaluation.targetRadius} â€” TrÃ¹ng khá»›p!`
            : `Chá»n ${evaluation.selectedRadius} / Máº«u ${evaluation.targetRadius}`
          : result.summaryText,
        accentColor: SAME_SIZE_DEFINITION.accentColor,
      })}
      showRawErrorDescription={false}
      resultRecordDetail={recordImprovementDetail}
      resultPreviousAttemptComparison={previousAttemptComparison}
      isPerfectCelebration={
        state === 'COMPLETED' && session.result?.isPerfect === true
      }
      resultRecentContent={
        state === 'COMPLETED' && recentAttempts.length > 0 ? (
          <RecentAttemptsList
            attempts={recentAttempts}
            formatDetail={(attempt) =>
              attempt.isPerfect
                ? 'TrÃ¹ng khá»›p tuyá»‡t Ä‘á»‘i'
                : `Lá»‡ch ${Math.round(attempt.rawError)} Ä‘Æ¡n vá»‹`
            }
          />
        ) : null
      }
      resultSummaryContent={
        state === 'COMPLETED' && evaluation ? (
          <div className={styles.resultSummary} data-testid="same-size-summary">
            <p className={styles.metricLine}>
              {getSameSizeComparisonDescription(
                evaluation.targetRadius,
                evaluation.selectedRadius,
              )}
            </p>
            <div className={styles.legendRow}>
              <span className={styles.legendChip}>
                <span className={styles.swatchSolid} aria-hidden="true" />
                HÃ¬nh báº¡n chá»n
              </span>
              <span className={styles.legendChip}>
                <span className={styles.swatchDashed} aria-hidden="true" />
                HÃ¬nh máº«u gá»‘c
              </span>
            </div>
            <button
              type="button"
              className={styles.toggleBtn}
              onClick={handleToggleOverlay}
              data-testid="same-size-overlay-toggle"
            >
              {uiState.showOverlay ? 'áº¨n vÃ²ng tham chiáº¿u' : 'Hiá»‡n vÃ²ng tham chiáº¿u'}
            </button>
          </div>
        ) : null
      }
      stageSlot={
        <div className={styles.boardStage}>
          <div
            ref={canvasWrapRef}
            className={styles.canvasWrap}
            data-same-size-phase={uiState.phase}
          >
            <CanvasSurface
              engine={engine}
              snapshot={snapshot}
              definition={SAME_SIZE_DEFINITION}
              surfaceBackground="#fffdf6"
              tabIndex={0}
              ariaLabel="Báº£ng trÃ² chÆ¡i Ghi nhá»› kÃ­ch thÆ°á»›c. Quan sÃ¡t hÃ¬nh trÃ²n máº«u trong 2 giÃ¢y rá»“i chá»‰nh kÃ­ch thÆ°á»›c hÃ¬nh trÃ²n má»›i."
            />
          </div>

          {state === 'PLAYING' && uiState.phase === 'ADJUSTING' ? (
            <div className={styles.controlsCard}>
              <label
                htmlFor="same-size-radius-slider"
                className={styles.sliderLabel}
              >
                <span>KÃ­ch thÆ°á»›c hÃ¬nh trÃ²n cá»§a báº¡n</span>
              </label>
              <input
                id="same-size-radius-slider"
                type="range"
                min={SAME_SIZE_MIN_RADIUS}
                max={SAME_SIZE_MAX_RADIUS}
                step={1}
                value={uiState.selectedRadius}
                onChange={handleSliderChange}
                onKeyDown={handleSliderKeyDown}
                className={styles.sliderInput}
                data-testid="same-size-slider"
                aria-label="Äiá»u chá»‰nh kÃ­ch thÆ°á»›c hÃ¬nh trÃ²n"
              />
              <p className={styles.keyboardHint}>
                BÃ n phÃ­m: phÃ­m mÅ©i tÃªn chá»‰nh Â±1 Ä‘Æ¡n vá»‹, Shift + mÅ©i tÃªn chá»‰nh Â±10 Ä‘Æ¡n vá»‹, Enter xÃ¡c nháº­n.
              </p>
            </div>
          ) : null}
        </div>
      }
    />
  );
}
