import type { GameDefinition } from '../core/engine/index.ts';
import {
  areResultsComparable,
  type GameResult,
  type RecordGroup,
} from '../core/results/index.ts';
import {
  formatMilliseconds,
  formatScore,
  formatScoreResult,
  formatSeconds,
  formatTimeDeviation,
} from '../core/scoring/index.ts';
import {
  isLegacyGameId,
  type LegacyGameId,
  type LegacyMigrationInfo,
  type LegacyScoreRecord,
  type StorageAdapter,
  type StorageStatus,
} from '../core/storage/index.ts';
import {
  extractFindCenterMetadata,
  formatAxisDeviation,
  formatGridDistance,
} from '../games/find-center/rules.ts';
import { formatCircleUnits } from '../games/perfect-circle/feedback.ts';
import { extractPerfectCircleMetadata } from '../games/perfect-circle/rules.ts';
import { extractPerfectSecondMetadata } from '../games/perfect-second/rules.ts';
import { listGames } from '../games/registry.ts';
import {
  buildGroupDisplayLabel,
  formatDifficultyLabel,
  formatInputTypeLabel,
} from './gameNavigation.ts';

export interface RecordMetricItem {
  readonly label: string;
  readonly value: string;
}

export interface FormattedRecordDetails {
  readonly formattedScore: string;
  readonly primaryErrorLabel: string;
  readonly primaryErrorValue: string;
  readonly details: readonly RecordMetricItem[];
  readonly hasVerifiedMetadata: boolean;
}

export interface RecordAttemptEntry {
  readonly result: GameResult;
  readonly playedAtFormatted: string;
  readonly details: FormattedRecordDetails;
  readonly isCurrentBest: boolean;
}

export interface RecordGroupViewModel {
  readonly key: string;
  readonly group: RecordGroup;
  readonly displayLabel: string;
  readonly inputLabel: string;
  readonly difficultyLabel: string;
  readonly best: RecordAttemptEntry | null;
  readonly history: readonly RecordAttemptEntry[];
  readonly bestOutsideRecentHistory: boolean;
}

export interface RecordGameViewModel {
  readonly game: GameDefinition;
  readonly groups: readonly RecordGroupViewModel[];
}

export interface LegacyAttemptViewModel {
  readonly scoreRecord: LegacyScoreRecord;
  readonly formattedScore: string;
  readonly isUnverifiedPerfect: boolean;
}

export interface LegacyGameViewModel {
  readonly game: GameDefinition;
  readonly gameId: LegacyGameId;
  readonly best: LegacyAttemptViewModel | null;
  readonly history: readonly LegacyAttemptViewModel[];
}

export interface PersonalRecordsViewModel {
  readonly modernGames: readonly RecordGameViewModel[];
  readonly unplayedGames: readonly GameDefinition[];
  readonly legacyGames: readonly LegacyGameViewModel[];
  readonly migrationInfo: LegacyMigrationInfo;
  readonly storageStatus: StorageStatus;
  readonly hasAnyRecords: boolean;
}

