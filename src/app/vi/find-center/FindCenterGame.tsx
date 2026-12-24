'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { CanvasSurface, GameShell } from '../../../components/game/index.ts';
import {
  areResultsCanonicallyEqual,
  comparePreviousAttempt,
} from '../../../core/results/index.ts';
import {
  FIND_CENTER_DEFINITION,
  buildFindCenterShareText,
  computeFindCenterRecordImprovement,
  createFindCenterController,
  detectFindCenterTrend,
  extractFindCenterMetadata,
  extractValidRecentCenterAttempts,
  formatAxisDeviation,
  formatFindCenterComparison,
  formatGridDistance,
  getDeviationDirection,
  getFindCenterCorrectionHint,
  getFindCenterFeedback,
  getFindCenterMoveInstruction,
  getShareableFindCenterUrl,
  isValidCircleChallengeGeometry,
  type FindCenterController,
} from '../../../games/find-center/index.ts';
import { useGameEngine } from '../../../hooks/useGameEngine.ts';
import { CenterMagnifier } from './CenterMagnifier.tsx';
import { CenterResult } from './CenterResult.tsx';
import { CenterZoomDetail } from './CenterZoomDetail.tsx';
import styles from './FindCenterGame.module.css';
import { RecentCenterAttempts } from './RecentCenterAttempts.tsx';

const REPEAT_ALLOWED_ARROW_KEYS = [
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
] as const;

const PREVENT_DEFAULT_GAME_KEYS = [
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Enter',
] as const;

