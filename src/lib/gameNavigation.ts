import type { GameDefinition } from '../core/engine/index.ts';
import type { InputType, RecordGroup } from '../core/results/index.ts';
import { formatScore, formatScoreResult } from '../core/scoring/index.ts';
import {
  isLegacyGameId,
  type StorageAdapter,
  type StorageStatus,
} from '../core/storage/index.ts';
import { getGameById, listGames } from '../games/registry.ts';

export const INPUT_TYPE_LABELS: Readonly<Record<InputType, string>> = Object.freeze({
  mouse: 'Chuột',
  touch: 'Cảm ứng',
  pen: 'Bút cảm ứng',
  keyboard: 'Bàn phím',
  unknown: 'Không xác định',
});

export const HOMEPAGE_RECORD_LABELS: Readonly<Record<InputType, string>> = Object.freeze({
  mouse: 'Kỷ lục chuột',
  touch: 'Kỷ lục cảm ứng',
  pen: 'Kỷ lục bút cảm ứng',
  keyboard: 'Kỷ lục bàn phím',
  unknown: 'Kỷ lục khác',
});

export interface HomepageBestSummary {
  readonly key: string;
  readonly kind: 'modern' | 'legacy';
  readonly label: string;
  readonly formattedScore: string;
}

export interface StorageStatusDescription {
  readonly kind: 'persistent' | 'temporary' | 'warning' | 'conflict';
  readonly title: string;
  readonly message: string;
  readonly isTemporary: boolean;
  readonly canReload: boolean;
}

export function getGamePath(slug: string): string {
  return `/vi/${slug}/`;
}

export function getFeaturedGame(): GameDefinition {
  const featured = getGameById('perfect-circle');
  if (featured) {
    return featured;
  }
  const games = listGames();
  if (games.length === 0) {
    throw new Error('GameRegistry has no registered games');
  }
  return games[0];
}

export function getNextGame(currentGameId: string): GameDefinition | null {
  const games = listGames();
  if (games.length < 2) {
    return null;
  }
  const index = games.findIndex((game) => game.id === currentGameId);
  if (index === -1) {
    return null;
  }
  return games[(index + 1) % games.length];
}

export function formatInputTypeLabel(inputType: InputType): string {
  return INPUT_TYPE_LABELS[inputType] ?? INPUT_TYPE_LABELS.unknown;
}

export function formatDifficultyLabel(difficulty: string): string {
  if (difficulty === 'standard') {
    return 'Tiêu chuẩn';
  }
  return difficulty;
}

export function buildGroupDisplayLabel(
  group: RecordGroup,
  allGroupsForGame: readonly RecordGroup[],
): string {
  const baseLabel = formatInputTypeLabel(group.inputType);
  const sameInputGroups = allGroupsForGame.filter(
    (item) => item.inputType === group.inputType,
  );

  const qualifiers: string[] = [];
  const hasMultipleDifficulties = new Set(
    sameInputGroups.map((item) => item.difficulty),
  ).size > 1;
  if (group.difficulty !== 'standard' || hasMultipleDifficulties) {
    qualifiers.push(formatDifficultyLabel(group.difficulty));
  }

  const hasMultipleRules = new Set(
    sameInputGroups.map((item) => `${item.rulesVersion}:${item.scoringVersion}`),
  ).size > 1;
  if (hasMultipleRules) {
    qualifiers.push(`Luật v${group.rulesVersion}`);
  }

  const hasMultipleUnits = new Set(sameInputGroups.map((item) => item.unit)).size > 1;
  if (hasMultipleUnits) {
    qualifiers.push(group.unit);
  }

  if (qualifiers.length === 0) {
    return baseLabel;
  }
  return `${baseLabel} (${qualifiers.join(' · ')})`;
}

