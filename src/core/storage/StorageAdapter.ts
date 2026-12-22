import {
  INPUT_TYPES,
  createGameResult,
  evaluateRecord,
  getRecordGroup,
  isGameResult,
  type GameResult,
  type InputType,
  type RecordDecision,
  type RecordGroup,
} from '../results/index.ts';
import {
  cloneLegacyScoreRecord,
  cloneLegacySection,
  isLegacyGameId,
  validateAndCloneLegacySection,
} from './LegacyMigrationParser.ts';
import {
  LEGACY_MIGRATION_VERSION,
  LEGACY_SOURCE_VERSION,
  type LegacyGameId,
  type LegacyMigrationInfo,
  type LegacyScoreRecord,
  type LegacyStorageSection,
} from './migration.types.ts';
import {
  MAX_HISTORY_PER_GROUP,
  STORAGE_SCHEMA_VERSION,
  type StorageDocumentV2,
  type StorageGroupRecord,
} from './storage.types.ts';

export type { StorageAdapter } from './storage.types.ts';

const INPUT_TYPE_SET: ReadonlySet<string> = new Set(INPUT_TYPES);
const SUPPORTED_SCORING_VERSION = 1;

interface MutableGroupBucket {
  readonly group: RecordGroup;
  readonly history: GameResult[];
  best: GameResult | null;
}

export interface ParsedV2DocumentResult {
  readonly ok: true;
  readonly groups: readonly StorageGroupRecord[];
  readonly legacy?: LegacyStorageSection;
  readonly hasCorruptedLegacy: boolean;
}

export interface ParsedV2DocumentError {
  readonly ok: false;
  readonly reason: 'corrupted-data' | 'unsupported-version';
}

export type ParseV2Outcome = ParsedV2DocumentResult | ParsedV2DocumentError;

/**
 * Checks whether a value is a plain object (`Object.prototype` or `null` prototype).
 */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function validateTrimmedIdentifier(value: unknown, fieldName: string): string {
  if (typeof value !== 'string') {
    throw new TypeError(`${fieldName} must be a string`);
  }
  if (value.length === 0 || value.trim() !== value) {
    throw new RangeError(`${fieldName} must be a non-empty trimmed string`);
  }
  return value;
}

function validatePositiveSafeInt(value: unknown, fieldName: string): number {
  if (typeof value !== 'number') {
    throw new TypeError(`${fieldName} must be a number`);
  }
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new RangeError(`${fieldName} must be a positive safe integer`);
  }
  return value;
}

export function assertValidLegacyGameId(value: unknown): asserts value is LegacyGameId {
  if (typeof value !== 'string') {
    throw new TypeError('gameId must be a string');
  }
  if (!isLegacyGameId(value)) {
    throw new RangeError(`Unsupported legacy gameId: ${value}`);
  }
}

/**
 * Validates and strips a `RecordGroup` to its canonical 6 fields.
 */
export function normalizeRecordGroup(value: unknown): RecordGroup {
  if (!isPlainObject(value)) {
    throw new TypeError('RecordGroup must be a plain object');
  }

  const gameId = validateTrimmedIdentifier(value.gameId, 'gameId');
  const rulesVersion = validatePositiveSafeInt(value.rulesVersion, 'rulesVersion');
  const scoringVersion = validatePositiveSafeInt(value.scoringVersion, 'scoringVersion');
  if (scoringVersion !== SUPPORTED_SCORING_VERSION) {
    throw new RangeError(`Unsupported scoringVersion: ${scoringVersion}`);
  }
  const difficulty = validateTrimmedIdentifier(value.difficulty, 'difficulty');

  if (typeof value.inputType !== 'string') {
    throw new TypeError('inputType must be a string');
  }
  if (!INPUT_TYPE_SET.has(value.inputType)) {
    throw new RangeError(`Unsupported inputType: ${value.inputType}`);
  }
  const inputType = value.inputType as InputType;

  const unit = validateTrimmedIdentifier(value.unit, 'unit');

  return {
    gameId,
    rulesVersion,
    scoringVersion,
    difficulty,
    inputType,
    unit,
  };
}