export function FindCenterGame() {
  const controllerRef = useRef<FindCenterController | null>(null);
  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const [, setUiRevision] = useState(0);

  const controllerFactory = useCallback(() => {
    const ctrl = createFindCenterController();
    controllerRef.current = ctrl;
    return ctrl;
  }, []);

  const { engine, snapshot, controller, retry, cancel } = useGameEngine({
    definition: FIND_CENTER_DEFINITION,
    controllerFactory,
  });

  const activeController =
    (controller as FindCenterController | null) ?? controllerRef.current;

  useEffect(() => {
    if (!activeController) {
      return;
    }
    return activeController.subscribeUI(() => {
      setUiRevision((rev) => rev + 1);
    });
  }, [activeController]);

  // On touch-first mobile devices, align initial PLAYING group with touch after mount
  // without causing SSR/CSR hydration mismatch.
  useEffect(() => {
    if (!engine || typeof window === 'undefined') {
      return;
    }
    const isCoarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const current = engine.getSnapshot();
    if (
      isCoarse &&
      current.session.state === 'PLAYING' &&
      current.session.roundId <= 2 &&
      current.session.inputType === 'mouse'
    ) {
      engine.setInputType('touch');
    }
  }, [engine]);

  const { session, previousBest, previousAttempt, lastSaveOutcome } = snapshot;
  const state = session.state;

  const uiState = activeController?.getUIState(snapshot) ?? {
    boardMessage: null,
    isPointerDragging: false,
    isKeyboardAiming: false,
    keyboardAim: null,
    magnifier: null,
    lastEvaluation: null,
  };

  const handleCanvasFocus = useCallback(() => {
    if (!engine || !activeController) {
      return;
    }
    activeController.activateKeyboardAim(engine.getRoundContext());
  }, [engine, activeController]);

  const shouldHandleKeyDown = useCallback(
    (event: KeyboardEvent): boolean => {
      if (!engine || engine.getSnapshot().session.state !== 'PLAYING') {
        return false;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return false;
      }
      if (
        event.key !== 'ArrowLeft' &&
        event.key !== 'ArrowRight' &&
        event.key !== 'ArrowUp' &&
        event.key !== 'ArrowDown' &&
        event.key !== 'Enter'
      ) {
        return false;
      }
      const targetEl = event.target instanceof Element ? event.target : null;
      const interactiveEl = targetEl?.closest(
        'button, a, summary, [role="button"], [role="link"]',
      );
      if (interactiveEl) {
        return false;
      }
      return true;
    },
    [engine],
  );

  const completedDetails = useMemo(() => {
    if (state !== 'COMPLETED' || session.result === null) {
      return null;
    }
    const meta = extractFindCenterMetadata(session.result);
    if (meta === null) {
      return null;
    }
    const direction = getDeviationDirection(meta.dx, meta.dy);
    const axisLabels = formatAxisDeviation(meta.dx, meta.dy);
    const formattedError = `${formatGridDistance(session.result.rawError)} đơn vị`;
    const feedbackText = getFindCenterFeedback(
      session.result.rawError,
      meta.radius,
      meta.dx,
      meta.dy,
    );
    const correctionHint = getFindCenterCorrectionHint(meta.dx, meta.dy);
    const moveInstruction = getFindCenterMoveInstruction(meta.dx, meta.dy);
    const showZoom =
      session.result.rawError > 0 &&
      session.result.rawError <= 15 &&
      isValidCircleChallengeGeometry(meta.centerX, meta.centerY, meta.radius);

    return {
      meta,
      direction,
      axisLabels,
      formattedError,
      feedbackText,
      correctionHint,
      moveInstruction,
      showZoom,
    };
  }, [state, session.result]);

  const recordImprovementDetail = useMemo(() => {
    if (
      state !== 'COMPLETED' ||
      session.result === null ||
      lastSaveOutcome?.decision.reason !== 'improved'
    ) {
      return null;
    }
    return computeFindCenterRecordImprovement(session.result, previousBest);
  }, [state, session.result, lastSaveOutcome, previousBest]);

  const previousAttemptComparison = useMemo(() => {
    if (
      state !== 'COMPLETED' ||
      session.result === null ||
      previousAttempt === null
    ) {
      return null;
    }
    if (
      recordImprovementDetail !== null &&
      previousBest !== null &&
      areResultsCanonicallyEqual(previousAttempt, previousBest)
    ) {
      return null;
    }
    return formatFindCenterComparison(
      comparePreviousAttempt(session.result, previousAttempt),
    );
  }, [state, session.result, previousAttempt, previousBest, recordImprovementDetail]);

  const validHistoryForTrend = useMemo(() => {
    if (!engine) {
      return [];
    }
    const history = engine.getHistory();
    return extractValidRecentCenterAttempts(history, 4);
    // Re-evaluate whenever snapshot changes (completion, input switch, retry)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, snapshot]);

  const recentAttempts = useMemo(
    () => validHistoryForTrend.slice(0, 3),
    [validHistoryForTrend],
  );

  const trend = useMemo(
    () => detectFindCenterTrend(validHistoryForTrend),
    [validHistoryForTrend],
  );

  const shareTextBuilder = useCallback(
    (result: NonNullable<typeof session.result>) => {
      const origin =
        typeof window !== 'undefined' ? window.location.origin : null;
      const shareUrl = getShareableFindCenterUrl(origin);
      return buildFindCenterShareText(result, shareUrl);
    },
    [],
  );

  const activeStatusLabel =
    state === 'PLAYING'
      ? uiState.isPointerDragging || uiState.isKeyboardAiming
        ? '•••'
        : '1 chạm'
      : undefined;

  return (
    <GameShell
      definition={FIND_CENTER_DEFINITION}
      engine={engine}
      snapshot={snapshot}
      controller={controller}
      activeStatusLabel={activeStatusLabel}
      onRetry={() => {
        void retry();
      }}
      onCancel={(reason) => {
        cancel(reason);
      }}
      resultCopyTextBuilder={shareTextBuilder}
      resultShortFeedback={completedDetails?.feedbackText ?? null}
      showRawErrorDescription={false}
      resultRecordDetail={recordImprovementDetail}
      resultPreviousAttemptComparison={previousAttemptComparison}
      isPerfectCelebration={
        state === 'COMPLETED' && session.result?.isPerfect === true
      }
      resultSummaryContent={
        completedDetails ? (
          <CenterResult
            formattedError={completedDetails.formattedError}
            radius={completedDetails.meta.radius}
            axisLabels={completedDetails.axisLabels}
            direction={completedDetails.direction}
            correctionHint={completedDetails.correctionHint}
            moveInstruction={completedDetails.moveInstruction}
            isPerfect={session.result?.isPerfect === true}
          />
        ) : null
      }
      resultDetailsContent={
        completedDetails && completedDetails.showZoom ? (
          <CenterZoomDetail
            meta={completedDetails.meta}
            formattedError={completedDetails.formattedError}
          />
        ) : null
      }
      resultRecentContent={
        state === 'COMPLETED' && recentAttempts.length > 0 ? (
          <RecentCenterAttempts attempts={recentAttempts} trend={trend} />
        ) : null
      }
      stageSlot={
        <div ref={stageWrapRef} className={styles.boardStage}>
          <CanvasSurface
            engine={engine}
            snapshot={snapshot}
            definition={FIND_CENTER_DEFINITION}
            surfaceBackground="#fffdf6"
            tabIndex={0}
            onCanvasFocus={handleCanvasFocus}
            repeatAllowedKeys={REPEAT_ALLOWED_ARROW_KEYS}
            preventDefaultKeys={PREVENT_DEFAULT_GAME_KEYS}
            shouldHandleKeyDown={shouldHandleKeyDown}
            ariaLabel="Bảng trò chơi Tìm tâm. Chạm hoặc kéo để chọn tâm, hoặc dùng phím mũi tên để điều chỉnh và Enter để xác nhận."
          />
          <CenterMagnifier
            magnifier={uiState.magnifier}
            stageRef={stageWrapRef}
          />
        </div>
      }
      extraPanelContent={
        state !== 'COMPLETED' ? (
          <>
            {state === 'PLAYING' ? (
              <>
                <p className={styles.questionLead}>
                  Bạn có thể tìm chính xác tâm hình tròn?
                </p>
                <p className={styles.keyboardHint}>
                  Dùng phím Tab để chọn bảng chơi, phím mũi tên để chỉnh 1 đơn vị
                  và Enter để xác nhận.
                </p>
              </>
            ) : null}
            {recentAttempts.length > 0 ? (
              <RecentCenterAttempts attempts={recentAttempts} trend={trend} />
            ) : null}
          </>
        ) : null
      }
    />
  );
}
