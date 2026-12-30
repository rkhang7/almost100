'use client';

import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from 'react';
import type {
  CancelReason,
  GameController,
  GameDefinition,
  GameEngine,
  GameEngineSnapshot,
} from '../../core/engine/index.ts';
import type {
  ComparisonMessage,
  GameResult,
} from '../../core/results/index.ts';
import { formatScoreResult } from '../../core/scoring/index.ts';
import { useDictionary, useLocale } from '../../i18n/LocaleContext.tsx';
import { getNextGame } from '../../lib/gameNavigation.ts';
import { CanvasSurface } from './CanvasSurface.tsx';
import { CancelledPanel } from './CancelledPanel.tsx';
import { GameHeader } from './GameHeader.tsx';
import styles from './GameShell.module.css';
import { ResultPanel } from './ResultPanel.tsx';
import { StorageNotice } from './StorageNotice.tsx';

export interface GameShellProps {
  readonly definition: GameDefinition;
  readonly engine: GameEngine | null;
  readonly snapshot: GameEngineSnapshot;
  readonly controller: GameController | null;
  readonly onRetry: () => void;
  readonly onCancel: (reason?: CancelReason) => void;
  readonly onActiveAction?: () => void;
  readonly onActiveActionPointerDown?: (
    event: ReactPointerEvent<HTMLButtonElement>,
  ) => void;
  readonly onActiveActionPointerCancel?: (
    event: ReactPointerEvent<HTMLButtonElement>,
  ) => void;
  readonly onActiveActionClick?: (
    event: ReactMouseEvent<HTMLButtonElement>,
  ) => void;
  readonly activeActionAriaLabel?: string;
  readonly activeStatusLabel?: string;
  readonly activeFeedbackMessage?: string | null;
  readonly stageSlot?: ReactNode;
  readonly resultCopyTextBuilder?: (
    result: GameResult,
    formattedScore: string,
  ) => string;
  readonly resultCopyButtonLabel?: string;
  readonly resultShortFeedback?: string | null;
  readonly showRawErrorDescription?: boolean;
  readonly resultRecordDetail?: string | null;
  readonly resultPreviousAttemptComparison?: ComparisonMessage | null;
  readonly resultSummaryContent?: ReactNode;
  readonly resultDetailsContent?: ReactNode;
  readonly resultRecentContent?: ReactNode;
  readonly resultExtraContent?: ReactNode;
  readonly isPerfectCelebration?: boolean;
  readonly nonPersistentNotice?: string | null;
  readonly resultCardDataBuilder?: import('./ResultPanel.tsx').ResultPanelProps['cardDataBuilder'];
  readonly onGoHome?: () => void;
  readonly extraPanelContent?: ReactNode;
}

