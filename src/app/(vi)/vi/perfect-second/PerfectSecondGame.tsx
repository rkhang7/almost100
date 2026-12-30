'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { GameShell } from '../../../../components/game/index.ts';
import {
  isEditableEventTarget,
  normalizePointerInputType,
} from '../../../../core/input/index.ts';
import {
  areResultsCanonicallyEqual,
  comparePreviousAttempt,
} from '../../../../core/results/index.ts';
import { formatMilliseconds, formatSeconds, formatTimeDeviation } from '../../../../core/scoring/index.ts';
import {
  PERFECT_SECOND_DEFINITION,
  buildPerfectSecondShareText,
  computeRecordImprovementMs,
  createPerfectSecondController,
  detectPerfectSecondExtendedTrend,
  extractPerfectSecondMetadata,
  extractValidRecentAttempts,
  formatPerfectSecondComparison,
  getPerfectSecondFeedback,
  getShareableGameUrl,
  getTimingDirection,
  type PerfectSecondController,
} from '../../../../games/perfect-second/index.ts';
import { useGameEngine } from '../../../../hooks/useGameEngine.ts';
import { useLocale } from '../../../../i18n/LocaleContext.tsx';
import { RecentAttempts } from './RecentAttempts.tsx';
import { TimerSurface } from './TimerSurface.tsx';
import { TimingDeviation } from './TimingDeviation.tsx';

