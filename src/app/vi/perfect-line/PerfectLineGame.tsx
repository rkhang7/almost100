'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CanvasSurface, GameShell } from '../../../components/game/index.ts';
import {
  PERFECT_LINE_DEFINITION,
  buildPerfectLineShareText,
  createPerfectLineController,
  getShareablePerfectLineUrl,
  type PerfectLineController,
} from '../../../games/perfect-line/index.ts';
import { useGameEngine } from '../../../hooks/useGameEngine.ts';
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

  const { session } = snapshot;
  const state = session.state;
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
      activeStatusLabel={state === 'PLAYING' ? (uiState.isDrawing ? 'Đang vẽ' : 'A → B') : undefined}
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
        measuredSummary: `Sai số ${result.rawError.toFixed(1).replace('.', ',')} đơn vị`,
        accentColor: PERFECT_LINE_DEFINITION.accentColor,
      })}
      showRawErrorDescription={false}
      isPerfectCelebration={state === 'COMPLETED' && session.result?.isPerfect === true}
      resultSummaryContent={
        state === 'COMPLETED' && evaluation ? (
          <div className={styles.lineSummary} data-testid="line-result-summary">
            <p className={styles.metricLine}>
              Độ lệch RMS: {evaluation.rmsDeviation.toFixed(1).replace('.', ',')} · Sai số đầu mút:{' '}
              {evaluation.endpointError.toFixed(1).replace('.', ',')}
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
            ariaLabel="Bảng trò chơi Vẽ đường thẳng. Vẽ một nét liên tục từ điểm A đến điểm B."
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
                Vẽ một nét thẳng liên tục từ A đến B.
              </p>
              <p className={styles.keyboardHint}>
                Bàn phím: phím mũi tên di chuyển, Space đặt điểm, Enter nộp bài (tính nhóm bàn phím riêng).
              </p>
            </>
          ) : null}
        </>
      }
    />
  );
}
