'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { GameDefinition } from '../../core/engine/index.ts';
import type {
  ComparisonMessage,
  GameResult,
  RecordDecision,
} from '../../core/results/index.ts';
import { formatScoreResult } from '../../core/scoring/index.ts';
import { useDictionary, useLocale } from '../../i18n/LocaleContext.tsx';
import type { ResultCardData } from '../../lib/resultCardCanvas.ts';
import { shareViaNativeApi } from '../../lib/shareResult.ts';
import { GameNavigation } from '../site/GameNavigation.tsx';
import styles from './GameShell.module.css';
import { PerfectConfetti } from './PerfectConfetti.tsx';
import { ResultActions, type ResultCopyState } from './ResultActions.tsx';
import { ResultCardModal } from './ResultCardModal.tsx';
import { ResultDetails } from './ResultDetails.tsx';
import { ResultScore } from './ResultScore.tsx';
import { ResultSummary } from './ResultSummary.tsx';
import {
  buildResultAnimationKey,
  resolveResultAnimationTier,
} from './resultAnimations.ts';

export interface ResultPanelProps {
  readonly gameTitle: string;
  readonly result: GameResult;
  readonly best: GameResult | null;
  readonly decision: RecordDecision | null;
  readonly rawErrorDescription: string | null;
  readonly showRawErrorDescription?: boolean;
  readonly copyButtonLabel?: string;
  readonly shortFeedback?: string | null;
  readonly nextGame?: GameDefinition | null;
  readonly onRetry: () => void;
  readonly onGoHome?: () => void;
  readonly copyTextBuilder?: (result: GameResult, formattedScore: string) => string;
  readonly recordDetail?: string | null;
  readonly previousAttemptComparison?: ComparisonMessage | null;
  readonly summaryContent?: ReactNode;
  readonly detailsContent?: ReactNode;
  readonly recentContent?: ReactNode;
  readonly extraContent?: ReactNode;
  readonly isPerfectCelebration?: boolean;
  readonly nonPersistentNotice?: string | null;
  readonly cardDataBuilder?: (
    result: GameResult,
    formattedScore: string,
    feedbackText: string,
  ) => ResultCardData;
}

function defaultShareText(
  gameTitle: string,
  formattedScore: string,
  summaryText: string,
  challengePrompt: string,
): string {
  return `Almost100 · ${gameTitle} · ${formattedScore} (${summaryText}) — ${challengePrompt}`;
}

