'use client';

import Link from 'next/link';
import { useCallback, useMemo, useState } from 'react';
import { SiteFooter, SiteHeader } from '../../../../components/site/index.ts';
import type { RecordGroup } from '../../../../core/results/index.ts';
import type { ClearOperationOutcome } from '../../../../core/storage/index.ts';
import { useAppStorage } from '../../../../hooks/useAppStorage.ts';
import {
  describeStorageStatus,
  getGamePath,
} from '../../../../lib/gameNavigation.ts';
import {
  buildPersonalRecordsViewModel,
  type RecordGroupViewModel,
} from '../../../../lib/records.ts';
import { ClearHistoryDialog } from './ClearHistoryDialog.tsx';
import { EmptyRecords } from './EmptyRecords.tsx';
import { LegacyHistorySection } from './LegacyHistorySection.tsx';
import styles from './PersonalRecords.module.css';
import { RecordGameCard } from './RecordGameCard.tsx';
import { StorageStatusBanner } from './StorageStatusBanner.tsx';

type ClearTarget =
  | { readonly kind: 'group'; readonly group: RecordGroup; readonly label: string }
  | { readonly kind: 'legacy'; readonly label: string }
  | { readonly kind: 'all'; readonly label: string };

interface ActionNotice {
  readonly kind: 'success' | 'error';
  readonly message: string;
}

