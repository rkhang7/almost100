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
import {
  FIND_CENTER_DEFINITION,
  buildFindCenterChallengeUrl,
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
  parseFindCenterChallengeQuery,
  type CenterZoomMode,
  type FindCenterController,
} from '../../../../games/find-center/index.ts';
import { formatScoreResult } from '../../../../core/scoring/index.ts';
import { useGameEngine } from '../../../../hooks/useGameEngine.ts';
import { useLocale } from '../../../../i18n/LocaleContext.tsx';
import { CenterExpandedModal } from './CenterExpandedModal.tsx';
import { CenterInspectionToolbar } from './CenterInspectionToolbar.tsx';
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
  const locale = useLocale();
  const isEn = locale === 'en';
  const controllerRef = useRef<FindCenterController | null>(null);
  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const expandTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [, setUiRevision] = useState(0);
  const [magnifierOpenOverride, setMagnifierOpenOverride] = useState<boolean | null>(null);
  const [zoomMode, setZoomMode] = useState<CenterZoomMode>('auto');
  const [showProjectionGuides, setShowProjectionGuides] = useState(false);
  const [expandedOpen, setExpandedOpen] = useState(false);
  const [challengeSeed, setChallengeSeed] = useState<string | null>(null);
  const [challengeNotice, setChallengeNotice] = useState<string | null>(null);

  const controllerFactory = useCallback(() => {
    const ctrl = createFindCenterController();
    controllerRef.current = ctrl;
    return ctrl;
  }, []);

  const { engine, snapshot, controller, retry, cancel } = useGameEngine({
    definition: FIND_CENTER_DEFINITION,
    controllerFactory,
  });

  // Parse friend challenge query parameter (?v=1&seed=...) once on mount.
  useEffect(() => {
    if (!engine || typeof window === 'undefined') {
      return;
    }
    const parsed = parseFindCenterChallengeQuery(window.location.search);
    if (parsed.status === 'valid') {
      setChallengeSeed(parsed.seed);
      setChallengeNotice(null);
      engine.setPersistResults(false);
      void engine.retry(parsed.seed);
    } else if (parsed.status === 'invalid') {
      setChallengeSeed(null);
      setChallengeNotice(`${parsed.reason} Đang mở lượt chơi ngẫu nhiên.`);
      engine.setPersistResults(true);
    } else {
      engine.setPersistResults(true);
    }
  }, [engine]);

  const handleExitChallenge = useCallback(() => {
    setChallengeSeed(null);
    setChallengeNotice(null);
    if (typeof window !== 'undefined' && window.history?.replaceState) {
      window.history.replaceState(null, '', window.location.pathname);
    }
    setMagnifierOpenOverride(null);
    setZoomMode('auto');
    setShowProjectionGuides(false);
    setExpandedOpen(false);
    engine?.setPersistResults(true);
    void retry();
  }, [engine, retry]);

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

  // Reset inspection UI state whenever the round changes or leaves COMPLETED
  useEffect(() => {
    if (state !== 'COMPLETED') {
      setMagnifierOpenOverride(null);
      setZoomMode('auto');
      setShowProjectionGuides(false);
      setExpandedOpen(false);
    }
  }, [state, session.roundId]);

  const uiState = activeController?.getUIState(snapshot) ?? {
    boardMessage: null,
    isPointerDragging: false,
    isKeyboardAiming: false,
    keyboardAim: null,
    magnifier: null,
    lastEvaluation: null,
    showOverlays: true,
  };

  const handleToggleOverlays = useCallback(() => {
    if (!engine || !activeController) {
      return;
    }
    activeController.toggleOverlays(engine.getRoundContext());
  }, [engine, activeController]);

  const handleCloseExpanded = useCallback(() => {
    setExpandedOpen(false);
  }, []);

  const handleCanvasFocus = useCallback(() => {
    if (!engine || !activeController) {
      return;
    }
    activeController.activateKeyboardAim(engine.getRoundContext());
  }, [engine, activeController]);

  const shouldHandleKeyDown = useCallback(
    (event: KeyboardEvent): boolean => {
      if (expandedOpen || !engine || engine.getSnapshot().session.state !== 'PLAYING') {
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
        'button, a, summary, [role="button"], [role="link"], [role="dialog"]',
      );
      if (interactiveEl) {
        return false;
      }
      return true;
    },
    [engine, expandedOpen],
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
      const activeSeed =
        challengeSeed ??
        (result.seed !== undefined && result.seed !== null
          ? String(result.seed)
          : null);
      const shareUrl = activeSeed
        ? buildFindCenterChallengeUrl(origin, activeSeed)
        : getShareableFindCenterUrl(origin);
      return buildFindCenterShareText(result, shareUrl);
    },
    [challengeSeed],
  );

  const activeStatusLabel =
    state === 'PLAYING'
      ? uiState.isPointerDragging || uiState.isKeyboardAiming
        ? '•••'
        : isEn
          ? '1 tap'
          : '1 chạm'
      : undefined;

  const isMagnifierOpen =
    completedDetails !== null &&
    (magnifierOpenOverride ?? completedDetails.showZoom);

  const formattedCompletedScore =
    state === 'COMPLETED' && session.result !== null
      ? formatScoreResult(session.result)
      : '—';

  const handleToggleMagnifier = useCallback(() => {
    setMagnifierOpenOverride((prev) => {
      const current = prev ?? (completedDetails?.showZoom ?? false);
      return !current;
    });
  }, [completedDetails]);

  return (
    <>
    <GameShell
      definition={FIND_CENTER_DEFINITION}
      engine={engine}
      snapshot={snapshot}
      controller={controller}
      activeStatusLabel={activeStatusLabel}
      onRetry={() => {
        setMagnifierOpenOverride(null);
        setZoomMode('auto');
        setShowProjectionGuides(false);
        setExpandedOpen(false);
        if (challengeSeed && engine) {
          void engine.retry(challengeSeed);
        } else {
          void retry();
        }
      }}
      onCancel={(reason) => {
        setMagnifierOpenOverride(null);
        setZoomMode('auto');
        setShowProjectionGuides(false);
        setExpandedOpen(false);
        cancel(reason);
      }}
      resultCopyTextBuilder={shareTextBuilder}
      resultCardDataBuilder={(result, formattedScore, feedbackText) => ({
        gameId: FIND_CENTER_DEFINITION.id,
        gameTitle: FIND_CENTER_DEFINITION.title,
        formattedScore,
        feedbackText,
        measuredSummary: `Lệch ${formatGridDistance(result.rawError)} đơn vị`,
        accentColor: FIND_CENTER_DEFINITION.accentColor,
        challengeCode: challengeSeed,
      })}
      resultShortFeedback={completedDetails?.feedbackText ?? null}
      showRawErrorDescription={false}
      resultRecordDetail={recordImprovementDetail}
      resultPreviousAttemptComparison={previousAttemptComparison}
      isPerfectCelebration={
        state === 'COMPLETED' && session.result?.isPerfect === true
      }
      nonPersistentNotice={
        challengeSeed || !snapshot.persistResults
          ? 'Chế độ thách đấu · Không tính vào kỷ lục cá nhân'
          : null
      }
      resultSummaryContent={
        completedDetails ? (
          <>
            <CenterInspectionToolbar
              showOverlays={uiState.showOverlays}
              onToggleOverlays={handleToggleOverlays}
              magnifierOpen={isMagnifierOpen}
              onToggleMagnifier={handleToggleMagnifier}
              expandedOpen={expandedOpen}
              onOpenExpanded={() => setExpandedOpen(true)}
              expandedTriggerRef={expandTriggerRef}
            />
            <CenterResult
              formattedError={completedDetails.formattedError}
              radius={completedDetails.meta.radius}
              axisLabels={completedDetails.axisLabels}
              direction={completedDetails.direction}
              correctionHint={completedDetails.correctionHint}
              moveInstruction={completedDetails.moveInstruction}
              isPerfect={session.result?.isPerfect === true}
            />
          </>
        ) : null
      }
      resultDetailsContent={
        completedDetails && isMagnifierOpen ? (
          <CenterZoomDetail
            meta={completedDetails.meta}
            formattedError={completedDetails.formattedError}
            zoomMode={zoomMode}
            onChangeZoomMode={setZoomMode}
            showOverlays={uiState.showOverlays}
            showProjectionGuides={showProjectionGuides}
            onToggleProjectionGuides={() =>
              setShowProjectionGuides((prev) => !prev)
            }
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
            ariaLabel={
              isEn
                ? 'Find Center game board. Tap or drag to pick the center, or use arrow keys to adjust (Shift + arrows for 10 units) and Enter to confirm.'
                : 'Bảng trò chơi Tìm tâm. Chạm hoặc kéo để chọn tâm, hoặc dùng phím mũi tên để điều chỉnh (Shift + mũi tên để đi 10 đơn vị) và Enter để xác nhận.'
            }
          />
          <CenterMagnifier
            magnifier={uiState.magnifier}
            stageRef={stageWrapRef}
          />
        </div>
      }
      extraPanelContent={
        <>
          {challengeSeed ? (
            <div
              className={styles.keyboardHint}
              data-testid="challenge-mode-banner"
              style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}
            >
              <span>
                <strong>{isEn ? 'Friend challenge' : 'Thử thách bạn bè'}</strong> ·{' '}
                {isEn ? `Seed #${challengeSeed}` : `Mã đề #${challengeSeed}`}
              </span>
              <button
                type="button"
                onClick={handleExitChallenge}
                data-testid="exit-challenge-btn"
                style={{
                  minHeight: 44,
                  padding: '6px 12px',
                  borderRadius: 999,
                  border: '2px solid #231a42',
                  background: '#fff',
                  color: '#231a42',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                }}
              >
                {isEn ? 'Random round' : 'Chơi ngẫu nhiên'}
              </button>
            </div>
          ) : null}
          {challengeNotice ? (
            <p className={styles.keyboardHint} role="status" data-testid="challenge-invalid-notice">
              {challengeNotice}
            </p>
          ) : null}
          {state !== 'COMPLETED' ? (
            <>
              {state === 'PLAYING' ? (
                <>
                  <p className={styles.questionLead}>
                    {isEn
                      ? 'Can you find the exact center of the circle?'
                      : 'Bạn có thể tìm chính xác tâm hình tròn?'}
                  </p>
                  <p className={styles.keyboardHint}>
                    {isEn
                      ? 'Use Tab to focus the board, arrow keys to move 1 unit, Shift + arrows for 10 units, and Enter to confirm.'
                      : 'Dùng Tab chọn bảng chơi, phím mũi tên chỉnh 1 đơn vị, Shift + mũi tên chỉnh 10 đơn vị và Enter để xác nhận.'}
                  </p>
                </>
              ) : null}
              {recentAttempts.length > 0 ? (
                <RecentCenterAttempts attempts={recentAttempts} trend={trend} />
              ) : null}
            </>
          ) : null}
        </>
      }
    />
    {completedDetails ? (
      <CenterExpandedModal
        open={expandedOpen}
        meta={completedDetails.meta}
        formattedScore={formattedCompletedScore}
        showOverlays={uiState.showOverlays}
        onToggleOverlays={handleToggleOverlays}
        showProjectionGuides={showProjectionGuides}
        onToggleProjectionGuides={() =>
          setShowProjectionGuides((prev) => !prev)
        }
        isPerfect={session.result?.isPerfect === true}
        onClose={handleCloseExpanded}
        returnFocusRef={expandTriggerRef}
      />
    ) : null}
    </>
  );
}