export function ResultPanel({
  gameTitle,
  result,
  best,
  decision,
  rawErrorDescription,
  showRawErrorDescription = true,
  copyButtonLabel,
  shortFeedback,
  nextGame = null,
  onRetry,
  onGoHome,
  copyTextBuilder,
  recordDetail,
  previousAttemptComparison = null,
  summaryContent,
  detailsContent,
  recentContent,
  extraContent,
  isPerfectCelebration = false,
  nonPersistentNotice = null,
  cardDataBuilder,
}: ResultPanelProps) {
  const locale = useLocale();
  const dict = useDictionary();
  const resolvedCopyButtonLabel = copyButtonLabel ?? dict.gameShell.copyResult;
  const [copyState, setCopyState] = useState<ResultCopyState>('idle');
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const cardTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setCopyState('idle');
    setCardModalOpen(false);
  }, [result]);

  const formattedScore = formatScoreResult(result, { locale });
  const displayedBest = best ? formatScoreResult(best, { locale }) : formattedScore;
  const feedbackText = shortFeedback ?? result.summaryText;
  const shareText = copyTextBuilder
    ? copyTextBuilder(result, formattedScore)
    : defaultShareText(
        gameTitle,
        formattedScore,
        result.summaryText,
        dict.share.challengePrompt,
      );

  const animationKey = buildResultAnimationKey(result);
  const animationTier = resolveResultAnimationTier(result, formattedScore, decision);

  const isFirstRecord = decision?.reason === 'first-record';
  const isImprovedRecord = decision?.reason === 'improved';
  const isEqualRecord = decision?.reason === 'equal';

  const cardData = useMemo<ResultCardData>(() => {
    if (cardDataBuilder) {
      return cardDataBuilder(result, formattedScore, feedbackText);
    }
    return {
      gameId: result.gameId,
      gameTitle,
      formattedScore,
      feedbackText,
      measuredSummary: rawErrorDescription ?? result.summaryText,
    };
  }, [cardDataBuilder, result, formattedScore, feedbackText, gameTitle, rawErrorDescription]);

  const handleCopy = async (): Promise<void> => {
    if (copyState === 'copying') {
      return;
    }
    setCopyState('copying');

    // Try Web Share API first if available (only on supported browsers/devices).
    const nativeOutcome = await shareViaNativeApi({
      title: `Almost100 — ${gameTitle}`,
      text: shareText,
    });
    if (nativeOutcome === 'shared') {
      setCopyState('copied');
      return;
    }
    if (nativeOutcome === 'cancelled') {
      setCopyState('idle');
      return;
    }

    try {
      if (
        typeof navigator === 'undefined' ||
        !navigator.clipboard ||
        typeof navigator.clipboard.writeText !== 'function'
      ) {
        setCopyState('failed');
        return;
      }
      await navigator.clipboard.writeText(shareText);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
  };

  const resolvedSummary =
    summaryContent ??
    (showRawErrorDescription && rawErrorDescription ? (
      <p className={styles.rawErrorText} data-testid="raw-error-description">
        {rawErrorDescription}
      </p>
    ) : null);

  const resolvedDetails = detailsContent ?? extraContent ?? null;

  return (
    <div className={styles.resultRoot} data-testid="result-panel">
      {animationTier === 'perfect' ? (
        <PerfectConfetti activeKey={animationKey} />
      ) : null}

      {/* B. Main percentage score & C. Short feedback */}
      <ResultScore
        key={animationKey}
        formattedScore={formattedScore}
        feedbackText={feedbackText}
        animationTier={animationTier}
      />

      {/* D. Compact game-specific error summary (before actions) */}
      {resolvedSummary ? <ResultSummary>{resolvedSummary}</ResultSummary> : null}

      {/* E. Personal best information */}
      {nonPersistentNotice ? (
        <div className={styles.recordBlock} data-testid="non-persistent-notice">
          <p className={styles.recordDetail}>{nonPersistentNotice}</p>
        </div>
      ) : (
      <div className={styles.recordBlock}>
        <div className={styles.recordRow} data-testid="record-indication">
          {isPerfectCelebration && result.isPerfect ? (
            <div
              className={`${styles.recordBadge} ${styles.recordBadgePerfect}`}
              data-testid="perfect-celebration"
            >
              {locale === 'en' ? 'Perfect 100.00%!' : 'Hoàn hảo 100,00%!'}
            </div>
          ) : null}

          {isFirstRecord ? (
            <div
              className={styles.recordBadge}
              data-testid="record-status"
              data-record-reason="first-record"
            >
              {dict.gameShell.firstRecord}
            </div>
          ) : null}

          {isImprovedRecord ? (
            <div
              className={`${styles.recordBadge} ${styles.recordBadgeNew}`}
              data-testid="record-status"
              data-record-reason="improved"
            >
              {dict.gameShell.newRecord}
            </div>
          ) : null}

          {isEqualRecord ? (
            <div
              className={`${styles.recordBadge} ${styles.recordBadgeEqual}`}
              data-testid="record-status"
              data-record-reason="equal"
            >
              {dict.gameShell.tiedRecord}
            </div>
          ) : null}

          <div className={styles.bestCompact} data-testid="personal-best-row">
            <span>{dict.gameShell.personalBest}</span>
            <strong data-testid="personal-best-value">{displayedBest}</strong>
          </div>
        </div>

        {recordDetail ? (
          <p className={styles.recordDetail} data-testid="record-improvement">
            {recordDetail}
          </p>
        ) : null}

        {previousAttemptComparison ? (
          <p
            className={`${styles.comparisonLine} ${
              previousAttemptComparison.state === 'IMPROVED'
                ? styles.comparisonImproved
                : previousAttemptComparison.state === 'REGRESSED'
                  ? styles.comparisonRegressed
                  : styles.comparisonUnchanged
            }`}
            data-testid="previous-attempt-comparison"
            data-comparison-state={previousAttemptComparison.state}
          >
            <span className={styles.comparisonSymbol} aria-hidden="true">
              {previousAttemptComparison.symbol}
            </span>{' '}
            <span>{previousAttemptComparison.text}</span>
          </p>
        ) : null}
      </div>
      )}

      {/* F. Primary and secondary actions */}
      <ResultActions
        onRetry={onRetry}
        onCopy={() => {
          void handleCopy();
        }}
        copyState={copyState}
        copyButtonLabel={resolvedCopyButtonLabel}
        shareText={shareText}
        onOpenCard={() => setCardModalOpen(true)}
        cardTriggerRef={cardTriggerRef}
      />

      {/* G. Expandable detailed analysis */}
      {resolvedDetails ? <ResultDetails>{resolvedDetails}</ResultDetails> : null}

      {/* H. Recent attempt history */}
      {recentContent}

      {/* I. Lower-priority secondary navigation */}
      <nav
        className={styles.secondaryNav}
        aria-label={locale === 'en' ? 'Result navigation' : 'Điều hướng kết quả'}
        data-testid="result-secondary-nav"
      >
        {onGoHome ? (
          <button
            type="button"
            className={styles.subtleNavBtn}
            onClick={onGoHome}
          >
            {dict.nav.home}
          </button>
        ) : (
          <Link href={locale === 'en' ? '/en/' : '/'} prefetch={false} className={styles.subtleNavBtn}>
            {dict.nav.home}
          </Link>
        )}
        <GameNavigation nextGame={nextGame} />
      </nav>

      <ResultCardModal
        open={cardModalOpen}
        cardData={cardData}
        onClose={() => setCardModalOpen(false)}
        returnFocusRef={cardTriggerRef}
      />
    </div>
  );
}
