import {
  LEGACY_GAME_IDS,
  LEGACY_MIGRATION_VERSION,
  LEGACY_SOURCE_VERSION,
  MAX_LEGACY_HISTORY_PER_GAME,
  type LegacyGameHistory,
  type LegacyGameId,
  type LegacyMigrationCounters,
  type LegacyParseOutcome,
  type LegacyScoreRecord,
  type LegacySectionValidationOutcome,
  type LegacyStorageSection,
} from './migration.types.ts';

const LEGACY_GAME_ID_SET: ReadonlySet<string> = new Set(LEGACY_GAME_IDS);

export const ZERO_LEGACY_COUNTERS: LegacyMigrationCounters = {
  totalEntries: 0,
  validEntries: 0,
  skippedEntries: 0,
  retainedHistoryEntries: 0,
  importedGames: 0,
};

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

export function isLegacyGameId(value: unknown): value is LegacyGameId {
  return typeof value === 'string' && LEGACY_GAME_ID_SET.has(value);
}

/**
 * Maps a legacy V1 integer game index (`0 | 1 | 2`) to its canonical `LegacyGameId`
 * without implicit numeric coercion.
 */
export function mapLegacyGameIndex(value: unknown): LegacyGameId | null {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    return null;
  }
  const normalized = normalizeZero(value);
  if (normalized === 0) {
    return 'perfect-circle';
  }
  if (normalized === 1) {
    return 'find-center';
  }
  if (normalized === 2) {
    return 'perfect-second';
  }
  return null;
}

export function cloneLegacyScoreRecord(record: LegacyScoreRecord): LegacyScoreRecord {
  return {
    gameId: record.gameId,
    score: normalizeZero(record.score),
    sourceIndex: normalizeZero(record.sourceIndex),
    source: 'legacy-v1',
  };
}

export function cloneLegacyGameHistory(
  gameHistory: LegacyGameHistory,
): LegacyGameHistory {
  return {
    gameId: gameHistory.gameId,
    history: gameHistory.history.map(cloneLegacyScoreRecord),
    best: gameHistory.best === null ? null : cloneLegacyScoreRecord(gameHistory.best),
  };
}

export function cloneLegacySection(section: LegacyStorageSection): LegacyStorageSection {
  return {
    sourceVersion: LEGACY_SOURCE_VERSION,
    migrationVersion: LEGACY_MIGRATION_VERSION,
    status: section.status,
    importedCount: section.importedCount,
    skippedCount: section.skippedCount,
    games: section.games.map(cloneLegacyGameHistory),
  };
}

function tryParseLegacyV1Entry(
  rawEntry: unknown,
  sourceIndex: number,
): LegacyScoreRecord | null {
  if (!isPlainRecord(rawEntry)) {
    return null;
  }

  if (!Object.hasOwn(rawEntry, 'g') || !Object.hasOwn(rawEntry, 'n')) {
    return null;
  }

  const gameId = mapLegacyGameIndex(rawEntry.g);
  if (gameId === null) {
    return null;
  }

  const rawScore = rawEntry.n;
  if (typeof rawScore !== 'number' || !Number.isFinite(rawScore)) {
    return null;
  }
  if (rawScore < 0 || rawScore > 100) {
    return null;
  }

  return {
    gameId,
    score: normalizeZero(rawScore),
    sourceIndex,
    source: 'legacy-v1',
  };
}

/**
 * Pure parser for decoded legacy V1 entry arrays (`[{ g, n }, ...]`).
 * Rejects non-array roots, skips malformed entries safely without coercion,
 * preserves `sourceIndex` and legitimate duplicates, retains the latest 20
 * attempts newest-first per game, and computes personal best across all valid
 * entries (retaining the earliest occurrence on ties).
 */
