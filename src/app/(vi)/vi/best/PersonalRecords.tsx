'use client';

import Link from 'next/link';
import { useCallback, useMemo, useState } from 'react';
import { SiteFooter, SiteHeader } from '../../../../components/site/index.ts';
import type { RecordGroup } from '../../../../core/results/index.ts';
import type { ClearOperationOutcome } from '../../../../core/storage/index.ts';
import { useAppStorage } from '../../../../hooks/useAppStorage.ts';
import { getLocalizedHomePath } from '../../../../i18n/index.ts';
import { useDictionary, useLocale } from '../../../../i18n/LocaleContext.tsx';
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
  const locale = useLocale();
  const dict = useDictionary();
  const isEn = locale === 'en';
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
        label: `${gameTitle} · ${groupVm.displayLabel}`,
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
        message: isEn
          ? 'No matching data to clear.'
          : 'Không có dữ liệu phù hợp để xóa.',
      });
      return;
    }

    if (!outcome.persisted) {
      setActionNotice({
        kind: 'error',
        message: isEn
          ? 'Could not save the deletion to browser storage. Changes apply only temporarily in this tab.'
          : 'Không thể lưu thao tác xóa xuống bộ nhớ trình duyệt. Thay đổi chỉ có hiệu lực tạm thời trong tab này.',
      });
      return;
    }

    setActionNotice({
      kind: 'success',
      message: isEn
        ? target.kind === 'group'
          ? `Cleared history for ${target.label}.`
          : target.kind === 'legacy'
            ? 'Cleared legacy version history from the records list.'
            : 'Cleared all selected history and records on this device.'
        : target.kind === 'group'
          ? `Đã xóa lịch sử của nhóm ${target.label}.`
          : target.kind === 'legacy'
            ? 'Đã xóa lịch sử từ phiên bản cũ khỏi danh sách kỷ lục.'
            : 'Đã xóa toàn bộ lịch sử và kỷ lục đã chọn trên thiết bị này.',
    });
  }, [isEn, pendingClear, clearGroup, clearLegacyHistory, clearAll]);

  const handleReload = useCallback(() => {
    reloadFromStorage();
    setActionNotice({
      kind: 'success',
      message: isEn
        ? 'Reloaded latest data from browser storage.'
        : 'Đã tải lại dữ liệu mới nhất từ bộ nhớ trình duyệt.',
    });
  }, [isEn, reloadFromStorage]);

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
            <h1 className={styles.title}>{dict.records.title}</h1>
            <p className={styles.subtitle}>{dict.records.lead}</p>
          </div>
          {viewModel?.hasAnyRecords ? (
            <button
              type="button"
              className={styles.clearAllBtn}
              data-testid="clear-all-btn"
              onClick={() =>
                setPendingClear({
                  kind: 'all',
                  label: isEn
                    ? 'all records and history'
                    : 'toàn bộ kỷ lục và lịch sử đã nhập',
                })
              }
            >
              {dict.records.clearAll}
            </button>
          ) : null}
        </div>

        {!isReady || !viewModel ? (
          <section className={styles.stateCard} aria-live="polite">
            <p className={styles.emptySubtitle}>
              {isEn
                ? 'Loading records on this device...'
                : 'Đang tải kỷ lục trên thiết bị...'}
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
                    aria-label={
                      isEn
                        ? 'Challenges without records yet'
                        : 'Các thử thách chưa có kỷ lục mới'
                    }
                  >
                    <h2 className={styles.unplayedTitle}>
                      {isEn
                        ? 'Challenges without records yet'
                        : 'Thử thách chưa có kỷ lục mới'}
                    </h2>
                    <div className={styles.unplayedLinks}>
                      {viewModel.unplayedGames.map((game) => {
                        const gameTitle = dict.games[game.id]?.title ?? game.title;
                        return (
                          <Link
                            key={game.id}
                            href={locale === 'en' ? `/en/${game.slug}/` : getGamePath(game.slug)}
                            prefetch={false}
                            className={styles.secondaryBtn}
                          >
                            {isEn ? `Play ${gameTitle}` : `Chơi ${gameTitle}`}
                          </Link>
                        );
                      })}
                    </div>
                  </section>
                ) : null}

                <LegacyHistorySection
                  legacyGames={viewModel.legacyGames}
                  onRequestClearLegacy={() =>
                    setPendingClear({
                      kind: 'legacy',
                      label: isEn
                        ? 'legacy version history'
                        : 'lịch sử từ phiên bản cũ',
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
