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
      activeStatusLabel={state === 'PLAYING' ? (uiState.isDragging ? 'Äang cáº¯t' : 'Káº» Ä‘Æ°á»ng') : undefined}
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
                : `Lá»‡ch ${formatAreaDiffPercent((attempt.rawError / Math.max(1, attempt.scale)) * 100)}`
            }
          />
        ) : null
      }
      resultSummaryContent={
        state === 'COMPLETED' && evaluation ? (
          <div className={styles.splitSummary} data-testid="split-result-summary">
            <div className={styles.ratioRow}>
              <span className={`${styles.ratioChip} ${styles.ratioChipA}`}>
                Pháº§n A: {formatAreaPercent(evaluation.percentA)}
              </span>
              <span className={`${styles.ratioChip} ${styles.ratioChipB}`}>
                Pháº§n B: {formatAreaPercent(evaluation.percentB)}
              </span>
            </div>
            <p className={styles.diffLine}>
              Äá»™ lá»‡ch: {formatAreaDiffPercent(evaluation.diffPercent)}
            </p>
            <button
              type="button"
              className={styles.toggleBtn}
              onClick={handleToggleOverlays}
              data-testid="split-overlay-toggle"
            >
              {uiState.showOverlays ? 'áº¨n mÃ u hai pháº§n' : 'Hiá»‡n mÃ u hai pháº§n'}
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
            ariaLabel="Báº£ng trÃ² chÆ¡i Chia Ä‘Ã´i hÃ¬nh. KÃ©o hai Ä‘iá»ƒm Ä‘á»ƒ táº¡o Ä‘Æ°á»ng cáº¯t. BÃ n phÃ­m: phÃ­m mÅ©i tÃªn chá»‰nh Ä‘iá»ƒm cáº¯t, Space Ä‘á»•i Ä‘áº§u mÃºt, Enter xÃ¡c nháº­n."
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
                KÃ©o má»™t Ä‘Æ°á»ng tháº³ng chia Ä‘á»u diá»‡n tÃ­ch hÃ¬nh Ä‘a giÃ¡c.
              </p>
              <p className={styles.keyboardHint}>
                BÃ n phÃ­m: Tab chá»n báº£ng, mÅ©i tÃªn di chuyá»ƒn Ä‘áº§u mÃºt (Shift Ä‘á»ƒ Ä‘i nhanh), Space Ä‘á»•i Ä‘áº§u mÃºt, Enter cáº¯t.
              </p>
            </>
          ) : null}
        </>
      }
    />
  );
}