export function parseLegacyV1Entries(rawInput: unknown): LegacyParseOutcome {
  if (!Array.isArray(rawInput)) {
    return {
      ok: false,
      reason: 'invalid-source',
      counters: { ...ZERO_LEGACY_COUNTERS },
    };
  }

  const totalEntries = rawInput.length;
  const records: LegacyScoreRecord[] = [];
  const buckets = new Map<LegacyGameId, LegacyScoreRecord[]>();
  let skippedEntries = 0;

  for (let i = 0; i < totalEntries; i += 1) {
    if (!Object.hasOwn(rawInput, i)) {
      skippedEntries += 1;
      continue;
    }

    const parsed = tryParseLegacyV1Entry(rawInput[i], i);
    if (parsed === null) {
      skippedEntries += 1;
      continue;
    }

    records.push(parsed);
    let gameRecords = buckets.get(parsed.gameId);
    if (!gameRecords) {
      gameRecords = [];
      buckets.set(parsed.gameId, gameRecords);
    }
    gameRecords.push(parsed);
  }

  const games: LegacyGameHistory[] = [];
  let retainedHistoryEntries = 0;

  for (const gameId of LEGACY_GAME_IDS) {
    const gameRecords = buckets.get(gameId);
    if (!gameRecords || gameRecords.length === 0) {
      continue;
    }

    let best: LegacyScoreRecord | null = null;
    for (const record of gameRecords) {
      if (best === null || record.score > best.score) {
        best = record;
      }
    }

    const latestNewestFirst = gameRecords
      .slice(-MAX_LEGACY_HISTORY_PER_GAME)
      .reverse()
      .map(cloneLegacyScoreRecord);

    retainedHistoryEntries += latestNewestFirst.length;
    games.push({
      gameId,
      history: latestNewestFirst,
      best: best === null ? null : cloneLegacyScoreRecord(best),
    });
  }

  return {
    ok: true,
    records: records.map(cloneLegacyScoreRecord),
    games,
    counters: {
      totalEntries,
      validEntries: records.length,
      skippedEntries,
      retainedHistoryEntries,
      importedGames: games.length,
    },
  };
}

/**
 * Pure parser for raw JSON strings read from `almost100.playful.v1`.
 */
export function parseLegacyV1Json(rawJson: unknown): LegacyParseOutcome {
  if (typeof rawJson !== 'string') {
    return {
      ok: false,
      reason: 'invalid-source',
      counters: { ...ZERO_LEGACY_COUNTERS },
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      reason: 'invalid-source',
      counters: { ...ZERO_LEGACY_COUNTERS },
    };
  }

  return parseLegacyV1Entries(parsed);
}

function validateStoredLegacyScoreRecord(
  rawRecord: unknown,
  expectedGameId: LegacyGameId,
): LegacyScoreRecord | null {
  if (!isPlainRecord(rawRecord)) {
    return null;
  }

  if (
    !Object.hasOwn(rawRecord, 'gameId') ||
    !Object.hasOwn(rawRecord, 'score') ||
    !Object.hasOwn(rawRecord, 'sourceIndex') ||
    !Object.hasOwn(rawRecord, 'source')
  ) {
    return null;
  }

  if (rawRecord.gameId !== expectedGameId) {
    return null;
  }
  if (rawRecord.source !== 'legacy-v1') {
    return null;
  }

  const score = rawRecord.score;
  if (typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 100) {
    return null;
  }

  const sourceIndex = rawRecord.sourceIndex;
  if (
    typeof sourceIndex !== 'number' ||
    !Number.isSafeInteger(sourceIndex) ||
    sourceIndex < 0
  ) {
    return null;
  }

  return {
    gameId: expectedGameId,
    score: normalizeZero(score),
    sourceIndex: normalizeZero(sourceIndex),
    source: 'legacy-v1',
  };
}

function validateStoredLegacyGameHistory(rawGame: unknown): LegacyGameHistory | null {
  if (!isPlainRecord(rawGame)) {
    return null;
  }

  if (
    !Object.hasOwn(rawGame, 'gameId') ||
    !Object.hasOwn(rawGame, 'history') ||
    !Object.hasOwn(rawGame, 'best')
  ) {
    return null;
  }

  if (!isLegacyGameId(rawGame.gameId)) {
    return null;
  }
  const gameId = rawGame.gameId;

  if (!Array.isArray(rawGame.history) || rawGame.history.length > MAX_LEGACY_HISTORY_PER_GAME) {
    return null;
  }

  const history: LegacyScoreRecord[] = [];
  for (let i = 0; i < rawGame.history.length; i += 1) {
    if (!Object.hasOwn(rawGame.history, i)) {
      return null;
    }
    const cleanRecord = validateStoredLegacyScoreRecord(rawGame.history[i], gameId);
    if (cleanRecord === null) {
      return null;
    }
    if (i > 0 && cleanRecord.sourceIndex >= history[i - 1].sourceIndex) {
      return null;
    }
    history.push(cleanRecord);
  }

  let best: LegacyScoreRecord | null = null;
  if (rawGame.best === null) {
    if (history.length > 0) {
      return null;
    }
  } else {
    best = validateStoredLegacyScoreRecord(rawGame.best, gameId);
    if (best === null || history.length === 0) {
      return null;
    }
    for (const item of history) {
      if (item.score > best.score) {
        return null;
      }
      if (item.score === best.score && item.sourceIndex < best.sourceIndex) {
        return null;
      }
    }
  }

  return {
    gameId,
    history,
    best,
  };
}