export function cloneRecordGroup(group: RecordGroup): RecordGroup {
  return {
    gameId: group.gameId,
    rulesVersion: group.rulesVersion,
    scoringVersion: group.scoringVersion,
    difficulty: group.difficulty,
    inputType: group.inputType,
    unit: group.unit,
  };
}

export function cloneGameResult(result: GameResult): GameResult {
  return createGameResult(result);
}

export function areRecordGroupsEqual(a: RecordGroup, b: RecordGroup): boolean {
  return (
    a.gameId === b.gameId &&
    a.rulesVersion === b.rulesVersion &&
    a.scoringVersion === b.scoringVersion &&
    a.difficulty === b.difficulty &&
    a.inputType === b.inputType &&
    a.unit === b.unit
  );
}

/**
 * Builds an unambiguous internal lookup key from all 6 `RecordGroup` dimensions.
 * Never persisted to storage or exposed externally.
 */
function buildInternalGroupKey(group: RecordGroup): string {
  return JSON.stringify([
    group.gameId,
    group.rulesVersion,
    group.scoringVersion,
    group.difficulty,
    group.inputType,
    group.unit,
  ]);
}

function insertHistoryNewestFirst(history: GameResult[], entry: GameResult): void {
  const entryTime = Date.parse(entry.playedAt);
  let insertIndex = history.length;
  for (let i = 0; i < history.length; i += 1) {
    if (Date.parse(history[i].playedAt) <= entryTime) {
      insertIndex = i;
      break;
    }
  }
  history.splice(insertIndex, 0, entry);
  if (history.length > MAX_HISTORY_PER_GROUP) {
    history.length = MAX_HISTORY_PER_GROUP;
  }
}

function sortHistoryNewestFirst(entries: readonly GameResult[]): GameResult[] {
  return [...entries].sort((a, b) => Date.parse(b.playedAt) - Date.parse(a.playedAt));
}

function tryNormalizeGroup(value: unknown): RecordGroup | null {
  try {
    return normalizeRecordGroup(value);
  } catch {
    return null;
  }
}

function tryValidateAndCloneResultForGroup(
  value: unknown,
  expectedGroup: RecordGroup,
): GameResult | null {
  if (!isGameResult(value)) {
    return null;
  }
  const actualGroup = getRecordGroup(value);
  if (!areRecordGroupsEqual(actualGroup, expectedGroup)) {
    return null;
  }
  return cloneGameResult(value);
}

/**
 * Parses and validates an untrusted JSON string into normalized V2 group records
 * and optional validated legacy migration metadata.
 * Performs non-destructive validation and recovers personal best consistency from valid history entries.
 */
