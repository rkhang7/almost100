'use client';

import type { ReactNode } from 'react';
import type {
  CancelReason,
  GameController,
  GameDefinition,
  GameEngine,
  GameEngineSnapshot,
} from '../../core/engine/index.ts';
import { formatScoreResult } from '../../core/scoring/index.ts';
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
  onGoHome,
  extraPanelContent,
}: GameShellProps) {
  const { session, best, lastSaveOutcome, rawErrorDescription, storageStatus } =
    snapshot;

  const state = session.state;
  const activePrompt =
    controller?.getActivePrompt?.(snapshot) ?? definition.description;
  const activeActionLabel = controller?.getActiveActionLabel?.(snapshot) ?? null;
  const formattedBest = best ? formatScoreResult(best) : '—';

  return (
    <div className={styles.shell} data-testid="game-shell" data-game-state={state}>
      <GameHeader onExit={onGoHome} />
      <main className={styles.main}>
        <section className={styles.stage} aria-label={definition.title}>
          <CanvasSurface
            engine={engine}
            snapshot={snapshot}
            definition={definition}
          />

          <div className={styles.panel}>
            <h2
              className={styles.title}
              style={{ background: definition.accentColor }}
            >
              {definition.title}
            </h2>

            {state === 'COMPLETED' && session.result !== null ? (
              <ResultPanel
                gameTitle={definition.title}
                result={session.result}
                best={best}
                decision={lastSaveOutcome?.decision ?? null}
                rawErrorDescription={rawErrorDescription}
                onRetry={onRetry}
                onGoHome={onGoHome}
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
                  {session.isPreparing
                    ? '•••'
                    : state === 'PLAYING'
                      ? 'Đang chơi'
                      : 'Sẵn sàng'}
                </div>

                {session.feedbackMessage ? (
                  <p
                    className={styles.feedbackText}
                    aria-live="polite"
                    data-testid="active-feedback"
                  >
                    {session.feedbackMessage}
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
                  <span>Kỷ lục cá nhân</span>
                  <strong data-testid="personal-best-value">{formattedBest}</strong>
                </div>

                <div className={styles.actions}>
                  {activeActionLabel && onActiveAction ? (
                    <button
                      type="button"
                      className={styles.primaryBtn}
                      disabled={session.isPreparing}
                      onClick={onActiveAction}
                    >
                      {activeActionLabel}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className={
                      activeActionLabel && onActiveAction
                        ? styles.secondaryBtn
                        : styles.primaryBtn
                    }
                    onClick={() => onCancel('USER_CANCELLED')}
                  >
                    Hủy lượt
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