/**
 * Strictly validates an untrusted V2 `legacy` section so invalid migration metadata
 * or unknown future migration versions are never silently discarded or overwritten.
 */
export function validateAndCloneLegacySection(
  rawLegacy: unknown,
): LegacySectionValidationOutcome {
  if (!isPlainRecord(rawLegacy)) {
    return { ok: false, reason: 'corrupted-data' };
  }

  if (
    !Object.hasOwn(rawLegacy, 'sourceVersion') ||
    !Object.hasOwn(rawLegacy, 'migrationVersion') ||
    !Object.hasOwn(rawLegacy, 'status') ||
    !Object.hasOwn(rawLegacy, 'games')
  ) {
    return { ok: false, reason: 'corrupted-data' };
  }

  const sourceVersion = rawLegacy.sourceVersion;
  if (
    typeof sourceVersion !== 'number' ||
    !Number.isSafeInteger(sourceVersion) ||
    sourceVersion < 1
  ) {
    return { ok: false, reason: 'corrupted-data' };
  }
  if (sourceVersion !== LEGACY_SOURCE_VERSION) {
    return { ok: false, reason: 'unsupported-version' };
  }

  const migrationVersion = rawLegacy.migrationVersion;
  if (
    typeof migrationVersion !== 'number' ||
    !Number.isSafeInteger(migrationVersion) ||
    migrationVersion < 1
  ) {
    return { ok: false, reason: 'corrupted-data' };
  }
  if (migrationVersion !== LEGACY_MIGRATION_VERSION) {
    return { ok: false, reason: 'unsupported-version' };
  }

  const status = rawLegacy.status;
  if (status !== 'completed' && status !== 'cleared') {
    return { ok: false, reason: 'corrupted-data' };
  }

  if (!Array.isArray(rawLegacy.games)) {
    return { ok: false, reason: 'corrupted-data' };
  }

  let importedCount: number | undefined;
  if (Object.hasOwn(rawLegacy, 'importedCount')) {
    const val = rawLegacy.importedCount;
    if (typeof val !== 'number' || !Number.isSafeInteger(val) || val < 0) {
      return { ok: false, reason: 'corrupted-data' };
    }
    importedCount = normalizeZero(val);
  }

  let skippedCount = 0;
  if (Object.hasOwn(rawLegacy, 'skippedCount')) {
    const val = rawLegacy.skippedCount;
    if (typeof val !== 'number' || !Number.isSafeInteger(val) || val < 0) {
      return { ok: false, reason: 'corrupted-data' };
    }
    skippedCount = normalizeZero(val);
  }

  if (status === 'cleared') {
    if (
      rawLegacy.games.length !== 0 ||
      (importedCount !== undefined && importedCount !== 0) ||
      skippedCount !== 0
    ) {
      return { ok: false, reason: 'corrupted-data' };
    }
    return {
      ok: true,
      section: {
        sourceVersion: LEGACY_SOURCE_VERSION,
        migrationVersion: LEGACY_MIGRATION_VERSION,
        status: 'cleared',
        importedCount: 0,
        skippedCount: 0,
        games: [],
      },
    };
  }

  const seenGames = new Set<LegacyGameId>();
  const validatedGames: LegacyGameHistory[] = [];
  let retainedCount = 0;

  for (let i = 0; i < rawLegacy.games.length; i += 1) {
    if (!Object.hasOwn(rawLegacy.games, i)) {
      return { ok: false, reason: 'corrupted-data' };
    }
    const validatedGame = validateStoredLegacyGameHistory(rawLegacy.games[i]);
    if (validatedGame === null || seenGames.has(validatedGame.gameId)) {
      return { ok: false, reason: 'corrupted-data' };
    }
    seenGames.add(validatedGame.gameId);
    validatedGames.push(validatedGame);
    retainedCount += validatedGame.history.length;
  }

  const finalImportedCount = importedCount ?? retainedCount;
  if (finalImportedCount < retainedCount) {
    return { ok: false, reason: 'corrupted-data' };
  }

  return {
    ok: true,
    section: {
      sourceVersion: LEGACY_SOURCE_VERSION,
      migrationVersion: LEGACY_MIGRATION_VERSION,
      status: 'completed',
      importedCount: finalImportedCount,
      skippedCount,
      games: validatedGames,
    },
  };
}
