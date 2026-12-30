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
  SPLIT_IN_HALF_DEFINITION,
  buildSplitInHalfShareText,
  createSplitInHalfController,
  formatAreaDiffPercent,
  formatAreaPercent,
  getShareableSplitInHalfUrl,
  type SplitInHalfController,
} from '../../../../games/split-in-half/index.ts';
import { useGameEngine } from '../../../../hooks/useGameEngine.ts';
import { useLocale } from '../../../../i18n/LocaleContext.tsx';
import { formatGenericAttemptComparison } from '../../../../lib/attemptComparison.ts';
import styles from './SplitInHalfGame.module.css';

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

export function SplitInHalfGame() {
  const locale = useLocale();
  const isEn = locale === 'en';
  const controllerRef = useRef<SplitInHalfController | null>(null);
  const [, setUiRevision] = useState(0);

  const controllerFactory = useCallback(() => {
    const ctrl = createSplitInHalfController();
    controllerRef.current = ctrl;
    return ctrl;
  }, []);

  const { engine, snapshot, controller, retry, cancel } = useGameEngine({
    definition: SPLIT_IN_HALF_DEFINITION,
    controllerFactory,
  });

  const activeController =
    (controller as SplitInHalfController | null) ?? controllerRef.current;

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
    isDragging: false,
    isKeyboardActive: false,
    activeHandle: 0 as const,
    showOverlays: true,
    lastEvaluation: null,
    challenge: null,
  };

  const handleToggleOverlays = useCallback(() => {
    if (!engine || !activeController) return;
    activeController.toggleOverlays(engine.getRoundContext());
  }, [engine, activeController]);

  const handleCanvasFocus = useCallback(() => {
    if (!engine || !activeController) return;
    activeController.activateKeyboardMode(engine.getRoundContext());
  }, [engine, activeController]);

  const shareTextBuilder = useCallback(
    (result: NonNullable<typeof session.result>) => {
      const origin =
        typeof window !== 'undefined' ? window.location.origin : null;
      return buildSplitInHalfShareText(result, getShareableSplitInHalfUrl(origin));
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
      definition={SPLIT_IN_HALF_DEFINITION}
      engine={engine}
      snapshot={snapshot}
      controller={controller}
      activeStatusLabel={
        state === 'PLAYING'
          ? uiState.isDragging
            ? isEn
              ? 'Cutting'
              : 'Đang cắt'
            : isEn
              ? 'Draw line'
              : 'Kẻ đường'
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
        gameId: SPLIT_IN_HALF_DEFINITION.id,
        gameTitle: SPLIT_IN_HALF_DEFINITION.title,
        formattedScore,
        feedbackText,
        measuredSummary: evaluation
          ? `${formatAreaPercent(evaluation.percentA)} / ${formatAreaPercent(evaluation.percentB)}`
          : result.summaryText,
        accentColor: SPLIT_IN_HALF_DEFINITION.accentColor,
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
                ? '50,0% / 50,0%'
                : `Lệch ${formatAreaDiffPercent((attempt.rawError / Math.max(1, attempt.scale)) * 100)}`
            }
          />
        ) : null
      }
      resultSummaryContent={
        state === 'COMPLETED' && evaluation ? (
          <div className={styles.splitSummary} data-testid="split-result-summary">
            <div className={styles.ratioRow}>
              <span className={`${styles.ratioChip} ${styles.ratioChipA}`}>
                Phần A: {formatAreaPercent(evaluation.percentA)}
              </span>
              <span className={`${styles.ratioChip} ${styles.ratioChipB}`}>
                Phần B: {formatAreaPercent(evaluation.percentB)}
              </span>
            </div>
            <p className={styles.diffLine}>
              Độ lệch: {formatAreaDiffPercent(evaluation.diffPercent)}
            </p>
            <button
              type="button"
              className={styles.toggleBtn}
              onClick={handleToggleOverlays}
              data-testid="split-overlay-toggle"
            >
              {uiState.showOverlays ? 'Ẩn màu hai phần' : 'Hiện màu hai phần'}
            </button>
          </div>
        ) : null
      }
      stageSlot={
        <div className={styles.boardStage}>
          <CanvasSurface
            engine={engine}
            snapshot={snapshot}
            definition={SPLIT_IN_HALF_DEFINITION}
            surfaceBackground="#fffdf6"
            tabIndex={0}
            onCanvasFocus={handleCanvasFocus}
            repeatAllowedKeys={REPEAT_ALLOWED_KEYS}
            preventDefaultKeys={PREVENT_DEFAULT_KEYS}
            shouldHandleKeyDown={shouldHandleKeyDown}
            ariaLabel={
              isEn
                ? 'Split in Half game board. Drag two points to form a cutting line. Keyboard: arrows adjust endpoints, Space switches endpoint, Enter confirms.'
                : 'Bảng trò chơi Chia đôi hình. Kéo hai điểm để tạo đường cắt. Bàn phím: phím mũi tên chỉnh điểm cắt, Space đổi đầu mút, Enter xác nhận.'
            }
          />
        </div>
      }
      extraPanelContent={
        <>
          {uiState.boardMessage ? (
            <p className={styles.boardNotice} role="status" data-testid="split-board-notice">
              {uiState.boardMessage}
            </p>
          ) : null}
          {state === 'PLAYING' ? (
            <>
              <p className={styles.questionLead}>
                {isEn
                  ? 'Drag a straight line to split the polygon area evenly.'
                  : 'Kéo một đường thẳng chia đều diện tích hình đa giác.'}
              </p>
              <p className={styles.keyboardHint}>
                {isEn
                  ? 'Keyboard: Tab focuses board, arrows move endpoint (Shift for fast), Space switches endpoint, Enter cuts.'
                  : 'Bàn phím: Tab chọn bảng, mũi tên di chuyển đầu mút (Shift để đi nhanh), Space đổi đầu mút, Enter cắt.'}
              </p>
            </>
          ) : null}
        </>
      }
    />
  );
}
