'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CanvasSurface, GameShell } from '../../../components/game/index.ts';
import {
  PERFECT_ANGLE_DEFINITION,
  buildPerfectAngleShareText,
  createPerfectAngleController,
  formatTenthsDeg,
  getShareablePerfectAngleUrl,
  type PerfectAngleController,
} from '../../../games/perfect-angle/index.ts';
import { useGameEngine } from '../../../hooks/useGameEngine.ts';
import styles from './PerfectAngleGame.module.css';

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
  'Enter',
] as const;

export function PerfectAngleGame() {
  const controllerRef = useRef<PerfectAngleController | null>(null);
  const [, setUiRevision] = useState(0);

  const controllerFactory = useCallback(() => {
    const ctrl = createPerfectAngleController();
    controllerRef.current = ctrl;
    return ctrl;
  }, []);

  const { engine, snapshot, controller, retry, cancel } = useGameEngine({
    definition: PERFECT_ANGLE_DEFINITION,
    controllerFactory,
  });

  const activeController =
    (controller as PerfectAngleController | null) ?? controllerRef.current;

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
    isDragging: false,
    showOverlays: true,
    challenge: null,
    lastEvaluation: null,
  };

  const handleToggleOverlays = useCallback(() => {
    if (!engine || !activeController) return;
    activeController.toggleOverlays(engine.getRoundContext());
  }, [engine, activeController]);

  const shareTextBuilder = useCallback(
    (result: NonNullable<typeof session.result>) => {
      const origin =
        typeof window !== 'undefined' ? window.location.origin : null;
      return buildPerfectAngleShareText(result, getShareablePerfectAngleUrl(origin));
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
        event.key === 'Enter'
      );
    },
    [engine],
  );

  return (
    <GameShell
      definition={PERFECT_ANGLE_DEFINITION}
      engine={engine}
      snapshot={snapshot}
      controller={controller}
      activeStatusLabel={
        state === 'PLAYING' && uiState.challenge
          ? `${uiState.challenge.targetDegrees}°`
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
        gameId: PERFECT_ANGLE_DEFINITION.id,
        gameTitle: PERFECT_ANGLE_DEFINITION.title,
        formattedScore,
        feedbackText,
        measuredSummary: `Lệch ${formatTenthsDeg(result.rawError)}`,
        accentColor: PERFECT_ANGLE_DEFINITION.accentColor,
      })}
      showRawErrorDescription={false}
      isPerfectCelebration={state === 'COMPLETED' && session.result?.isPerfect === true}
      resultSummaryContent={
        state === 'COMPLETED' && evaluation ? (
          <div className={styles.angleSummary} data-testid="angle-result-summary">
            <p className={styles.metricLine}>
              Góc đã chọn: {formatTenthsDeg(evaluation.selectedTenths)} · Mục tiêu:{' '}
              {formatTenthsDeg(evaluation.targetTenths)}
            </p>
            <p className={styles.metricLine}>
              Lệch: {formatTenthsDeg(evaluation.rawError)} (
              {evaluation.isExactPerfect
                ? 'chính xác'
                : evaluation.isTooSmall
                  ? 'nhỏ hơn mục tiêu'
                  : 'lớn hơn mục tiêu'}
              )
            </p>
            <button
              type="button"
              className={styles.toggleBtn}
              onClick={handleToggleOverlays}
              data-testid="angle-overlay-toggle"
            >
              {uiState.showOverlays ? 'Ẩn tia mục tiêu' : 'Hiện tia mục tiêu'}
            </button>
          </div>
        ) : null
      }
      stageSlot={
        <div className={styles.boardStage}>
          <CanvasSurface
            engine={engine}
            snapshot={snapshot}
            definition={PERFECT_ANGLE_DEFINITION}
            surfaceBackground="#fffdf6"
            tabIndex={0}
            repeatAllowedKeys={REPEAT_ALLOWED_KEYS}
            preventDefaultKeys={PREVENT_DEFAULT_KEYS}
            shouldHandleKeyDown={shouldHandleKeyDown}
            ariaLabel="Bảng trò chơi Ước lượng góc. Kéo tia thứ hai để tạo góc yêu cầu. Bàn phím: mũi tên chỉnh 0,1 độ, Shift + mũi tên chỉnh 1 độ, Enter xác nhận."
          />
        </div>
      }
      extraPanelContent={
        <>
          {uiState.boardMessage ? (
            <p className={styles.boardNotice} role="status" data-testid="angle-board-notice">
              {uiState.boardMessage}
            </p>
          ) : null}
          {state === 'PLAYING' && uiState.challenge ? (
            <>
              <div className={styles.targetBadge} data-testid="angle-target-badge">
                Mục tiêu: {uiState.challenge.targetDegrees}°
              </div>
              <p className={styles.keyboardHint}>
                Bàn phím: mũi tên chỉnh 0,1°, Shift + mũi tên chỉnh 1,0°, Enter xác nhận.
              </p>
            </>
          ) : null}
        </>
      }
    />
  );
}