const localDateTimeFormatter = new Intl.DateTimeFormat('vi-VN', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

export function buildRecordGroupKey(group: RecordGroup): string {
  return JSON.stringify([
    group.gameId,
    group.rulesVersion,
    group.scoringVersion,
    group.difficulty,
    group.inputType,
    group.unit,
  ]);
}

export function formatPlayedAtLocal(playedAtIso: string): string {
  if (typeof playedAtIso !== 'string' || playedAtIso.trim().length === 0) {
    return 'Không rõ thời gian';
  }
  const parsed = Date.parse(playedAtIso);
  if (!Number.isFinite(parsed)) {
    return 'Không rõ thời gian';
  }
  try {
    return localDateTimeFormatter.format(new Date(parsed));
  } catch {
    return 'Không rõ thời gian';
  }
}

export function extractRecordDisplayDetails(
  result: GameResult,
): FormattedRecordDetails {
  const formattedScore = formatScoreResult(result);

  if (result.gameId === 'perfect-circle') {
    const meta = extractPerfectCircleMetadata(result);
    if (meta !== null) {
      const deviationDirection =
        meta.maxDeviation === 0
          ? '0 đơn vị'
          : `${formatCircleUnits(meta.maxDeviation)} đơn vị (${meta.signedMaxDeviation >= 0 ? 'lệch ra ngoài' : 'lệch vào trong'})`;
      return {
        formattedScore,
        primaryErrorLabel: 'Sai số tổng hợp',
        primaryErrorValue: `${formatCircleUnits(result.rawError)} đơn vị`,
        details: [
          {
            label: 'Độ lệch bán kính (RMS)',
            value: `${formatCircleUnits(meta.rmsError)} đơn vị`,
          },
          {
            label: 'Khe hở hai đầu',
            value: `${formatCircleUnits(meta.closureGap)} đơn vị`,
          },
          {
            label: 'Bán kính mục tiêu',
            value: `${formatCircleUnits(meta.radius)} đơn vị`,
          },
          {
            label: 'Độ lệch lớn nhất',
            value: deviationDirection,
          },
        ],
        hasVerifiedMetadata: true,
      };
    }

    return {
      formattedScore,
      primaryErrorLabel: 'Sai số tổng hợp',
      primaryErrorValue: `${formatCircleUnits(result.rawError)} đơn vị`,
      details: [
        {
          label: 'Mốc chuẩn hóa',
          value: `${formatCircleUnits(result.scale)} đơn vị`,
        },
      ],
      hasVerifiedMetadata: false,
    };
  }

  if (result.gameId === 'find-center') {
    const meta = extractFindCenterMetadata(result);
    if (meta !== null) {
      const axis = formatAxisDeviation(meta.dx, meta.dy);
      return {
        formattedScore,
        primaryErrorLabel: 'Khoảng cách sai số',
        primaryErrorValue: `${formatGridDistance(result.rawError)} đơn vị`,
        details: [
          {
            label: 'Bán kính hình tròn',
            value: `${meta.radius} đơn vị`,
          },
          {
            label: 'Hướng lệch',
            value: axis.summaryDirection,
          },
          {
            label: 'Lệch ngang',
            value: axis.horizontalText,
          },
          {
            label: 'Lệch dọc',
            value: axis.verticalText,
          },
        ],
        hasVerifiedMetadata: true,
      };
    }

    return {
      formattedScore,
      primaryErrorLabel: 'Khoảng cách sai số',
      primaryErrorValue: `${formatGridDistance(result.rawError)} đơn vị`,
      details: [
        {
          label: 'Bán kính chuẩn hóa',
          value: `${formatGridDistance(result.scale)} đơn vị`,
        },
      ],
      hasVerifiedMetadata: false,
    };
  }

  if (result.gameId === 'perfect-second') {
    const meta = extractPerfectSecondMetadata(result);
    if (meta !== null) {
      return {
        formattedScore,
        primaryErrorLabel: 'Sai số thời gian',
        primaryErrorValue: formatMilliseconds(result.rawError),
        details: [
          {
            label: 'Thời gian đo',
            value: formatSeconds(meta.elapsedMs / 1000, meta.deltaMs),
          },
          {
            label: 'Độ lệch có dấu',
            value: formatTimeDeviation(meta.deltaMs),
          },
        ],
        hasVerifiedMetadata: true,
      };
    }

    return {
      formattedScore,
      primaryErrorLabel: 'Sai số thời gian',
      primaryErrorValue: formatMilliseconds(result.rawError),
      details: [],
      hasVerifiedMetadata: false,
    };
  }

  return {
    formattedScore,
    primaryErrorLabel: 'Sai số đo được',
    primaryErrorValue: `${result.rawError} ${result.unit}`,
    details: [],
    hasVerifiedMetadata: false,
  };
}

function isSameStoredAttempt(a: GameResult, b: GameResult | null): boolean {
  if (b === null || !areResultsComparable(a, b)) {
    return false;
  }
  return (
    a.playedAt === b.playedAt &&
    a.rawError === b.rawError &&
    a.scale === b.scale &&
    a.seed === b.seed
  );
}

function toRecordAttemptEntry(
  result: GameResult,
  best: GameResult | null,
): RecordAttemptEntry {
  return {
    result,
    playedAtFormatted: formatPlayedAtLocal(result.playedAt),
    details: extractRecordDisplayDetails(result),
    isCurrentBest: isSameStoredAttempt(result, best),
  };
}

function toLegacyAttemptViewModel(
  record: LegacyScoreRecord,
): LegacyAttemptViewModel {
  return {
    scoreRecord: record,
    formattedScore: formatScore(record.score),
    isUnverifiedPerfect: record.score === 100,
  };
}

export function buildPersonalRecordsViewModel(
  adapter: StorageAdapter,
): PersonalRecordsViewModel {
  const games = listGames();
  const allGroups = adapter.getGroups();
  const migrationInfo = adapter.getMigrationStatus();
  const storageStatus = adapter.getStorageStatus();

  const modernGames: RecordGameViewModel[] = [];
  const unplayedGames: GameDefinition[] = [];
  const legacyGames: LegacyGameViewModel[] = [];

  for (const game of games) {
    const groupsForGame = allGroups.filter((group) => group.gameId === game.id);
    const sortedGroups = [...groupsForGame].sort((a, b) => {
      const idxA = game.supportedInputTypes.indexOf(a.inputType);
      const idxB = game.supportedInputTypes.indexOf(b.inputType);
      const orderA = idxA === -1 ? 99 : idxA;
      const orderB = idxB === -1 ? 99 : idxB;
      if (orderA !== orderB) {
        return orderA - orderB;
      }
      if (a.difficulty !== b.difficulty) {
        return a.difficulty.localeCompare(b.difficulty);
      }
      return a.rulesVersion - b.rulesVersion;
    });

    const groupViewModels: RecordGroupViewModel[] = [];
    for (const group of sortedGroups) {
      const history = adapter.getHistory(group);
      const best = adapter.getBest(group);
      if (history.length === 0 && best === null) {
        continue;
      }

      const bestEntry = best ? toRecordAttemptEntry(best, best) : null;
      const historyEntries = history.map((entry) =>
        toRecordAttemptEntry(entry, best),
      );
      const bestOutsideRecentHistory =
        best !== null && !history.some((entry) => isSameStoredAttempt(entry, best));

      groupViewModels.push({
        key: buildRecordGroupKey(group),
        group,
        displayLabel: buildGroupDisplayLabel(group, sortedGroups),
        inputLabel: formatInputTypeLabel(group.inputType),
        difficultyLabel: formatDifficultyLabel(group.difficulty),
        best: bestEntry,
        history: historyEntries,
        bestOutsideRecentHistory,
      });
    }

    if (groupViewModels.length > 0) {
      modernGames.push({
        game,
        groups: groupViewModels,
      });
    } else {
      unplayedGames.push(game);
    }

    if (migrationInfo.status === 'completed' && isLegacyGameId(game.id)) {
      const legacyBest = adapter.getLegacyBest(game.id);
      const legacyHistory = adapter.getLegacyHistory(game.id);
      if (legacyBest !== null || legacyHistory.length > 0) {
        legacyGames.push({
          game,
          gameId: game.id,
          best: legacyBest ? toLegacyAttemptViewModel(legacyBest) : null,
          history: legacyHistory.map(toLegacyAttemptViewModel),
        });
      }
    }
  }

  return {
    modernGames,
    unplayedGames,
    legacyGames,
    migrationInfo,
    storageStatus,
    hasAnyRecords: modernGames.length > 0 || legacyGames.length > 0,
  };
}
