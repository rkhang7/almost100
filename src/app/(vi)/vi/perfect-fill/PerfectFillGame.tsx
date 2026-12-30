'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  CanvasSurface,
  GameShell,
  RecentAttemptsList,
} from '../../../../components/game/index.ts';
import {
  isEditableEventTarget,
  normalizePointerInputType,
} from '../../../../core/input/index.ts';
import {
  areResultsCanonicallyEqual,
  comparePreviousAttempt,
} from '../../../../core/results/index.ts';
import {
  PERFECT_FILL_DEFINITION,
  buildPerfectFillShareText,
  createPerfectFillController,
  formatPercentagePointDiff,
  formatVolumePercent,
  getShareablePerfectFillUrl,
  type PerfectFillController,
} from '../../../../games/perfect-fill/index.ts';
import { useGameEngine } from '../../../../hooks/useGameEngine.ts';
import { formatGenericAttemptComparison } from '../../../../lib/attemptComparison.ts';
import styles from './PerfectFillGame.module.css';

export function PerfectFillGame() {
  const controllerRef = useRef<PerfectFillController | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const keyHeldRef = useRef(false);
  const suppressClickRef = useRef(false);
  const [, setUiRevision] = useState(0);

  const controllerFactory = useCallback(() => {
    const ctrl = createPerfectFillController();
    controllerRef.current = ctrl;
    return ctrl;
  }, []);

  const { engine, snapshot, controller, retry, cancel } = useGameEngine({
    definition: PERFECT_FILL_DEFINITION,
    controllerFactory,
  });

  const activeController =
    (controller as PerfectFillController | null) ?? controllerRef.current;

  useEffect(() => {
    if (!activeController) return;
    return activeController.subscribeUI(() => {
      setUiRevision((rev) => rev + 1);
    });
  }, [activeController]);

  // Keyboard hold and release (Space / Enter)
  useEffect(() => {
    if (!engine || typeof window === 'undefined') return;

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== ' ' && event.key !== 'Enter') return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (isEditableEventTarget(event.target)) return;
      const targetEl = event.target instanceof Element ? event.target : null;
      const interactiveEl = targetEl?.closest(
        'button, a, [role="button"], [role="link"]',
      );
      const isHoldBtn =
        interactiveEl instanceof HTMLElement &&
        interactiveEl.dataset.testid === 'perfect-fill-hold-btn';
      if (interactiveEl && !isHoldBtn) return;

      const state = engine.getSnapshot().session.state;
      if (state !== 'READY' && state !== 'PLAYING') return;
      event.preventDefault();
      if (event.repeat || keyHeldRef.current) return;
      keyHeldRef.current = true;
      suppressClickRef.current = true;
      activeController?.startFilling(engine.getRoundContext(), 'keyboard');
    };

    const handleKeyUp = (event: KeyboardEvent): void => {
      if (event.key !== ' ' && event.key !== 'Enter') return;
      if (!keyHeldRef.current) return;
      keyHeldRef.current = false;
      activeController?.stopFilling(engine.getRoundContext());
    };

    const handleBlur = (): void => {
      if (keyHeldRef.current && engine.getSnapshot().session.state === 'PLAYING') {
        keyHeldRef.current = false;
        engine.cancel('TAB_HIDDEN');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [engine, activeController]);

  const handleHoldPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>): void => {
      if (!event.isPrimary) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (activePointerIdRef.current !== null) return;
      if (!engine || !activeController) return;
      if (engine.getSnapshot().session.state !== 'READY') return;

      activePointerIdRef.current = event.pointerId;
      suppressClickRef.current = true;
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported in synthetic tests
      }
      activeController.startFilling(
        engine.getRoundContext(),
        normalizePointerInputType(event.pointerType),
      );
    },
    [engine, activeController],
  );

  const handleHoldPointerUp = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>): void => {
      if (activePointerIdRef.current !== event.pointerId) return;
      activePointerIdRef.current = null;
      try {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
      } catch {
        // Ignore release errors
      }
      if (!engine || !activeController) return;
      activeController.stopFilling(engine.getRoundContext());
    },
    [engine, activeController],
  );

  const handleHoldPointerCancel = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>): void => {
      if (activePointerIdRef.current !== event.pointerId) return;
      activePointerIdRef.current = null;
      if (!engine) return;
      if (engine.getSnapshot().session.state === 'PLAYING') {
        engine.cancel('POINTER_CANCELLED');
      }
    },
    [engine],
  );

  const handleHoldClick = useCallback((event: ReactMouseEvent<HTMLButtonElement>) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      event.preventDefault();
    }
  }, []);

  const { session, previousAttempt, previousBest, lastSaveOutcome } = snapshot;
  const state = session.state;
  const uiState = activeController?.getUIState(snapshot) ?? {
    challenge: null,
    vessel: null,
    isFilling: false,
    lastEvaluation: null,
    cancelMessage: null,
  };

  const shareTextBuilder = useCallback(
    (result: NonNullable<typeof session.result>) => {
      const origin =
        typeof window !== 'undefined' ? window.location.origin : null;
      return buildPerfectFillShareText(
        result,
        getShareablePerfectFillUrl(origin),
      );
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
    const improvedUnits = previousBest.rawError - session.result.rawError;
    if (!Number.isFinite(improvedUnits) || improvedUnits <= 0) return null;
    return `ChÃ­nh xÃ¡c hÆ¡n ká»· lá»¥c cÅ© ${formatPercentagePointDiff(improvedUnits)} Ä‘iá»ƒm pháº§n trÄƒm.`;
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
      { formatRawDelta: (abs) => `${formatPercentagePointDiff(abs)} Ä‘iá»ƒm %` },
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
      definition={PERFECT_FILL_DEFINITION}
      engine={engine}
      snapshot={snapshot}
      controller={controller}
      activeStatusLabel={
        state === 'PLAYING'
          ? 'Äang Ä‘á»•...'
          : uiState.challenge
            ? formatVolumePercent(uiState.challenge.targetUnits)
            : undefined
      }
      activeFeedbackMessage={
        state === 'CANCELLED' ? uiState.cancelMessage : null
      }
      onRetry={() => {
        activePointerIdRef.current = null;
        keyHeldRef.current = false;
        void retry();
      }}
      onCancel={(reason) => {
        activePointerIdRef.current = null;
        keyHeldRef.current = false;
        cancel(reason);
      }}
      resultCopyTextBuilder={shareTextBuilder}
      resultCardDataBuilder={(result, formattedScore, feedbackText) => ({
        gameId: PERFECT_FILL_DEFINITION.id,
        gameTitle: PERFECT_FILL_DEFINITION.title,
        formattedScore,
        feedbackText,
        measuredSummary: evaluation
          ? `${formatVolumePercent(evaluation.filledUnits)} / ${formatVolumePercent(evaluation.targetUnits)}`
          : result.summaryText,
        accentColor: PERFECT_FILL_DEFINITION.accentColor,
      })}
      showRawErrorDescription={false}
      resultRecordDetail={recordImprovementDetail}
      resultPreviousAttemptComparison={previousAttemptComparison}
      isPerfectCelebration={state === 'COMPLETED' && session.result?.isPerfect === true}
      resultRecentContent={
        state === 'COMPLETED' && recentAttempts.length > 0 ? (
          <RecentAttemptsList
            attempts={recentAttempts}
            formatDetail={(attempt) =>
              attempt.isPerfect
                ? 'ÄÃºng má»¥c tiÃªu'
                : `Lá»‡ch ${formatPercentagePointDiff(attempt.rawError)} Ä‘iá»ƒm %`
            }
          />
        ) : null
      }
      resultSummaryContent={
        state === 'COMPLETED' && evaluation ? (
          <div className={styles.resultSummary} data-testid="perfect-fill-summary">
            <p className={styles.metricLine}>
              YÃªu cáº§u: {formatVolumePercent(evaluation.targetUnits)} Â· Thá»±c táº¿:{' '}
              {formatVolumePercent(evaluation.filledUnits)}
            </p>
            <p className={styles.metricLine}>
              {evaluation.isPerfect
                ? 'ÄÃºng thá»ƒ tÃ­ch tuyá»‡t Ä‘á»‘i!'
                : `Lá»‡ch ${formatPercentagePointDiff(evaluation.rawErrorUnits)} Ä‘iá»ƒm pháº§n trÄƒm (${
                    evaluation.signedErrorUnits < 0 ? 'Ä‘á»• thiáº¿u' : 'Ä‘á»• dÆ°'
                  })`}
            </p>
          </div>
        ) : null
      }
      stageSlot={
        <div className={styles.boardStage}>
          <CanvasSurface
            engine={engine}
            snapshot={snapshot}
            definition={PERFECT_FILL_DEFINITION}
            surfaceBackground="#ecfeff"
            tabIndex={0}
            ariaLabel="BÃ¬nh chá»©a nÆ°á»›c trÃ² chÆ¡i Äá»• Ä‘áº§y chÃ­nh xÃ¡c."
          />
          {(state === 'READY' || state === 'PLAYING') && (
            <button
              type="button"
              className={`${styles.holdBtn} ${uiState.isFilling ? styles.holdBtnFilling : ''}`}
              onPointerDown={handleHoldPointerDown}
              onPointerUp={handleHoldPointerUp}
              onPointerCancel={handleHoldPointerCancel}
              onClick={handleHoldClick}
              data-testid="perfect-fill-hold-btn"
            >
              {uiState.isFilling ? 'Äang Ä‘á»•... Tháº£ Ä‘á»ƒ dá»«ng' : 'Nháº¥n giá»¯ Ä‘á»ƒ Ä‘á»•'}
            </button>
          )}
        </div>
      }
    />
  );
}