export function PersonalRecords() {
  const {
    isReady,
    adapter,
    revision,
    storageStatus,
    clearGroup,
    clearLegacyHistory,
    clearAll,
    reloadFromStorage,
  } = useAppStorage();

  const [pendingClear, setPendingClear] = useState<ClearTarget | null>(null);
  const [actionNotice, setActionNotice] = useState<ActionNotice | null>(null);

  const viewModel = useMemo(() => {
    if (!isReady || !adapter) {
      return null;
    }
    return buildPersonalRecordsViewModel(adapter);
    // Recompute whenever storage revision updates
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady, adapter, revision]);

  const statusInfo = useMemo(
    () => describeStorageStatus(storageStatus),
    [storageStatus],
  );

  const handleRequestClearGroup = useCallback(
    (groupVm: RecordGroupViewModel) => {
      const gameTitle =
        viewModel?.modernGames.find(
          (g) => g.game.id === groupVm.group.gameId,
        )?.game.title ?? groupVm.group.gameId;
      setPendingClear({
        kind: 'group',
        group: groupVm.group,
        label: `${gameTitle} Â· ${groupVm.displayLabel}`,
      });
    },
    [viewModel],
  );

  const handleConfirmClear = useCallback(() => {
    if (!pendingClear) {
      return;
    }
    const target = pendingClear;
    setPendingClear(null);

    let outcome: ClearOperationOutcome | null = null;
    if (target.kind === 'group') {
      outcome = clearGroup(target.group);
    } else if (target.kind === 'legacy') {
      outcome = clearLegacyHistory();
    } else {
      outcome = clearAll();
    }

    if (!outcome || !outcome.cleared) {
      setActionNotice({
        kind: 'error',
        message: 'KhÃ´ng cÃ³ dá»¯ liá»‡u phÃ¹ há»£p Ä‘á»ƒ xÃ³a.',
      });
      return;
    }

    if (!outcome.persisted) {
      setActionNotice({
        kind: 'error',
        message:
          'KhÃ´ng thá»ƒ lÆ°u thao tÃ¡c xÃ³a xuá»‘ng bá»™ nhá»› trÃ¬nh duyá»‡t. Thay Ä‘á»•i chá»‰ cÃ³ hiá»‡u lá»±c táº¡m thá»i trong tab nÃ y.',
      });
      return;
    }

    setActionNotice({
      kind: 'success',
      message:
        target.kind === 'group'
          ? `ÄÃ£ xÃ³a lá»‹ch sá»­ cá»§a nhÃ³m ${target.label}.`
          : target.kind === 'legacy'
            ? 'ÄÃ£ xÃ³a lá»‹ch sá»­ tá»« phiÃªn báº£n cÅ© khá»i danh sÃ¡ch ká»· lá»¥c.'
            : 'ÄÃ£ xÃ³a toÃ n bá»™ lá»‹ch sá»­ vÃ  ká»· lá»¥c Ä‘Ã£ chá»n trÃªn thiáº¿t bá»‹ nÃ y.',
    });
  }, [pendingClear, clearGroup, clearLegacyHistory, clearAll]);

  const handleReload = useCallback(() => {
    reloadFromStorage();
    setActionNotice({
      kind: 'success',
      message: 'ÄÃ£ táº£i láº¡i dá»¯ liá»‡u má»›i nháº¥t tá»« bá»™ nhá»› trÃ¬nh duyá»‡t.',
    });
  }, [reloadFromStorage]);

  const includeLegacyDisclosure =
    pendingClear !== null &&
    (pendingClear.kind === 'legacy' ||
      pendingClear.kind === 'all' ||
      viewModel?.migrationInfo.status === 'completed' ||
      viewModel?.migrationInfo.status === 'cleared');

  return (
    <>
      <SiteHeader />
      <main className={styles.bestMain}>
        <div className={styles.headerRow}>
          <div className={styles.titleWrap}>
            <h1 className={styles.title}>Ká»· lá»¥c cÃ¡ nhÃ¢n</h1>
            <p className={styles.subtitle}>
              LÆ°u trá»±c tiáº¿p trÃªn thiáº¿t bá»‹ nÃ y theo tá»«ng trÃ² chÆ¡i vÃ  phÆ°Æ¡ng thá»©c
              nháº­p. LÆ°á»£t bá»‹ há»§y khÃ´ng Ä‘Æ°á»£c tÃ­nh Ä‘iá»ƒm.
            </p>
          </div>
          {viewModel?.hasAnyRecords ? (
            <button
              type="button"
              className={styles.clearAllBtn}
              data-testid="clear-all-btn"
              onClick={() =>
                setPendingClear({
                  kind: 'all',
                  label: 'toÃ n bá»™ ká»· lá»¥c vÃ  lá»‹ch sá»­ Ä‘Ã£ nháº­p',
                })
              }
            >
              XÃ³a táº¥t cáº£ dá»¯ liá»‡u
            </button>
          ) : null}
        </div>

        {!isReady || !viewModel ? (
          <section className={styles.stateCard} aria-live="polite">
            <p className={styles.emptySubtitle}>
              Äang táº£i ká»· lá»¥c trÃªn thiáº¿t bá»‹...
            </p>
          </section>
        ) : (
          <>
            <StorageStatusBanner
              storageStatus={viewModel.storageStatus}
              onReloadFromStorage={handleReload}
            />

            {actionNotice ? (
              <div
                role="status"
                aria-live="polite"
                data-testid="records-action-notice"
                className={
                  actionNotice.kind === 'error'
                    ? `${styles.feedbackBanner} ${styles.feedbackBannerError}`
                    : styles.feedbackBanner
                }
              >
                {actionNotice.message}
              </div>
            ) : null}

            {!viewModel.hasAnyRecords ? (
              <EmptyRecords isTemporaryStorage={statusInfo.isTemporary} />
            ) : (
              <>
                {viewModel.modernGames.length > 0 ? (
                  <div className={styles.gamesColumn}>
                    {viewModel.modernGames.map((gameVm) => (
                      <RecordGameCard
                        key={gameVm.game.id}
                        gameVm={gameVm}
                        onRequestClearGroup={handleRequestClearGroup}
                      />
                    ))}
                  </div>
                ) : (
                  <EmptyRecords isTemporaryStorage={statusInfo.isTemporary} />
                )}

                {viewModel.modernGames.length > 0 &&
                viewModel.unplayedGames.length > 0 ? (
                  <section
                    className={styles.unplayedCard}
                    aria-label="CÃ¡c thá»­ thÃ¡ch chÆ°a cÃ³ ká»· lá»¥c má»›i"
                  >
                    <h2 className={styles.unplayedTitle}>
                      Thá»­ thÃ¡ch chÆ°a cÃ³ ká»· lá»¥c má»›i
                    </h2>
                    <div className={styles.unplayedLinks}>
                      {viewModel.unplayedGames.map((game) => (
                        <Link
                          key={game.id}
                          href={getGamePath(game.slug)}
                          prefetch={false}
                          className={styles.secondaryBtn}
                        >
                          ChÆ¡i {game.title}
                        </Link>
                      ))}
                    </div>
                  </section>
                ) : null}

                <LegacyHistorySection
                  legacyGames={viewModel.legacyGames}
                  onRequestClearLegacy={() =>
                    setPendingClear({
                      kind: 'legacy',
                      label: 'lá»‹ch sá»­ tá»« phiÃªn báº£n cÅ©',
                    })
                  }
                />
              </>
            )}
          </>
        )}
      </main>
      <ClearHistoryDialog
        open={pendingClear !== null}
        targetLabel={pendingClear?.label ?? ''}
        includeLegacyDisclosure={includeLegacyDisclosure}
        onCancel={() => setPendingClear(null)}
        onConfirm={handleConfirmClear}
      />
      <SiteFooter />
    </>
  );
}
