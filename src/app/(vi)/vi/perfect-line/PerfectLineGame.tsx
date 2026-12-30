'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  PERFECT_LINE_DEFINITION,
  buildPerfectLineShareText,
  createPerfectLineController,
  formatLineDeviation,
  getShareablePerfectLineUrl,
  type PerfectLineController,
} from '../../../../games/perfect-line/index.ts';
import { useGameEngine } from '../../../../hooks/useGameEngine.ts';
import { useLocale } from '../../../../i18n/LocaleContext.tsx';
import { formatGenericAttemptComparison } from '../../../../lib/attemptComparison.ts';
import styles from './PerfectLineGame.module.css';

const REPEAT_ALLOWED_KEYS = [
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
] as const;

const PREVENT_DEFAULT_KEYS = [
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  ' ',
  'Enter',
] as const;

export function PerfectLineGame() {
  const locale = useLocale();
  const isEn = locale === 'en';
  const controllerRef = useRef<PerfectLineController | null>(null);
  const [, setUiRevision] = useState(0);

  const controllerFactory = useCallback(() => {
    const ctrl = createPerfectLineController();
    controllerRef.current = ctrl;
    return ctrl;
  }, []);

  const { engine, snapshot, controller, retry, cancel } = useGameEngine({
    definition: PERFECT_LINE_DEFINITION,
    controllerFactory,
  });

  const activeController =
    (controller as PerfectLineController | null) ?? controllerRef.current;

  useEffect(() => {
    if (!activeController) return;
    return activeController.subscribeUI(() => {
      setUiRevision((rev) => rev + 1);
    });
  }, [activeController]);

  const { session, previousAttempt, previousBest, lastSaveOutcome } = snapshot;
  const state = session.state;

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
    );
  }, [state, session.result, previousAttempt, previousBest, recordImprovementDetail]);

  const recentAttempts = useMemo(() => {
    if (!engine) return [];
    return engine.getHistory().slice(0, 3);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, snapshot]);
  const uiState = activeController?.getUIState(snapshot) ?? {
    boardMessage: null,
    isDrawing: false,
    showOverlays: true,
    lastEvaluation: null,
    challenge: null,
  };

  const handleToggleOverlays = useCallback(() => {
    if (!engine || !activeController) return;
    activeController.toggleOverlays(engine.getRoundContext());
  }, [engine, activeController]);

  const shareTextBuilder = useCallback(
    (result: NonNullable<typeof session.result>) => {
      const origin =
        typeof window !== 'undefined' ? window.location.origin : null;
      return buildPerfectLineShareText(result, getShareablePerfectLineUrl(origin));
    },
    [],
  );

  const evaluation = uiState.lastEvaluation;
  const shouldHandleKeyDown = useCallback(
    (event: KeyboardEvent): boolean => {
      if (!engine || engine.getSnapshot().session.state !== 'PLAYING') {
        return false;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return false;
      const targetEl = event.target instanceof Element ? event.target : null;
      if (targetEl?.closest('button, a, summary, [role="button"], [role="dialog"]')) {
        return false;
      }
      return (
        event.key === 'ArrowLeft' ||
        event.key === 'ArrowRight' ||
        event.key === 'ArrowUp' ||
        event.key === 'ArrowDown' ||
        event.key === ' ' ||
        event.key === 'Enter'
      );
    },
    [engine],
  );

  return (
    <GameShell
      definition={PERFECT_LINE_DEFINITION}
      engine={engine}
      snapshot={snapshot}
      controller={controller}
      activeStatusLabel={
        state === 'PLAYING'
          ? uiState.isDrawing
            ? isEn
              ? 'Drawing'
              : 'Đang vẽ'
            : 'A → B'
          : undefined
      }
      onRetry={() => {
        void retry();
      }}
      onCancel={(reason) => {
        cancel(reason);
      }}
      resultCopyTextBuilder={shareTextBuilder}
      resultCardDataBuilder={(result, formattedScore, feedbackText) => ({
        gameId: PERFECT_LINE_DEFINITION.id,
        gameTitle: PERFECT_LINE_DEFINITION.title,
        formattedScore,
        feedbackText,
        measuredSummary: `Sai số ${formatLineDeviation(result.rawError)} đơn vị`,
        accentColor: PERFECT_LINE_DEFINITION.accentColor,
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
                ? 'Thẳng tuyệt đối'
                : `Sai số ${formatLineDeviation(attempt.rawError)} đv`
            }
          />
        ) : null
      }
      resultSummaryContent={
        state === 'COMPLETED' && evaluation ? (
          <div className={styles.lineSummary} data-testid="line-result-summary">
            <p className={styles.metricLine}>
              Độ lệch RMS: {formatLineDeviation(evaluation.rmsDeviation)} · Sai số đầu mút:{' '}
              {formatLineDeviation(evaluation.endpointError)}
            </p>
            <button
              type="button"
              className={styles.toggleBtn}
              onClick={handleToggleOverlays}
              data-testid="line-overlay-toggle"
            >
              {uiState.showOverlays ? 'Ẩn đường tham chiếu' : 'Hiện đường tham chiếu'}
            </button>
          </div>
        ) : null
      }
      stageSlot={
        <div className={styles.boardStage}>
          <CanvasSurface
            engine={engine}
            snapshot={snapshot}
            definition={PERFECT_LINE_DEFINITION}
            surfaceBackground="#fffdf6"
            tabIndex={0}
            repeatAllowedKeys={REPEAT_ALLOWED_KEYS}
            preventDefaultKeys={PREVENT_DEFAULT_KEYS}
            shouldHandleKeyDown={shouldHandleKeyDown}
            ariaLabel={
              isEn
                ? 'Perfect Line game board. Draw one continuous line from point A to point B.'
                : 'Bảng trò chơi Vẽ đường thẳng. Vẽ một nét liên tục từ điểm A đến điểm B.'
            }
          />
        </div>
      }
      extraPanelContent={
        <>
          {uiState.boardMessage ? (
            <p className={styles.boardNotice} role="status" data-testid="line-board-notice">
              {uiState.boardMessage}
            </p>
          ) : null}
          {state === 'PLAYING' ? (
            <>
              <p className={styles.questionLead}>
                {isEn
                  ? 'Draw one continuous straight line from A to B.'
                  : 'Vẽ một nét thẳng liên tục từ A đến B.'}
              </p>
              <p className={styles.keyboardHint}>
                {isEn
                  ? 'Keyboard: arrow keys move, Space places a point, Enter submits (separate keyboard record group).'
                  : 'Bàn phím: phím mũi tên di chuyển, Space đặt điểm, Enter nộp bài (tính nhóm bàn phím riêng).'}
              </p>
            </>
          ) : null}
        </>
      }
    />
  );
}