export function buildHomepageGameSummaries(
  adapter: StorageAdapter,
): Readonly<Record<string, readonly HomepageBestSummary[]>> {
  const games = listGames();
  const allGroups = adapter.getGroups();
  const result: Record<string, readonly HomepageBestSummary[]> = {};

  for (const game of games) {
    const gameGroups = allGroups.filter((group) => group.gameId === game.id);
    const items: HomepageBestSummary[] = [];

    const sortedGroups = [...gameGroups].sort((a, b) => {
      const idxA = game.supportedInputTypes.indexOf(a.inputType);
      const idxB = game.supportedInputTypes.indexOf(b.inputType);
      const orderA = idxA === -1 ? 99 : idxA;
      const orderB = idxB === -1 ? 99 : idxB;
      if (orderA !== orderB) {
        return orderA - orderB;
      }
      return a.rulesVersion - b.rulesVersion;
    });

    for (const group of sortedGroups) {
      const best = adapter.getBest(group);
      if (best === null) {
        continue;
      }
      const formattedScore = formatScoreResult(best);
      if (formattedScore === '—') {
        continue;
      }
      const sameInputCount = gameGroups.filter(
        (candidate) => candidate.inputType === group.inputType,
      ).length;
      const baseTitle =
        HOMEPAGE_RECORD_LABELS[group.inputType] ?? HOMEPAGE_RECORD_LABELS.unknown;
      const label =
        sameInputCount > 1 || group.difficulty !== 'standard'
          ? `${baseTitle} (${formatDifficultyLabel(group.difficulty)} · v${group.rulesVersion})`
          : baseTitle;

      items.push({
        key: `modern:${group.gameId}:${group.rulesVersion}:${group.scoringVersion}:${group.difficulty}:${group.inputType}:${group.unit}`,
        kind: 'modern',
        label,
        formattedScore,
      });
    }

    if (isLegacyGameId(game.id)) {
      const legacyBest = adapter.getLegacyBest(game.id);
      if (legacyBest !== null) {
        const formattedLegacy = formatScore(legacyBest.score);
        if (formattedLegacy !== '—') {
          items.push({
            key: `legacy:${game.id}`,
            kind: 'legacy',
            label: 'Bản cũ (chưa xác minh)',
            formattedScore: formattedLegacy,
          });
        }
      }
    }

    result[game.id] = Object.freeze(items);
  }

  return Object.freeze(result);
}

export function describeStorageStatus(
  status: StorageStatus,
): StorageStatusDescription {
  if (status.isPersistent && status.reason === null) {
    return {
      kind: 'persistent',
      title: 'Lưu cục bộ trên thiết bị',
      message: 'Kỷ lục và lịch sử chơi được lưu trực tiếp trong trình duyệt của bạn.',
      isTemporary: false,
      canReload: false,
    };
  }

  switch (status.reason) {
    case 'conflict':
      return {
        kind: 'conflict',
        title: 'Dữ liệu đã thay đổi ở tab khác',
        message:
          'Để tránh ghi đè dữ liệu mới hơn, các thay đổi trong tab này hiện chỉ được giữ tạm.',
        isTemporary: true,
        canReload: true,
      };
    case 'quota':
      return {
        kind: 'temporary',
        title: 'Bộ nhớ trình duyệt đã đầy',
        message:
          'Không thể ghi thêm vào bộ nhớ vĩnh viễn. Kết quả mới chỉ được lưu tạm trong phiên này.',
        isTemporary: true,
        canReload: false,
      };
    case 'security':
      return {
        kind: 'temporary',
        title: 'Lưu trữ cục bộ đang bị hạn chế',
        message:
          'Trình duyệt đang chặn ghi vào bộ nhớ cục bộ. Kỷ lục hiện chỉ được lưu tạm trong phiên này.',
        isTemporary: true,
        canReload: false,
      };
    case 'corrupted-data':
      return {
        kind: 'warning',
        title: 'Dữ liệu lưu trữ bị hỏng',
        message:
          'Hệ thống đã chuyển sang chế độ bảo vệ tạm thời để không làm mất dữ liệu gốc.',
        isTemporary: true,
        canReload: false,
      };
    case 'unsupported-version':
      return {
        kind: 'warning',
        title: 'Phiên bản dữ liệu không tương thích',
        message:
          'Dữ liệu hiện có thuộc phiên bản mới hơn nên được giữ nguyên ở chế độ chỉ đọc.',
        isTemporary: true,
        canReload: false,
      };
    case 'write-failed':
      return {
        kind: 'temporary',
        title: 'Không thể lưu vào thiết bị',
        message:
          'Ghi dữ liệu không thành công. Kết quả hiện chỉ được giữ tạm trong phiên này.',
        isTemporary: true,
        canReload: false,
      };
    case 'unavailable':
    default:
      return {
        kind: 'temporary',
        title: 'Đang dùng bộ nhớ tạm',
        message:
          'Bộ nhớ vĩnh viễn không khả dụng. Dữ liệu chỉ được giữ tạm cho đến khi bạn tải lại hoặc đóng trang.',
        isTemporary: true,
        canReload: false,
      };
  }
}