export function parseAndRecoverV2Document(rawJson: string): ParseV2Outcome {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, reason: 'corrupted-data' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, reason: 'corrupted-data' };
  }

  if (!Object.hasOwn(parsed, 'schemaVersion')) {
    return { ok: false, reason: 'corrupted-data' };
  }

  const version = parsed.schemaVersion;
  if (typeof version !== 'number' || !Number.isSafeInteger(version) || version < 1) {
    return { ok: false, reason: 'corrupted-data' };
  }
  if (version !== STORAGE_SCHEMA_VERSION) {
    return { ok: false, reason: 'unsupported-version' };
  }

  if (!Array.isArray(parsed.groups)) {
    return { ok: false, reason: 'corrupted-data' };
  }

  const mergedGroups = new Map<
    string,
    { group: RecordGroup; validHistory: GameResult[]; best: GameResult | null }
  >();
  let validGroupEntries = 0;

  for (const rawEntry of parsed.groups) {
    if (!isPlainObject(rawEntry)) {
      continue;
    }

    const group = tryNormalizeGroup(rawEntry.group);
    if (group === null) {
      continue;
    }

    validGroupEntries += 1;
    const key = buildInternalGroupKey(group);
    let bucket = mergedGroups.get(key);
    if (!bucket) {
      bucket = { group, validHistory: [], best: null };
      mergedGroups.set(key, bucket);
    }

    if (Array.isArray(rawEntry.history)) {
      for (const rawItem of rawEntry.history) {
        const cleanItem = tryValidateAndCloneResultForGroup(rawItem, group);
        if (cleanItem !== null) {
          bucket.validHistory.push(cleanItem);
        }
      }
    }

    if (rawEntry.best !== null && rawEntry.best !== undefined) {
      const cleanBest = tryValidateAndCloneResultForGroup(rawEntry.best, group);
      if (cleanBest !== null) {
        bucket.best = evaluateRecord(cleanBest, bucket.best).best;
      }
    }
  }

  // If the stored array had entries but none had a valid group shape, treat as corrupted
  // rather than silently replacing non-empty persisted data with an empty document.
  if (parsed.groups.length > 0 && validGroupEntries === 0) {
    return { ok: false, reason: 'corrupted-data' };
  }

  let legacySection: LegacyStorageSection | undefined;
  let hasCorruptedLegacy = false;

  if (Object.hasOwn(parsed, 'legacy') && parsed.legacy !== undefined) {
    const legacyValidation = validateAndCloneLegacySection(parsed.legacy);
    if (!legacyValidation.ok) {
      if (legacyValidation.reason === 'unsupported-version') {
        return { ok: false, reason: 'unsupported-version' };
      }
      hasCorruptedLegacy = true;
    } else {
      legacySection = legacyValidation.section;
    }
  }

  const normalizedGroups: StorageGroupRecord[] = [];
  for (const bucket of mergedGroups.values()) {
    let recoveredBest = bucket.best;
    for (const item of bucket.validHistory) {
      recoveredBest = evaluateRecord(item, recoveredBest).best;
    }
    const sortedHistory = sortHistoryNewestFirst(bucket.validHistory).slice(
      0,
      MAX_HISTORY_PER_GROUP,
    );
    normalizedGroups.push({
      group: cloneRecordGroup(bucket.group),
      history: sortedHistory,
      best: recoveredBest === null ? null : cloneGameResult(recoveredBest),
    });
  }

  if (legacySection !== undefined) {
    return {
      ok: true,
      groups: normalizedGroups,
      legacy: legacySection,
      hasCorruptedLegacy,
    };
  }

  return {
    ok: true,
    groups: normalizedGroups,
    hasCorruptedLegacy,
  };
}

function buildClearedLegacySection(): LegacyStorageSection {
  return {
    sourceVersion: LEGACY_SOURCE_VERSION,
    migrationVersion: LEGACY_MIGRATION_VERSION,
    status: 'cleared',
    importedCount: 0,
    skippedCount: 0,
    games: [],
  };
}

/**
 * Shared in-memory record store enforcing grouping, 20-item history retention,
 * independent personal best evaluation, isolated legacy section state, and defensive cloning.
 */
export class RecordStore {
  private readonly buckets = new Map<string, MutableGroupBucket>();
  private legacy: LegacyStorageSection | null = null;

  public loadGroups(
    groups: readonly StorageGroupRecord[],
    legacy?: LegacyStorageSection,
  ): void {
    this.buckets.clear();
    for (const entry of groups) {
      const key = buildInternalGroupKey(entry.group);
      this.buckets.set(key, {
        group: cloneRecordGroup(entry.group),
        history: entry.history.map(cloneGameResult),
        best: entry.best === null ? null : cloneGameResult(entry.best),
      });
    }
    this.legacy = legacy === undefined ? null : cloneLegacySection(legacy);
  }

  public setLegacy(legacy: LegacyStorageSection | null): void {
    this.legacy = legacy === null ? null : cloneLegacySection(legacy);
  }

  public getLegacy(): LegacyStorageSection | null {
    return this.legacy === null ? null : cloneLegacySection(this.legacy);
  }

  public hasLegacyState(): boolean {
    return this.legacy !== null;
  }

  public saveResult(result: GameResult): {
    readonly result: GameResult;
    readonly group: RecordGroup;
    readonly decision: RecordDecision;
  } {
    if (!isGameResult(result)) {
      throw new TypeError('result must be a valid completed GameResult');
    }

    const cleanResult = cloneGameResult(result);
    const group = getRecordGroup(cleanResult);
    const key = buildInternalGroupKey(group);

    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = {
        group: cloneRecordGroup(group),
        history: [],
        best: null,
      };
      this.buckets.set(key, bucket);
    }

