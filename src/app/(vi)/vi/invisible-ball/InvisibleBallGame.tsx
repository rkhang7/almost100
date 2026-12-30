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
  INVISIBLE_BALL_DEFINITION,
  buildInvisibleBallShareText,
  createInvisibleBallController,
  formatHiddenTimingMs,
  getShareableInvisibleBallUrl,
  type InvisibleBallController,
} from '../../../../games/invisible-ball/index.ts';
import { useGameEngine } from '../../../../hooks/useGameEngine.ts';
import { useLocale } from '../../../../i18n/LocaleContext.tsx';
import { formatGenericAttemptComparison } from '../../../../lib/attemptComparison.ts';
import styles from './InvisibleBallGame.module.css';

export function InvisibleBallGame() {
  const locale = useLocale();
  const isEn = locale === 'en';
  const controllerRef = useRef<InvisibleBallController | null>(null);
  const ignorePointerClickRef = useRef(false);
  const suppressTrailingDocumentClickRef = useRef(false);
  const [, setUiRevision] = useState(0);

  const controllerFactory = useCallback(() => {
    const ctrl = createInvisibleBallController();
    controllerRef.current = ctrl;
    return ctrl;
  }, []);

  const { engine, snapshot, controller, retry, cancel } = useGameEngine({
    definition: INVISIBLE_BALL_DEFINITION,
    controllerFactory,
  });

  const activeController =
    (controller as InvisibleBallController | null) ?? controllerRef.current;

  useEffect(() => {
    if (!activeController) return;
    return activeController.subscribeUI(() => {
      setUiRevision((rev) => rev + 1);
    });
  }, [activeController]);

  // Global keyboard handler (Space / Enter)
  useEffect(() => {
    if (!engine || typeof window === 'undefined') return;
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== ' ' && event.key !== 'Enter') return;
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (isEditableEventTarget(event.target)) return;
      const targetEl = event.target instanceof Element ? event.target : null;
      const interactiveEl = targetEl?.closest(
        'button, a, [role="button"], [role="link"]',
      );
      const isActionButton =
        interactiveEl instanceof HTMLElement &&
        interactiveEl.dataset.testid === 'active-action-btn';
      if (interactiveEl && !isActionButton) return;
      const currentState = engine.getSnapshot().session.state;
      if (currentState !== 'READY' && currentState !== 'PLAYING') return;
      event.preventDefault();
      activeController?.handleInputTrigger(engine.getRoundContext(), 'keyboard');
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [engine, activeController]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleCapturePointerDown = (): void => {
      suppressTrailingDocumentClickRef.current = false;
    };
    const handleCaptureMouseDown = (event: MouseEvent): void => {
      if (!suppressTrailingDocumentClickRef.current) return;
      event.preventDefault();
    };
    const handleCaptureClick = (event: MouseEvent): void => {
      if (!suppressTrailingDocumentClickRef.current) return;
      suppressTrailingDocumentClickRef.current = false;
      ignorePointerClickRef.current = false;
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener('pointerdown', handleCapturePointerDown, true);
    window.addEventListener('mousedown', handleCaptureMouseDown, true);
    window.addEventListener('click', handleCaptureClick, true);
    return () => {
      window.removeEventListener('pointerdown', handleCapturePointerDown, true);
      window.removeEventListener('mousedown', handleCaptureMouseDown, true);
      window.removeEventListener('click', handleCaptureClick, true);
    };
  }, []);

  const handleActionPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>): void => {
      if (!event.isPrimary) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (!engine || !activeController) return;
      const prevState = engine.getSnapshot().session.state;
      ignorePointerClickRef.current = true;
      const inputType = normalizePointerInputType(event.pointerType);
      activeController.handleInputTrigger(engine.getRoundContext(), inputType);
      const nextState = engine.getSnapshot().session.state;
      if (
        prevState === 'PLAYING' &&
        (nextState === 'COMPLETED' || nextState === 'CANCELLED')
      ) {
        suppressTrailingDocumentClickRef.current = true;
      }
    },
    [engine, activeController],
  );

  const handleActionClick = useCallback(
    (_event: ReactMouseEvent<HTMLButtonElement>): void => {
      if (ignorePointerClickRef.current) {
        ignorePointerClickRef.current = false;
        return;
      }
      if (!engine || !activeController) return;
      const currentInput = engine.getSnapshot().session.inputType;
      activeController.handleInputTrigger(
        engine.getRoundContext(),
        currentInput === 'unknown' ? 'mouse' : currentInput,
      );
    },
    [engine, activeController],
  );

  const handleReplay = useCallback(() => {
    if (!engine || !activeController) return;
    activeController.startReplay(engine.getRoundContext());
  }, [engine, activeController]);

  const handleToggleReveal = useCallback(() => {
    if (!engine || !activeController) return;
    activeController.toggleReveal(engine.getRoundContext());
  }, [engine, activeController]);

  const { session, previousAttempt, previousBest, lastSaveOutcome } = snapshot;
  const state = session.state;
  const uiState = activeController?.getUIState(snapshot) ?? {
    phase: 'READY' as const,
    challenge: null,
    lastEvaluation: null,
    revealHidden: false,
    isReplaying: false,
    earlyCancelMessage: null,
  };

  const shareTextBuilder = useCallback(
    (result: NonNullable<typeof session.result>) => {
      const origin =
        typeof window !== 'undefined' ? window.location.origin : null;
      return buildInvisibleBallShareText(
        result,
        getShareableInvisibleBallUrl(origin),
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
    const improvedPp = (previousBest.normalizedError - session.result.normalizedError) * 100;
    if (!Number.isFinite(improvedPp) || improvedPp <= 0) return null;
    return improvedPp < 0.01
      ? 'Chính xác hơn kỷ lục cũ dưới 0,01 điểm %.'
      : `Chính xác hơn kỷ lục cũ ${improvedPp.toFixed(2).replace('.', ',')} điểm %.`;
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
      { formatRawDelta: (abs) => formatHiddenTimingMs(abs) },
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
      definition={INVISIBLE_BALL_DEFINITION}
      engine={engine}
      snapshot={snapshot}
      controller={controller}
      activeStatusLabel={
        state === 'PLAYING'
          ? uiState.phase === 'OCCLUDED_MOTION'
            ? isEn
              ? 'Hidden'
              : 'Sau màn che'
            : isEn
              ? 'Rolling'
              : 'Đang lăn'
          : undefined
      }
      activeFeedbackMessage={
        state === 'CANCELLED' ? uiState.earlyCancelMessage : null
      }
      onRetry={() => {
        void retry();
      }}
      onCancel={(reason) => {
        cancel(reason);
      }}
      onActiveActionPointerDown={handleActionPointerDown}
      onActiveActionClick={handleActionClick}
      resultCopyTextBuilder={shareTextBuilder}
      resultCardDataBuilder={(result, formattedScore, feedbackText) => ({
        gameId: INVISIBLE_BALL_DEFINITION.id,
        gameTitle: INVISIBLE_BALL_DEFINITION.title,
        formattedScore,
        feedbackText,
        measuredSummary: evaluation
          ? evaluation.isPerfect
            ? 'Đúng tâm bóng!'
            : `${evaluation.signedErrorMs < 0 ? 'Sớm' : 'Muộn'} ${formatHiddenTimingMs(evaluation.rawErrorMs)}`
          : result.summaryText,
        accentColor: INVISIBLE_BALL_DEFINITION.accentColor,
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
                ? 'Đúng tâm bóng'
                : `Lệch ${formatHiddenTimingMs(attempt.rawError)}`
            }
          />
        ) : null
      }
      resultSummaryContent={
        state === 'COMPLETED' && evaluation ? (
          <div className={styles.resultSummary} data-testid="invisible-ball-summary">
            <p className={styles.metricLine}>
              {evaluation.isPerfect
                ? 'Bạn dừng chính xác tuyệt đối!'
                : `Bạn bấm ${evaluation.signedErrorMs < 0 ? 'sớm' : 'muộn'} ${formatHiddenTimingMs(evaluation.rawErrorMs)}`}
            </p>
            <div className={styles.actionRow}>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={handleReplay}
                disabled={uiState.isReplaying}
                data-testid="invisible-ball-replay-btn"
              >
                {uiState.isReplaying ? 'Đang phát lại...' : 'Phát lại mô phỏng'}
              </button>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={handleToggleReveal}
                data-testid="invisible-ball-reveal-toggle"
              >
                {uiState.revealHidden ? 'Ẩn đường bóng' : 'Hiện đường bóng'}
              </button>
            </div>
          </div>
        ) : null
      }
      stageSlot={
        <div className={styles.boardStage}>
          <CanvasSurface
            engine={engine}
            snapshot={snapshot}
            definition={INVISIBLE_BALL_DEFINITION}
            surfaceBackground="#f0f9ff"
            tabIndex={0}
            ariaLabel={
              isEn
                ? 'Invisible Ball game board. Press Start, then Stop Ball when the ball center crosses the target line.'
                : 'Bảng trò chơi Quả bóng vô hình. Nhấn nút Bắt đầu rồi nhấn Dừng bóng khi tâm bóng chạm vạch đích.'
            }
          />
        </div>
      }
    />
  );
}
