'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { CanvasSurface, GameShell } from '../../../components/game/index.ts';
import {
  isEditableEventTarget,
  normalizePointerInputType,
} from '../../../core/input/index.ts';
import { comparePreviousAttempt } from '../../../core/results/index.ts';
import {
  INVISIBLE_BALL_DEFINITION,
  buildInvisibleBallShareText,
  createInvisibleBallController,
  formatHiddenTimingMs,
  getShareableInvisibleBallUrl,
  type InvisibleBallController,
} from '../../../games/invisible-ball/index.ts';
import { useGameEngine } from '../../../hooks/useGameEngine.ts';
import styles from './InvisibleBallGame.module.css';

export function InvisibleBallGame() {
  const controllerRef = useRef<InvisibleBallController | null>(null);
  const ignorePointerClickRef = useRef(false);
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

  const handleActionPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>): void => {
      if (!event.isPrimary) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (!engine || !activeController) return;
      ignorePointerClickRef.current = true;
      const inputType = normalizePointerInputType(event.pointerType);
      activeController.handleInputTrigger(engine.getRoundContext(), inputType);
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

  const { session, previousAttempt } = snapshot;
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

  const comparison =
    state === 'COMPLETED' && session.result && previousAttempt
      ? comparePreviousAttempt(session.result, previousAttempt)
      : null;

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
            ? 'Sau màn che'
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
      isPerfectCelebration={state === 'COMPLETED' && session.result?.isPerfect === true}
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
            ariaLabel="Bảng trò chơi Quả bóng vô hình. Nhấn nút Bắt đầu rồi nhấn Dừng bóng khi tâm bóng chạm vạch đích."
          />
        </div>
      }
    />
  );
}