    insertHistoryNewestFirst(bucket.history, cleanResult);
    const decision = evaluateRecord(cleanResult, bucket.best);
    bucket.best = decision.best;

    return {
      result: cloneGameResult(cleanResult),
      group: cloneRecordGroup(group),
      decision: {
        isNewRecord: decision.isNewRecord,
        reason: decision.reason,
        best: cloneGameResult(decision.best),
      },
    };
  }

  public getHistory(group: RecordGroup): readonly GameResult[] {
    const normalizedGroup = normalizeRecordGroup(group);
    const bucket = this.buckets.get(buildInternalGroupKey(normalizedGroup));
    if (!bucket) {
      return [];
    }
    return bucket.history.map(cloneGameResult);
  }

  public getBest(group: RecordGroup): GameResult | null {
    const normalizedGroup = normalizeRecordGroup(group);
    const bucket = this.buckets.get(buildInternalGroupKey(normalizedGroup));
    if (!bucket || bucket.best === null) {
      return null;
    }
    return cloneGameResult(bucket.best);
  }

  public getGroups(): readonly RecordGroup[] {
    return Array.from(this.buckets.values(), (bucket) => cloneRecordGroup(bucket.group));
  }

  public clearGroup(group: RecordGroup): boolean {
    const normalizedGroup = normalizeRecordGroup(group);
    return this.buckets.delete(buildInternalGroupKey(normalizedGroup));
  }

  public clearAll(): void {
    this.buckets.clear();
    if (this.legacy !== null) {
      this.legacy = buildClearedLegacySection();
    }
  }

  public getLegacyHistory(gameId: LegacyGameId): readonly LegacyScoreRecord[] {
    assertValidLegacyGameId(gameId);
    if (this.legacy === null || this.legacy.status !== 'completed') {
      return [];
    }
    const game = this.legacy.games.find((entry) => entry.gameId === gameId);
    return game ? game.history.map(cloneLegacyScoreRecord) : [];
  }

  public getLegacyBest(gameId: LegacyGameId): LegacyScoreRecord | null {
    assertValidLegacyGameId(gameId);
    if (this.legacy === null || this.legacy.status !== 'completed') {
      return null;
    }
    const game = this.legacy.games.find((entry) => entry.gameId === gameId);
    return game && game.best !== null ? cloneLegacyScoreRecord(game.best) : null;
  }

  public getMigrationStatus(): LegacyMigrationInfo {
    if (this.legacy === null) {
      return {
        sourceVersion: LEGACY_SOURCE_VERSION,
        migrationVersion: LEGACY_MIGRATION_VERSION,
        status: 'not-migrated',
        importedCount: 0,
        skippedCount: 0,
        isSuppressed: false,
      };
    }
    if (this.legacy.status === 'cleared') {
      return {
        sourceVersion: LEGACY_SOURCE_VERSION,
        migrationVersion: LEGACY_MIGRATION_VERSION,
        status: 'cleared',
        importedCount: 0,
        skippedCount: 0,
        isSuppressed: true,
      };
    }
    return {
      sourceVersion: LEGACY_SOURCE_VERSION,
      migrationVersion: LEGACY_MIGRATION_VERSION,
      status: 'completed',
      importedCount: this.legacy.importedCount,
      skippedCount: this.legacy.skippedCount,
      isSuppressed: false,
    };
  }

  public clearLegacyHistory(): boolean {
    if (this.legacy === null || this.legacy.status === 'cleared') {
      return false;
    }
    this.legacy = buildClearedLegacySection();
    return true;
  }

  public toDocument(): StorageDocumentV2 {
    const groups: StorageGroupRecord[] = Array.from(
      this.buckets.values(),
      (bucket) => ({
        group: cloneRecordGroup(bucket.group),
        history: bucket.history.map(cloneGameResult),
        best: bucket.best === null ? null : cloneGameResult(bucket.best),
      }),
    );

    if (this.legacy !== null) {
      return {
        schemaVersion: STORAGE_SCHEMA_VERSION,
        groups,
        legacy: cloneLegacySection(this.legacy),
      };
    }

    return {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      groups,
    };
  }
}
