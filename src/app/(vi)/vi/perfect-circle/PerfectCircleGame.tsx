'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { CanvasSurface, GameShell } from '../../../../components/game/index.ts';
import {
  areResultsCanonicallyEqual,
  comparePreviousAttempt,
} from '../../../../core/results/index.ts';
import { formatPercentError, formatScoreResult } from '../../../../core/scoring/index.ts';
import {
  CIRCLE_MAGNIFIER_DEFAULT_MODE,
  PERFECT_CIRCLE_DEFINITION,
  buildPerfectCircleShareText,
  computeOverlayResetState,
  computePerfectCircleRecordImprovement,
  createPerfectCircleController,
  detectPerfectCircleTrend,
  extractPerfectCircleMetadata,
  extractValidRecentCircleAttempts,
  formatCircleUnits,
  formatPerfectCircleComparison,
  getInvalidStrokeMessage,
  getShareablePerfectCircleUrl,
  type CircleZoomMode,
  type PerfectCircleController,
} from '../../../../games/perfect-circle/index.ts';
import { useGameEngine } from '../../../../hooks/useGameEngine.ts';
import { CircleDeviationDetail } from './CircleDeviationDetail.tsx';
import { CircleExpandedModal } from './CircleExpandedModal.tsx';
import { CircleInspectionToolbar } from './CircleInspectionToolbar.tsx';
import { CircleMagnifierPanel } from './CircleMagnifierPanel.tsx';
import { CircleResult } from './CircleResult.tsx';
import styles from './PerfectCircleGame.module.css';
import { RecentCircleAttempts } from './RecentCircleAttempts.tsx';