export function GameShell({
  definition,
  engine,
  snapshot,
  controller,
  onRetry,
  onCancel,
  onActiveAction,
  onActiveActionPointerDown,
  onActiveActionPointerCancel,
  onActiveActionClick,
  activeActionAriaLabel,
  activeStatusLabel,
  activeFeedbackMessage,
  stageSlot,
  resultCopyTextBuilder,
  resultCopyButtonLabel,
  resultShortFeedback,
  showRawErrorDescription,
  resultRecordDetail,
  resultPreviousAttemptComparison,
  resultSummaryContent,
  resultDetailsContent,
  resultRecentContent,
  resultExtraContent,
  isPerfectCelebration,
  nonPersistentNotice,
  resultCardDataBuilder,
  onGoHome,
  extraPanelContent,
}: GameShellProps) {
  const { session, best, lastSaveOutcome, rawErrorDescription, storageStatus } =
    snapshot;

  const locale = useLocale();
  const dict = useDictionary();
  const gameText = dict.games[definition.id];
  const displayTitle = gameText?.title ?? definition.title;
  const displayDescription = gameText?.shortDescription ?? definition.description;

  const state = session.state;
  const nextGame = getNextGame(definition.id);
  const activePrompt =
    controller?.getActivePrompt?.(snapshot) ?? displayDescription;
  const activeActionLabel = controller?.getActiveActionLabel?.(snapshot) ?? null;
  const formattedBest = best ? formatScoreResult(best, { locale }) : '—';
  const hasActiveActionHandler = Boolean(
    onActiveAction || onActiveActionClick || onActiveActionPointerDown,
  );
  const resolvedStatusLabel = session.isPreparing
    ? dict.gameShell.preparing
    : activeStatusLabel ?? (state === 'PLAYING' ? dict.gameShell.playing : dict.gameShell.ready);

  return (
    <div className={styles.shell} data-testid="game-shell" data-game-state={state}>
      <GameHeader onExit={onGoHome} />
      <main id="main-content" className={styles.main}>
        <section className={styles.stage} aria-label={displayTitle}>
          {stageSlot ?? (
            <CanvasSurface
              engine={engine}
              snapshot={snapshot}
              definition={definition}
            />
          )}

          <div className={styles.panel}>
            <h1
              className={styles.title}
              style={{ background: definition.accentColor }}
            >
              {displayTitle}
            </h1>

            {state === 'COMPLETED' && session.result !== null ? (
              <ResultPanel
                gameTitle={displayTitle}
                result={session.result}
                best={best}
                decision={lastSaveOutcome?.decision ?? null}
                rawErrorDescription={rawErrorDescription}
                onRetry={onRetry}
                onGoHome={onGoHome}
                copyTextBuilder={resultCopyTextBuilder}
                copyButtonLabel={resultCopyButtonLabel}
                shortFeedback={resultShortFeedback}
                nextGame={nextGame}
                showRawErrorDescription={showRawErrorDescription}
                recordDetail={resultRecordDetail}
                previousAttemptComparison={resultPreviousAttemptComparison}
                summaryContent={resultSummaryContent}
                detailsContent={resultDetailsContent}
                recentContent={resultRecentContent}
                extraContent={resultExtraContent}
                isPerfectCelebration={isPerfectCelebration}
                nonPersistentNotice={nonPersistentNotice}
                cardDataBuilder={resultCardDataBuilder}
              />
            ) : state === 'CANCELLED' ? (
              <CancelledPanel
                cancelReason={session.cancelReason}
                onRetry={onRetry}
                onGoHome={onGoHome}
              />
            ) : (
              <>
                <div className={styles.score} data-testid="active-status-label">
                  {resolvedStatusLabel}
                </div>

                {(activeFeedbackMessage ?? session.feedbackMessage) ? (
                  <p
                    className={styles.feedbackText}
                    aria-live="polite"
                    data-testid="active-feedback"
                  >
                    {activeFeedbackMessage ?? session.feedbackMessage}
                  </p>
                ) : null}

                {session.preparationError ? (
                  <p className={styles.feedbackText} role="alert">
                    {session.preparationError}
                  </p>
                ) : null}

                <p className={styles.detail} aria-live="polite" data-testid="active-prompt">
                  {activePrompt}
                </p>

                <div className={styles.best} data-testid="personal-best-row">
                  <span>{dict.gameShell.personalBest}</span>
                  <strong data-testid="personal-best-value">{formattedBest}</strong>
                </div>

                <div className={styles.actions}>
                  {activeActionLabel && hasActiveActionHandler ? (
                    <button
                      type="button"
                      className={styles.primaryBtn}
                      disabled={session.isPreparing}
                      data-testid="active-action-btn"
                      aria-label={activeActionAriaLabel}
                      onPointerDown={onActiveActionPointerDown}
                      onPointerCancel={onActiveActionPointerCancel}
                      onClick={onActiveActionClick ?? onActiveAction}
                    >
                      {activeActionLabel}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    data-testid="cancel-round-btn"
                    onClick={() => onCancel('USER_CANCELLED')}
                  >
                    {dict.gameShell.cancelRound}
                  </button>
                </div>
              </>
            )}

            <StorageNotice
              storageStatus={storageStatus}
              lastSaveOutcome={lastSaveOutcome}
            />

            {extraPanelContent}
          </div>
        </section>
      </main>
    </div>
  );
}