export function PerfectSecondGame() {
  const locale = useLocale();
  const isEn = locale === 'en';
  const controllerRef = useRef<PerfectSecondController | null>(null);
  const ignorePointerClickRef = useRef(false);
  const ignoreKeyboardClickRef = useRef(false);
  const suppressTrailingDocumentClickRef = useRef(false);
  const clickResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressRetryClickRef = useRef<{
    x: number;
    y: number;
    atMs: number;
  } | null>(null);
  const lastStopGestureRef = useRef<{
    x: number;
    y: number;
    roundId: number;
    atMs: number;
    trailingClickPending: boolean;
    consumed: boolean;
  } | null>(null);

  const controllerFactory = useCallback(() => {
    const ctrl = createPerfectSecondController();
    controllerRef.current = ctrl;
    return ctrl;
  }, []);

  const { engine, snapshot, controller, retry, cancel } = useGameEngine({
    definition: PERFECT_SECOND_DEFINITION,
    controllerFactory,
  });

  const { session, previousBest, previousAttempt, lastSaveOutcome } = snapshot;
  const state = session.state;

  // On touch-first mobile devices, align initial READY group with touch after mount
  // without causing SSR/CSR hydration mismatch.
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

  // Reset pending pointer click suppression safely after pointerup/pointercancel
  // and block any ghost synthetic click emitted onto newly mounted Retry buttons
  // when a touch pointerdown on Stop transitions PLAYING -> COMPLETED/CANCELLED.
  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    const clearSuppression = (): void => {
      ignorePointerClickRef.current = false;
      suppressTrailingDocumentClickRef.current = false;
    };

    const handleCapturePointerDown = (): void => {
      // A brand-new pointerdown ends the previous Stop gesture's trailing click window.
      suppressTrailingDocumentClickRef.current = false;
      if (lastStopGestureRef.current) {
        lastStopGestureRef.current.trailingClickPending = false;
      }
    };

    const handleCaptureMouseDown = (event: MouseEvent): void => {
      if (!suppressTrailingDocumentClickRef.current) {
        return;
      }
      // Prevent ghost mousedown synthesized from the Stop touch tap from focusing
      // the newly mounted Retry button at identical screen coordinates.
      event.preventDefault();
    };

    const handleCaptureClick = (event: MouseEvent): void => {
      if (!suppressTrailingDocumentClickRef.current) {
        return;
      }
      clearSuppression();
      event.preventDefault();
      event.stopPropagation();
    };

    let channel: MessageChannel | null = null;
    if (typeof MessageChannel !== 'undefined') {
      channel = new MessageChannel();
      channel.port1.onmessage = () => {
        clearSuppression();
      };
    }

    const schedulePointerSuppressionReset = (): void => {
      if (
        !ignorePointerClickRef.current &&
        !suppressTrailingDocumentClickRef.current
      ) {
        return;
      }
      if (channel) {
        channel.port2.postMessage(null);
        return;
      }
      if (clickResetTimerRef.current !== null) {
        clearTimeout(clickResetTimerRef.current);
      }
      clickResetTimerRef.current = setTimeout(() => {
        clearSuppression();
        clickResetTimerRef.current = null;
      }, 0);
    };

    window.addEventListener('pointerdown', handleCapturePointerDown, true);
    window.addEventListener('mousedown', handleCaptureMouseDown, true);
    window.addEventListener('click', handleCaptureClick, true);
    window.addEventListener('pointerup', schedulePointerSuppressionReset);
    window.addEventListener('pointercancel', schedulePointerSuppressionReset);
    return () => {
      window.removeEventListener('pointerdown', handleCapturePointerDown, true);
      window.removeEventListener('mousedown', handleCaptureMouseDown, true);
      window.removeEventListener('click', handleCaptureClick, true);
      window.removeEventListener('pointerup', schedulePointerSuppressionReset);
      window.removeEventListener('pointercancel', schedulePointerSuppressionReset);
      if (channel) {
        channel.port1.onmessage = null;
        channel.port1.close();
        channel.port2.close();
      }
      if (clickResetTimerRef.current !== null) {
        clearTimeout(clickResetTimerRef.current);
        clickResetTimerRef.current = null;
      }
    };
  }, []);

  // Global keyboard gameplay handling on keydown (Space / Enter) with repeat,
  // modifier, editable-target, and focused-other-control protection.
  useEffect(() => {
    if (!engine || typeof window === 'undefined') {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== ' ' && event.key !== 'Enter') {
        return;
      }
      if (isEditableEventTarget(event.target)) {
        return;
      }

      const targetEl = event.target instanceof Element ? event.target : null;
      const interactiveEl = targetEl?.closest(
        'button, a, [role="button"], [role="link"]',
      );
      const isActionButton =
        interactiveEl instanceof HTMLElement &&
        interactiveEl.dataset.testid === 'active-action-btn';

      // Do not hijack Enter/Space when focus is on Retry, Home, Cancel, Copy, or Exit.
      if (interactiveEl && !isActionButton) {
        return;
      }

      const currentState = engine.getSnapshot().session.state;
      if (currentState !== 'READY' && currentState !== 'PLAYING') {
        return;
      }

      // Prevent Space scrolling and prevent synthetic button click on Enter/Space.
      event.preventDefault();

      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }

      if (isActionButton) {
        ignoreKeyboardClickRef.current = true;
        setTimeout(() => {
          ignoreKeyboardClickRef.current = false;
        }, 0);
      }

      controllerRef.current?.handleInputTrigger(
        engine.getRoundContext(),
        'keyboard',
      );
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [engine]);

  const handleActionPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>): void => {
      if (!event.isPrimary) {
        return;
      }
      if (event.pointerType === 'mouse' && event.button !== 0) {
        return;
      }
      if (!engine || !controllerRef.current) {
        return;
      }

      const prevSnapshot = engine.getSnapshot();
      const prevState = prevSnapshot.session.state;
      ignorePointerClickRef.current = true;
      const inputType = normalizePointerInputType(event.pointerType);
      controllerRef.current.handleInputTrigger(
        engine.getRoundContext(),
        inputType,
      );
      const nextState = engine.getSnapshot().session.state;
      if (
        prevState === 'PLAYING' &&
        (nextState === 'COMPLETED' || nextState === 'CANCELLED')
      ) {
        suppressTrailingDocumentClickRef.current = true;
        lastStopGestureRef.current = {
          x: event.clientX,
          y: event.clientY,
          roundId: prevSnapshot.session.roundId,
          atMs: performance.now(),
          trailingClickPending: true,
          consumed: false,
        };
      }
    },
    [engine],
  );

  const handleActionPointerCancel = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>): void => {
      ignorePointerClickRef.current = false;
      if (!event.isPrimary || !engine) {
        return;
      }
      if (engine.getSnapshot().session.state === 'PLAYING') {
        engine.cancel('POINTER_CANCELLED');
      }
    },
    [engine],
  );

  // Prevent rapid second touch/click at the same Stop coordinates from
  // accidentally triggering the newly mounted Retry button immediately after
  // Stop transitions PLAYING -> COMPLETED. Deliberate subsequent taps/clicks
  // are never delayed once the pointer has moved away or after a single
  // short double-tap burst window.
  useEffect(() => {
    if (typeof window === 'undefined' || !engine) {
      return;
    }
    const shouldBlockRetryBurst = (clientX: number, clientY: number, detail: number, eventTarget: EventTarget | null): boolean => {
      const stopGesture = lastStopGestureRef.current;
      if (!stopGesture || stopGesture.consumed) {
        return false;
      }
      const targetEl = eventTarget instanceof Element ? eventTarget : null;
      const isRetryTarget =
        targetEl?.closest('[data-testid="retry-btn"]') !== null;
      if (!isRetryTarget) {
        lastStopGestureRef.current = null;
        return false;
      }
      const dist = Math.hypot(clientX - stopGesture.x, clientY - stopGesture.y);
      if (detail >= 2 && dist <= 48 && engine.getSnapshot().session.state === 'COMPLETED') {
        stopGesture.consumed = true;
        return true;
      }
      if (detail < 2) {
        // Deliberate single click clears the pending double-click guard.
        lastStopGestureRef.current = null;
      }
      return false;
    };

    const handleCaptureRetryDblClick = (event: MouseEvent): void => {
      const stopGesture = lastStopGestureRef.current;
      // Consume the Stop tap's own trailing synthetic pointer click (detail >= 1)
      // at the Stop coordinates without blocking deliberate keyboard activation
      // (detail === 0). Keep the burst guard armed when detail >= 2 (multi-tap
      // burst) or while a real second gesture hasn't arrived yet.
      if (stopGesture?.trailingClickPending && event.detail >= 1) {
        const targetEl = event.target instanceof Element ? event.target : null;
        const dist = Math.hypot(event.clientX - stopGesture.x, event.clientY - stopGesture.y);
        if (dist <= 48 && targetEl?.closest('[data-testid="retry-btn"]') !== null) {
          stopGesture.trailingClickPending = false;
          event.preventDefault();
          event.stopPropagation();
          if (event.detail < 2) {
            lastStopGestureRef.current = null;
          }
          return;
        }
      }
      const pending = suppressRetryClickRef.current;
      if (pending) {
        const targetEl = event.target instanceof Element ? event.target : null;
        const isRetryTarget =
          targetEl?.closest('[data-testid="retry-btn"]') !== null;
        const dist = Math.hypot(event.clientX - pending.x, event.clientY - pending.y);
        const now = performance.now();
        suppressRetryClickRef.current = null;
        if (isRetryTarget && dist <= 48 && now - pending.atMs <= 300) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
      }
      if (shouldBlockRetryBurst(event.clientX, event.clientY, event.detail, event.target)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    const handleCaptureRetryPointerDown = (event: PointerEvent): void => {
      const stopGesture = lastStopGestureRef.current;
      if (!stopGesture || stopGesture.consumed || event.pointerType !== 'touch') {
        return;
      }
      const targetEl = event.target instanceof Element ? event.target : null;
      const isRetryTarget =
        targetEl?.closest('[data-testid="retry-btn"]') !== null;
      if (!isRetryTarget) {
        return;
      }
      const dist = Math.hypot(event.clientX - stopGesture.x, event.clientY - stopGesture.y);
      if (dist <= 48 && engine.getSnapshot().session.state === 'COMPLETED') {
        const now = performance.now();
        // Only suppress the second tap of a rapid double-tap burst at identical coordinates.
        if (now - stopGesture.atMs <= 300) {
          stopGesture.consumed = true;
          suppressTrailingDocumentClickRef.current = true;
          suppressRetryClickRef.current = {
            x: event.clientX,
            y: event.clientY,
            atMs: now,
          };
          event.preventDefault();
          event.stopPropagation();
          return;
        }
      }
      lastStopGestureRef.current = null;
    };

    window.addEventListener('pointerdown', handleCaptureRetryPointerDown, true);
    window.addEventListener('click', handleCaptureRetryDblClick, true);
    return () => {
      window.removeEventListener('pointerdown', handleCaptureRetryPointerDown, true);
      window.removeEventListener('click', handleCaptureRetryDblClick, true);
    };
  }, [engine]);

  const handleActionClick = useCallback(
    (_event: ReactMouseEvent<HTMLButtonElement>): void => {
      if (ignorePointerClickRef.current) {
        ignorePointerClickRef.current = false;
        return;
      }
      if (ignoreKeyboardClickRef.current) {
        ignoreKeyboardClickRef.current = false;
        return;
      }
      if (!engine || !controllerRef.current) {
        return;
      }
      const currentInput = engine.getSnapshot().session.inputType;
      const resolvedInput =
        currentInput === 'unknown' ? 'mouse' : currentInput;
      controllerRef.current.handleInputTrigger(
        engine.getRoundContext(),
        resolvedInput,
      );
    },
    [engine],
  );

  const handleSurfacePointerCancel = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>): void => {
      if (!event.isPrimary || !engine) {
        return;
      }
      if (engine.getSnapshot().session.state === 'PLAYING') {
        engine.cancel('POINTER_CANCELLED');
      }
    },
    [engine],
  );

  const completedTiming = useMemo(() => {
    if (state !== 'COMPLETED' || session.result === null) {
      return null;
    }
    const meta = extractPerfectSecondMetadata(session.result);
    if (meta === null) {
      return null;
    }
    return {
      deltaMs: meta.deltaMs,
      formattedElapsed: formatSeconds(meta.elapsedMs / 1000, meta.deltaMs),
      formattedDeviation: formatTimeDeviation(meta.deltaMs),
      direction: getTimingDirection(meta.deltaMs),
      feedbackText: getPerfectSecondFeedback(
        session.result.rawError,
        meta.deltaMs,
      ),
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
    const improvementMs = computeRecordImprovementMs(
      session.result,
      previousBest,
    );
    if (improvementMs === null) {
      return null;
    }
    return isEn
      ? `You were ${formatMilliseconds(improvementMs, 'en')} more accurate.`
      : `Bạn vừa chính xác hơn ${formatMilliseconds(improvementMs)}.`;
  }, [isEn, state, session.result, lastSaveOutcome, previousBest]);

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
    return formatPerfectSecondComparison(
      comparePreviousAttempt(session.result, previousAttempt),
    );
  }, [state, session.result, previousAttempt, previousBest, recordImprovementDetail]);

  const validHistoryForTrend = useMemo(() => {
    if (!engine) {
      return [];
    }
    const history = engine.getHistory();
    return extractValidRecentAttempts(history, 4);
    // Re-evaluate whenever snapshot changes (completion, input switch, retry)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, snapshot]);

  const recentAttempts = useMemo(
    () => validHistoryForTrend.slice(0, 3),
    [validHistoryForTrend],
  );

  const trend = useMemo(
    () => detectPerfectSecondExtendedTrend(validHistoryForTrend),
    [validHistoryForTrend],
  );

  const shareTextBuilder = useCallback(
    (result: NonNullable<typeof session.result>) => {
      const origin =
        typeof window !== 'undefined' ? window.location.origin : null;
      const shareUrl = getShareableGameUrl(origin);
      return buildPerfectSecondShareText(result, shareUrl);
    },
    [],
  );

  const activeStatusLabel =
    state === 'PLAYING'
      ? '•••'
      : state === 'READY'
        ? isEn
          ? '10.000 s'
          : '10,000 s'
        : undefined;

  const activeActionAriaLabel =
    state === 'PLAYING'
      ? isEn
        ? 'Stop the 10-second timer'
        : 'Dừng đồng hồ đếm 10 giây'
      : isEn
        ? 'Start counting 10 seconds'
        : 'Bắt đầu đếm 10 giây';

  return (
    <GameShell
      definition={PERFECT_SECOND_DEFINITION}
      engine={engine}
      snapshot={snapshot}
      controller={controller}
      activeStatusLabel={activeStatusLabel}
      activeActionAriaLabel={activeActionAriaLabel}
      onActiveActionPointerDown={handleActionPointerDown}
      onActiveActionPointerCancel={handleActionPointerCancel}
      onActiveActionClick={handleActionClick}
      onRetry={() => {
        lastStopGestureRef.current = null;
        suppressRetryClickRef.current = null;
        void retry();
      }}
      onCancel={(reason) => {
        cancel(reason);
      }}
      resultCopyTextBuilder={shareTextBuilder}
      resultCardDataBuilder={(result, formattedScore, feedbackText) => {
        const meta = extractPerfectSecondMetadata(result);
        return {
          gameId: PERFECT_SECOND_DEFINITION.id,
          gameTitle: PERFECT_SECOND_DEFINITION.title,
          formattedScore,
          feedbackText,
          measuredSummary: meta
            ? `${formatSeconds(meta.elapsedMs / 1000, meta.deltaMs)} · ${formatTimeDeviation(meta.deltaMs)}`
            : result.summaryText,
          accentColor: PERFECT_SECOND_DEFINITION.accentColor,
          timingDeltaMs: meta?.deltaMs ?? null,
        };
      }}
      resultShortFeedback={completedTiming?.feedbackText ?? null}
      showRawErrorDescription={false}
      resultRecordDetail={recordImprovementDetail}
      resultPreviousAttemptComparison={previousAttemptComparison}
      isPerfectCelebration={
        state === 'COMPLETED' && session.result?.isPerfect === true
      }
      resultSummaryContent={
        completedTiming ? (
          <TimingDeviation
            formattedElapsed={completedTiming.formattedElapsed}
            formattedDeviation={completedTiming.formattedDeviation}
            direction={completedTiming.direction}
            deltaMs={completedTiming.deltaMs}
          />
        ) : null
      }
      resultRecentContent={
        state === 'COMPLETED' && recentAttempts.length > 0 ? (
          <RecentAttempts attempts={recentAttempts} trend={trend} />
        ) : null
      }
      stageSlot={
        <TimerSurface
          state={state}
          formattedElapsed={completedTiming?.formattedElapsed ?? null}
          isPerfect={session.result?.isPerfect === true}
          onPointerCancel={handleSurfacePointerCancel}
        />
      }
      extraPanelContent={
        state === 'READY' && recentAttempts.length > 0 ? (
          <RecentAttempts attempts={recentAttempts} trend={trend} />
        ) : null
      }
    />
  );
}