export function PerfectCircleGame() {
  const controllerRef = useRef<PerfectCircleController | null>(null);
  const expandTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [, setUiRevision] = useState(0);
  const [magnifierOpen, setMagnifierOpen] = useState(false);
  const [zoomMode, setZoomMode] = useState<CircleZoomMode>(
    CIRCLE_MAGNIFIER_DEFAULT_MODE,
  );
  const [expandedOpen, setExpandedOpen] = useState(false);

  const controllerFactory = useCallback(() => {
    const ctrl = createPerfectCircleController();
    controllerRef.current = ctrl;
    return ctrl;
  }, []);

  const { engine, snapshot, controller, retry, cancel } = useGameEngine({
    definition: PERFECT_CIRCLE_DEFINITION,
    controllerFactory,
  });

  const activeController =
    (controller as PerfectCircleController | null) ?? controllerRef.current;

  useEffect(() => {
    if (!activeController) {
      return;
    }
    return activeController.subscribeUI(() => {
      setUiRevision((rev) => rev + 1);
    });
  }, [activeController]);

  // Align initial READY input group on coarse-pointer mobile devices post-hydration.
  useEffect(() => {
    if (!engine || typeof window === 'undefined') {
      return;
    }
    const isCoarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const current = engine.getSnapshot();
    if (
      isCoarse &&
      current.session.state === 'READY' &&
      current.session.roundId <= 2 &&
      current.session.inputType === 'mouse'
    ) {
      engine.setInputType('touch');
    }
  }, [engine]);

  const { session, previousBest, previousAttempt, lastSaveOutcome } = snapshot;
  const state = session.state;

  const resetInspectionState = useCallback(() => {
    const clean = computeOverlayResetState();
    setMagnifierOpen(clean.magnifierOpen);
    setZoomMode(clean.zoomMode);
    setExpandedOpen(clean.expandedOpen);
    activeController?.setShowOverlays(clean.showOverlays);
  }, [activeController]);

  // Ensure visual inspection panels always close whenever the round leaves COMPLETED
  useEffect(() => {
    if (state !== 'COMPLETED') {
      setMagnifierOpen(false);
      setZoomMode(CIRCLE_MAGNIFIER_DEFAULT_MODE);
      setExpandedOpen(false);
    }
  }, [state]);

  const uiState = activeController?.getUIState(snapshot) ?? {
    isDrawing: false,
    lastInvalidReason: null,
    lastEvaluation: null,
    showOverlays: false,
  };

  const handleToggleOverlays = useCallback(() => {
    activeController?.toggleOverlays();
  }, [activeController]);

  const completedMeta = useMemo(() => {
    if (state !== 'COMPLETED' || session.result === null) {
      return null;
    }
    return extractPerfectCircleMetadata(session.result);
  }, [state, session.result]);

  const recordImprovementDetail = useMemo(() => {
    if (
      state !== 'COMPLETED' ||
      session.result === null ||
      lastSaveOutcome?.decision.reason !== 'improved'
    ) {
      return null;
    }
    return computePerfectCircleRecordImprovement(session.result, previousBest);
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
    return formatPerfectCircleComparison(
      comparePreviousAttempt(session.result, previousAttempt),
    );
  }, [state, session.result, previousAttempt, previousBest, recordImprovementDetail]);

  const validHistoryForTrend = useMemo(() => {
    if (!engine) {
      return [];
    }
    const history = engine.getHistory();
    return extractValidRecentCircleAttempts(history, 4);
    // Re-evaluate whenever snapshot changes (completion, input switch, retry)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, snapshot]);

  const recentAttempts = useMemo(
    () => validHistoryForTrend.slice(0, 3),
    [validHistoryForTrend],
  );

  const trend = useMemo(
    () => detectPerfectCircleTrend(validHistoryForTrend),
    [validHistoryForTrend],
  );

  const shareTextBuilder = useCallback(
    (result: NonNullable<typeof session.result>) => {
      const origin =
        typeof window !== 'undefined' ? window.location.origin : null;
      const shareUrl = getShareablePerfectCircleUrl(origin);
      return buildPerfectCircleShareText(result, shareUrl);
    },
    [],
  );

  const activeStatusLabel =
    state === 'PLAYING' ? 'â€¢â€¢â€¢' : state === 'READY' ? '1 nÃ©t' : undefined;

  const evalData = uiState.lastEvaluation;

  const activeFeedbackMessage =
    state === 'READY' && uiState.lastInvalidReason !== null
      ? getInvalidStrokeMessage(uiState.lastInvalidReason)
      : session.feedbackMessage;

  return (
    <>
      <GameShell
        definition={PERFECT_CIRCLE_DEFINITION}
        engine={engine}
        snapshot={snapshot}
        controller={controller}
        activeStatusLabel={activeStatusLabel}
        activeFeedbackMessage={activeFeedbackMessage}
        onRetry={() => {
          resetInspectionState();
          void retry();
        }}
        onCancel={(reason) => {
          resetInspectionState();
          cancel(reason);
        }}
        resultCopyTextBuilder={shareTextBuilder}
        resultCopyButtonLabel="ThÃ¡ch báº¡n"
        resultShortFeedback={
          evalData?.feedbackText ?? session.result?.summaryText ?? null
        }
        showRawErrorDescription={false}
        resultRecordDetail={recordImprovementDetail}
        resultPreviousAttemptComparison={previousAttemptComparison}
        isPerfectCelebration={
          state === 'COMPLETED' && session.result?.isPerfect === true
        }
        resultSummaryContent={
          completedMeta ? (
            <CircleResult
              isPerfect={session.result?.isPerfect === true}
              hasClosureGap={completedMeta.closureGap > 0}
              rmsPercentText={formatPercentError(
                (completedMeta.rmsError / completedMeta.radius) * 100,
              )}
              closureGapUnitsText={
                completedMeta.closureGap > 0
                  ? formatCircleUnits(completedMeta.closureGap)
                  : null
              }
              adviceText={evalData?.adviceText ?? null}
              worstDeviationText={evalData?.worstDeviationText ?? null}
              closureGapText={evalData?.closureGapText ?? null}
            />
          ) : null
        }
        resultDetailsContent={
          completedMeta ? (
            <>
              {evalData ? (
                <CircleInspectionToolbar
                  showOverlays={uiState.showOverlays}
                  onToggleOverlays={handleToggleOverlays}
                  magnifierOpen={magnifierOpen}
                  onToggleMagnifier={() => setMagnifierOpen((open) => !open)}
                  expandedOpen={expandedOpen}
                  onOpenExpanded={() => setExpandedOpen(true)}
                  expandedTriggerRef={expandTriggerRef}
                />
              ) : null}
              {evalData && magnifierOpen ? (
                <CircleMagnifierPanel
                  evaluation={evalData}
                  zoomMode={zoomMode}
                  onChangeZoomMode={setZoomMode}
                  showOverlays={uiState.showOverlays}
                />
              ) : null}
              <CircleDeviationDetail
                meta={completedMeta}
                scoreFormatted={evalData?.formattedScore ?? null}
              />
            </>
          ) : null
        }
        resultRecentContent={
          state === 'COMPLETED' && recentAttempts.length > 0 ? (
            <RecentCircleAttempts attempts={recentAttempts} trend={trend} />
          ) : null
        }
        stageSlot={
          <div className={styles.boardStage}>
            <CanvasSurface
              engine={engine}
              snapshot={snapshot}
              definition={PERFECT_CIRCLE_DEFINITION}
              surfaceBackground="#fffdf6"
              useCoalescedEvents={true}
              ariaLabel="Báº£ng váº½ vÃ²ng trÃ²n. Nháº¥n giá»¯ báº±ng chuá»™t, cáº£m á»©ng hoáº·c bÃºt rá»“i váº½ má»™t vÃ²ng quanh cháº¥m giá»¯a."
            />
          </div>
        }
        extraPanelContent={
          state !== 'COMPLETED' ? (
            <>
              {state === 'READY' || state === 'PLAYING' ? (
                <>
                  <p className={styles.questionLead}>
                    Báº¡n cÃ³ thá»ƒ váº½ má»™t vÃ²ng trÃ²n hoÃ n háº£o?
                  </p>
                  <p className={styles.pointerHint}>
                    TrÃ² chÆ¡i nÃ y cáº§n thao tÃ¡c váº½ báº±ng chuá»™t, cáº£m á»©ng hoáº·c bÃºt; cÃ¡c
                    nÃºt Ä‘iá»u hÆ°á»›ng vÃ  ChÆ¡i láº¡i váº«n dÃ¹ng Ä‘Æ°á»£c báº±ng bÃ n phÃ­m.
                  </p>
                </>
              ) : null}
              {recentAttempts.length > 0 ? (
                <RecentCircleAttempts attempts={recentAttempts} trend={trend} />
              ) : null}
            </>
          ) : null
        }
      />

      {state === 'COMPLETED' && evalData && session.result ? (
        <CircleExpandedModal
          open={expandedOpen}
          evaluation={evalData}
          formattedScore={formatScoreResult(session.result)}
          showOverlays={uiState.showOverlays}
          onToggleOverlays={handleToggleOverlays}
          onClose={() => setExpandedOpen(false)}
          returnFocusRef={expandTriggerRef}
        />
      ) : null}
    </>
  );
}
