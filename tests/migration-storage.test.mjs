import test from 'node:test';
import assert from 'node:assert/strict';
import { createGameResult, getRecordGroup } from '../src/core/results/index.ts';
import {
  LEGACY_STORAGE_KEY_V1,
  LocalStorageAdapter,
  MemoryStorageAdapter,
  STORAGE_KEY_V2,
  STORAGE_SCHEMA_VERSION,
  migrateLegacyV1,
} from '../src/core/storage/index.ts';

function createTrackedFakeStorage(initialEntries = {}, hooks = {}) {
  const data = new Map(Object.entries(initialEntries));
  const calls = {
    getItem: [],
    setItem: [],
    removeItem: [],
    clear: 0,
  };

  return {
    calls,
    storage: {
      getItem(key) {
        calls.getItem.push(key);
        if (hooks.onGetItem) {
          return hooks.onGetItem(key, data, calls);
        }
        return data.has(key) ? data.get(key) : null;
      },
      setItem(key, value) {
        calls.setItem.push({ key, value: String(value) });
        if (hooks.onSetItem) {
          hooks.onSetItem(key, value, data, calls);
        }
        data.set(key, String(value));
      },
      removeItem(key) {
        calls.removeItem.push(key);
        if (hooks.onRemoveItem) {
          hooks.onRemoveItem(key, data, calls);
        }
        data.delete(key);
      },
      clear() {
        calls.clear += 1;
        data.clear();
      },
    },
    rawGet(key) {
      return data.has(key) ? data.get(key) : null;
    },
    rawSet(key, value) {
      data.set(key, String(value));
    },
  };
}

function makeModernResult(overrides = {}) {
  return createGameResult({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 37,
    scale: 10000,
    unit: 'ms',
    playedAt: '2026-12-22T10:00:00.000Z',
    seed: 'seed-1',
    summaryText: 'Muộn 37 ms',
    ...overrides,
  });
}

test('MIG-STOR-01: migrates V1 when V2 does not exist', () => {
  const legacyV1 = JSON.stringify([
    { g: 0, n: 94.2 },
    { g: 1, n: 98.5 },
    { g: 2, n: 99.63 },
  ]);
  const tracked = createTrackedFakeStorage({ [LEGACY_STORAGE_KEY_V1]: legacyV1 });
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });

  const outcome = adapter.migrateLegacyV1();
  assert.equal(outcome.status, 'migrated');
  assert.equal(outcome.migrated, true);
  assert.equal(outcome.wroteToStorage, true);
  assert.deepEqual(outcome.counters, {
    totalEntries: 3,
    validEntries: 3,
    skippedEntries: 0,
    retainedHistoryEntries: 3,
    importedGames: 3,
  });
  assert.equal(outcome.migrationInfo.status, 'completed');
  assert.equal(outcome.migrationInfo.importedCount, 3);
  assert.equal(outcome.migrationInfo.skippedCount, 0);
  assert.equal(outcome.migrationInfo.isSuppressed, false);

  const persisted = JSON.parse(tracked.rawGet(STORAGE_KEY_V2));
  assert.equal(persisted.schemaVersion, STORAGE_SCHEMA_VERSION);
  assert.deepEqual(persisted.groups, []);
  assert.equal(persisted.legacy.status, 'completed');
  assert.equal(persisted.legacy.games.length, 3);
  assert.equal(tracked.rawGet(LEGACY_STORAGE_KEY_V1), legacyV1);
});

test('MIG-STOR-02: migrates V1 into an existing valid empty V2 document', () => {
  const existingV2 = JSON.stringify({ schemaVersion: 2, groups: [] });
  const legacyV1 = JSON.stringify([{ g: 0, n: 91.5 }]);
  const tracked = createTrackedFakeStorage({
    [STORAGE_KEY_V2]: existingV2,
    [LEGACY_STORAGE_KEY_V1]: legacyV1,
  });

  const adapter = new LocalStorageAdapter({ storage: tracked.storage });
  const outcome = adapter.migrateLegacyV1();

  assert.equal(outcome.status, 'migrated');
  assert.equal(outcome.wroteToStorage, true);
  assert.equal(adapter.getLegacyBest('perfect-circle')?.score, 91.5);
});

test('MIG-STOR-03: preserves existing modern V2 history and personal best during migration', () => {
  const modern = makeModernResult({ rawError: 12 });
  const existingV2 = JSON.stringify({
    schemaVersion: 2,
    groups: [
      {
        group: getRecordGroup(modern),
        history: [modern],
        best: modern,
      },
    ],
  });
  const legacyV1 = JSON.stringify([{ g: 2, n: 99.95 }]);
  const tracked = createTrackedFakeStorage({
    [STORAGE_KEY_V2]: existingV2,
    [LEGACY_STORAGE_KEY_V1]: legacyV1,
  });

  const adapter = new LocalStorageAdapter({ storage: tracked.storage });
  const outcome = adapter.migrateLegacyV1();

  assert.equal(outcome.status, 'migrated');
  assert.deepEqual(adapter.getBest(getRecordGroup(modern)), modern);
  assert.deepEqual(adapter.getHistory(getRecordGroup(modern)), [modern]);
  assert.equal(adapter.getLegacyBest('perfect-second')?.score, 99.95);
});

test('MIG-STOR-04: returns already-migrated without writes and ignores later V1 changes', () => {
  const legacyV1Initial = JSON.stringify([{ g: 0, n: 90 }]);
  const tracked = createTrackedFakeStorage({ [LEGACY_STORAGE_KEY_V1]: legacyV1Initial });
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });

  const first = adapter.migrateLegacyV1();
  assert.equal(first.status, 'migrated');
  const writesAfterFirst = tracked.calls.setItem.length;

  // Simulate legacy V1 changing later after migration completed
  tracked.rawSet(
    LEGACY_STORAGE_KEY_V1,
    JSON.stringify([
      { g: 0, n: 90 },
      { g: 0, n: 99.99 },
    ]),
  );

  const second = adapter.migrateLegacyV1();
  assert.equal(second.status, 'already-migrated');
  assert.equal(second.migrated, false);
  assert.equal(second.wroteToStorage, false);
  assert.equal(tracked.calls.setItem.length, writesAfterFirst);
  assert.equal(adapter.getLegacyBest('perfect-circle')?.score, 90);
  assert.equal(adapter.getLegacyHistory('perfect-circle').length, 1);
});

test('MIG-STOR-05: returns no-source when V1 is missing and does not mark completed', () => {
  const tracked = createTrackedFakeStorage();
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });

  const outcome = adapter.migrateLegacyV1();
  assert.equal(outcome.status, 'no-source');
  assert.equal(outcome.migrated, false);
  assert.equal(outcome.wroteToStorage, false);
  assert.equal(adapter.getMigrationStatus().status, 'not-migrated');
  assert.equal(tracked.calls.setItem.length, 0);
  assert.equal(tracked.rawGet(STORAGE_KEY_V2), null);
});

test('MIG-STOR-06: returns invalid-source for malformed V1 JSON or non-array root without writing', () => {
  for (const badV1 of ['{not json', 'null', '{"g":0,"n":90}', '123']) {
    const tracked = createTrackedFakeStorage({ [LEGACY_STORAGE_KEY_V1]: badV1 });
    const adapter = new LocalStorageAdapter({ storage: tracked.storage });

    const outcome = adapter.migrateLegacyV1();
    assert.equal(outcome.status, 'invalid-source');
    assert.equal(outcome.migrated, false);
    assert.equal(outcome.wroteToStorage, false);
    assert.equal(adapter.getMigrationStatus().status, 'not-migrated');
    assert.equal(tracked.calls.setItem.length, 0);
    assert.equal(tracked.rawGet(STORAGE_KEY_V2), null);
    assert.equal(tracked.rawGet(LEGACY_STORAGE_KEY_V1), badV1);
  }
});

test('MIG-STOR-07: returns no-valid-records for empty V1 array without marking completed', () => {
  const tracked = createTrackedFakeStorage({ [LEGACY_STORAGE_KEY_V1]: '[]' });
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });

  const outcome = adapter.migrateLegacyV1();
  assert.equal(outcome.status, 'no-valid-records');
  assert.equal(outcome.migrated, false);
  assert.equal(outcome.wroteToStorage, false);
  assert.deepEqual(outcome.counters, {
    totalEntries: 0,
    validEntries: 0,
    skippedEntries: 0,
    retainedHistoryEntries: 0,
    importedGames: 0,
  });
  assert.equal(adapter.getMigrationStatus().status, 'not-migrated');
  assert.equal(tracked.calls.setItem.length, 0);
});

test('MIG-STOR-08: returns no-valid-records when V1 contains only malformed entries', () => {
  const v1AllBad = JSON.stringify([
    { g: 9, n: 90 },
    { g: 0, n: '95' },
    { g: 1, n: -5 },
    null,
  ]);
  const tracked = createTrackedFakeStorage({ [LEGACY_STORAGE_KEY_V1]: v1AllBad });
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });

  const outcome = adapter.migrateLegacyV1();
  assert.equal(outcome.status, 'no-valid-records');
  assert.equal(outcome.migrated, false);
  assert.equal(outcome.wroteToStorage, false);
  assert.equal(outcome.counters.totalEntries, 4);
  assert.equal(outcome.counters.validEntries, 0);
  assert.equal(outcome.counters.skippedEntries, 4);
  assert.equal(adapter.getMigrationStatus().status, 'not-migrated');
  assert.equal(tracked.calls.setItem.length, 0);
  assert.equal(tracked.rawGet(LEGACY_STORAGE_KEY_V1), v1AllBad);
});

test('MIG-STOR-09: protects corrupted V2 documents and returns protected-target', () => {
  const corruptedV2 = '{"schemaVersion":2,"groups":[';
  const legacyV1 = JSON.stringify([{ g: 0, n: 95 }]);
  const tracked = createTrackedFakeStorage({
    [STORAGE_KEY_V2]: corruptedV2,
    [LEGACY_STORAGE_KEY_V1]: legacyV1,
  });

  const adapter = new LocalStorageAdapter({ storage: tracked.storage });
  const outcome = adapter.migrateLegacyV1();

  assert.equal(outcome.status, 'protected-target');
  assert.equal(outcome.migrated, false);
  assert.equal(outcome.wroteToStorage, false);
  assert.equal(outcome.failureReason, 'corrupted-data');
  assert.equal(tracked.calls.setItem.length, 0);
  assert.equal(tracked.rawGet(STORAGE_KEY_V2), corruptedV2);
});

test('MIG-STOR-10: protects unknown future schemaVersion V2 documents', () => {
  const futureV2 = JSON.stringify({ schemaVersion: 3, groups: [{ future: true }] });
  const legacyV1 = JSON.stringify([{ g: 0, n: 95 }]);
  const tracked = createTrackedFakeStorage({
    [STORAGE_KEY_V2]: futureV2,
    [LEGACY_STORAGE_KEY_V1]: legacyV1,
  });

  const adapter = new LocalStorageAdapter({ storage: tracked.storage });
  const outcome = adapter.migrateLegacyV1();

  assert.equal(outcome.status, 'protected-target');
  assert.equal(outcome.failureReason, 'unsupported-version');
  assert.equal(outcome.wroteToStorage, false);
  assert.equal(tracked.calls.setItem.length, 0);
  assert.equal(tracked.rawGet(STORAGE_KEY_V2), futureV2);
});

test('MIG-STOR-11: protects unknown future migrationVersion and sourceVersion in V2', () => {
  const futureMigration = JSON.stringify({
    schemaVersion: 2,
    groups: [],
    legacy: {
      sourceVersion: 1,
      migrationVersion: 2,
      status: 'completed',
      games: [],
    },
  });
  const tracked1 = createTrackedFakeStorage({
    [STORAGE_KEY_V2]: futureMigration,
    [LEGACY_STORAGE_KEY_V1]: JSON.stringify([{ g: 0, n: 90 }]),
  });

  const adapter1 = new LocalStorageAdapter({ storage: tracked1.storage });
  const outcome1 = adapter1.migrateLegacyV1();
  assert.equal(outcome1.status, 'protected-target');
  assert.equal(outcome1.failureReason, 'unsupported-version');
  assert.equal(tracked1.calls.setItem.length, 0);
  assert.equal(tracked1.rawGet(STORAGE_KEY_V2), futureMigration);

  const futureSource = JSON.stringify({
    schemaVersion: 2,
    groups: [],
    legacy: {
      sourceVersion: 2,
      migrationVersion: 1,
      status: 'completed',
      games: [],
    },
  });
  const tracked2 = createTrackedFakeStorage({
    [STORAGE_KEY_V2]: futureSource,
    [LEGACY_STORAGE_KEY_V1]: JSON.stringify([{ g: 0, n: 90 }]),
  });
  const adapter2 = new LocalStorageAdapter({ storage: tracked2.storage });
  const outcome2 = adapter2.migrateLegacyV1();
  assert.equal(outcome2.status, 'protected-target');
  assert.equal(outcome2.failureReason, 'unsupported-version');
  assert.equal(tracked2.rawGet(STORAGE_KEY_V2), futureSource);
});

test('MIG-STOR-12: returns storage-unavailable when storage is missing, null, or MemoryStorageAdapter', () => {
  const nullAdapter = new LocalStorageAdapter({ storage: null });
  const nullOutcome = nullAdapter.migrateLegacyV1();
  assert.equal(nullOutcome.status, 'storage-unavailable');
  assert.equal(nullOutcome.failureReason, 'unavailable');

  const defaultAdapter = new LocalStorageAdapter();
  assert.equal(defaultAdapter.migrateLegacyV1().status, 'storage-unavailable');

  const memAdapter = new MemoryStorageAdapter();
  const memOutcome = memAdapter.migrateLegacyV1();
  assert.equal(memOutcome.status, 'storage-unavailable');
  assert.equal(memOutcome.failureReason, 'unavailable');
});

test('MIG-STOR-13: handles SecurityError on V2 read, V1 read, and setItem safely', () => {
  // SecurityError on V2 getItem
  const secReadV2 = createTrackedFakeStorage(
    { [LEGACY_STORAGE_KEY_V1]: '[{"g":0,"n":90}]' },
    {
      onGetItem() {
        const err = new Error('Blocked');
        err.name = 'SecurityError';
        throw err;
      },
    },
  );
  const a1 = new LocalStorageAdapter({ storage: secReadV2.storage });
  const o1 = a1.migrateLegacyV1();
  assert.equal(o1.status, 'storage-unavailable');
  assert.equal(o1.failureReason, 'security');

  // SecurityError specifically when reading V1
  const secReadV1 = createTrackedFakeStorage(
    { [LEGACY_STORAGE_KEY_V1]: '[{"g":0,"n":90}]' },
    {
      onGetItem(key) {
        if (key === LEGACY_STORAGE_KEY_V1) {
          const err = new Error('Blocked V1');
          err.name = 'SecurityError';
          throw err;
        }
        return null;
      },
    },
  );
  const a2 = new LocalStorageAdapter({ storage: secReadV1.storage });
  const o2 = a2.migrateLegacyV1();
  assert.equal(o2.status, 'storage-unavailable');
  assert.equal(o2.failureReason, 'security');
  assert.equal(secReadV1.calls.setItem.length, 0);

  // SecurityError on setItem
  const secWrite = createTrackedFakeStorage(
    { [LEGACY_STORAGE_KEY_V1]: '[{"g":0,"n":90}]' },
    {
      onSetItem() {
        const err = new Error('Write blocked');
        err.name = 'SecurityError';
        throw err;
      },
    },
  );
  const a3 = new LocalStorageAdapter({ storage: secWrite.storage });
  const o3 = a3.migrateLegacyV1();
  assert.equal(o3.status, 'write-failed');
  assert.equal(o3.failureReason, 'security');
  assert.equal(a3.getMigrationStatus().status, 'not-migrated');
});

test('MIG-STOR-14: handles QuotaExceededError on setItem without marking migration completed', () => {
  const tracked = createTrackedFakeStorage(
    { [LEGACY_STORAGE_KEY_V1]: '[{"g":0,"n":95}]' },
    {
      onSetItem() {
        const err = new Error('Quota exceeded');
        err.name = 'QuotaExceededError';
        throw err;
      },
    },
  );

  const adapter = new LocalStorageAdapter({ storage: tracked.storage });
  const outcome = adapter.migrateLegacyV1();

  assert.equal(outcome.status, 'write-failed');
  assert.equal(outcome.migrated, false);
  assert.equal(outcome.wroteToStorage, false);
  assert.equal(outcome.failureReason, 'quota');
  assert.equal(adapter.getMigrationStatus().status, 'not-migrated');
  assert.deepEqual(adapter.getLegacyHistory('perfect-circle'), []);
  assert.equal(tracked.rawGet(STORAGE_KEY_V2), null);
});

test('MIG-STOR-15: handles failed getItem on V2 or V1', () => {
  const failV2 = createTrackedFakeStorage(
    { [LEGACY_STORAGE_KEY_V1]: '[{"g":0,"n":90}]' },
    {
      onGetItem() {
        throw new Error('Disk read failure');
      },
    },
  );
  const a1 = new LocalStorageAdapter({ storage: failV2.storage });
  assert.equal(a1.migrateLegacyV1().status, 'storage-unavailable');

  const failV1 = createTrackedFakeStorage(
    { [LEGACY_STORAGE_KEY_V1]: '[{"g":0,"n":90}]' },
    {
      onGetItem(key) {
        if (key === LEGACY_STORAGE_KEY_V1) {
          throw new Error('V1 read error');
        }
        return null;
      },
    },
  );
  const a2 = new LocalStorageAdapter({ storage: failV1.storage });
  const o2 = a2.migrateLegacyV1();
  assert.equal(o2.status, 'storage-unavailable');
  assert.equal(o2.failureReason, 'unavailable');
});

test('MIG-STOR-16: handles generic failed setItem without marking completed', () => {
  const tracked = createTrackedFakeStorage(
    { [LEGACY_STORAGE_KEY_V1]: '[{"g":1,"n":97}]' },
    {
      onSetItem() {
        throw new Error('I/O write failure');
      },
    },
  );

  const adapter = new LocalStorageAdapter({ storage: tracked.storage });
  const outcome = adapter.migrateLegacyV1();

  assert.equal(outcome.status, 'write-failed');
  assert.equal(outcome.failureReason, 'write-failed');
  assert.equal(outcome.migrated, false);
  assert.equal(outcome.wroteToStorage, false);
  assert.equal(adapter.getMigrationStatus().status, 'not-migrated');
});

test('MIG-STOR-17: retry after write failure succeeds safely on same and new adapter instances', () => {
  let failWrite = true;
  const legacyV1 = JSON.stringify([{ g: 2, n: 99.1 }]);
  const tracked = createTrackedFakeStorage(
    { [LEGACY_STORAGE_KEY_V1]: legacyV1 },
    {
      onSetItem() {
        if (failWrite) {
          throw new Error('Transient write error');
        }
      },
    },
  );

  const adapter = new LocalStorageAdapter({ storage: tracked.storage });
  const failed = adapter.migrateLegacyV1();
  assert.equal(failed.status, 'write-failed');
  assert.equal(adapter.getMigrationStatus().status, 'not-migrated');

  failWrite = false;
  const retried = adapter.migrateLegacyV1();
  assert.equal(retried.status, 'migrated');
  assert.equal(retried.migrated, true);
  assert.equal(retried.wroteToStorage, true);
  assert.equal(adapter.getMigrationStatus().status, 'completed');
  assert.equal(adapter.getLegacyBest('perfect-second')?.score, 99.1);

  // Subsequent call on fresh adapter reports already-migrated
  const reloaded = new LocalStorageAdapter({ storage: tracked.storage });
  assert.equal(reloaded.migrateLegacyV1().status, 'already-migrated');
});

test('MIG-STOR-18: preserves almost100.playful.v1 byte-for-byte across migration and clears', () => {
  const rawV1WithWhitespace = '[\n  { "g": 0, "n": 95.5 },\n  { "g": 2, "n": 100 }\n]';
  const tracked = createTrackedFakeStorage({
    [LEGACY_STORAGE_KEY_V1]: rawV1WithWhitespace,
  });
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });

  adapter.migrateLegacyV1();
  adapter.clearLegacyHistory();
  adapter.clearAll();

  assert.equal(tracked.rawGet(LEGACY_STORAGE_KEY_V1), rawV1WithWhitespace);
  assert.equal(
    tracked.calls.setItem.some((call) => call.key === LEGACY_STORAGE_KEY_V1),
    false,
  );
  assert.equal(tracked.calls.removeItem.includes(LEGACY_STORAGE_KEY_V1), false);
});

test('MIG-STOR-19: preserves unrelated keys and never calls storage.clear()', () => {
  const tracked = createTrackedFakeStorage({
    [LEGACY_STORAGE_KEY_V1]: '[{"g":0,"n":93}]',
    'theme.preference': 'playful-light',
    'other.session': 'xyz',
  });
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });

  adapter.migrateLegacyV1();
  adapter.clearLegacyHistory();
  adapter.clearAll();

  assert.equal(tracked.calls.clear, 0);
  assert.equal(tracked.rawGet('theme.preference'), 'playful-light');
  assert.equal(tracked.rawGet('other.session'), 'xyz');
});

test('MIG-STOR-20: performs no redundant storage writes on repeated migration calls', () => {
  const tracked = createTrackedFakeStorage({
    [LEGACY_STORAGE_KEY_V1]: '[{"g":0,"n":93}]',
  });
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });

  assert.equal(adapter.migrateLegacyV1().status, 'migrated');
  assert.equal(tracked.calls.setItem.length, 1);

  for (let i = 0; i < 5; i += 1) {
    const again = adapter.migrateLegacyV1();
    assert.equal(again.status, 'already-migrated');
    assert.equal(again.wroteToStorage, false);
  }
  assert.equal(tracked.calls.setItem.length, 1);
});

test('MIG-STOR-21: aborts with conflict if destination changed before commit', () => {
  const modernNewer = makeModernResult({ rawError: 2, playedAt: '2026-12-22T12:00:00.000Z' });
  const newerV2Doc = JSON.stringify({
    schemaVersion: 2,
    groups: [
      {
        group: getRecordGroup(modernNewer),
        history: [modernNewer],
        best: modernNewer,
      },
    ],
  });

  const tracked = createTrackedFakeStorage(
    { [LEGACY_STORAGE_KEY_V1]: '[{"g":0,"n":94}]' },
    {
      onGetItem(key, data) {
        if (key === LEGACY_STORAGE_KEY_V1) {
          // Simulate another browser tab writing newer modern V2 data before commit
          data.set(STORAGE_KEY_V2, newerV2Doc);
        }
        return data.has(key) ? data.get(key) : null;
      },
    },
  );

  const adapter = new LocalStorageAdapter({ storage: tracked.storage });
  const outcome = adapter.migrateLegacyV1();

  assert.equal(outcome.status, 'conflict');
  assert.equal(outcome.migrated, false);
  assert.equal(outcome.wroteToStorage, false);
  assert.equal(tracked.calls.setItem.length, 0);
  assert.equal(tracked.rawGet(STORAGE_KEY_V2), newerV2Doc);
});

test('MIG-STOR-22: aborts with conflict if destination changed between init and migrateLegacyV1', () => {
  const tracked = createTrackedFakeStorage({
    [LEGACY_STORAGE_KEY_V1]: '[{"g":0,"n":94}]',
  });
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });

  const modernOtherTab = makeModernResult({ rawError: 4 });
  const otherTabDoc = JSON.stringify({
    schemaVersion: 2,
    groups: [
      {
        group: getRecordGroup(modernOtherTab),
        history: [modernOtherTab],
        best: modernOtherTab,
      },
    ],
  });
  tracked.rawSet(STORAGE_KEY_V2, otherTabDoc);

  const outcome = adapter.migrateLegacyV1();
  assert.equal(outcome.status, 'conflict');
  assert.equal(tracked.calls.setItem.length, 0);
  assert.equal(tracked.rawGet(STORAGE_KEY_V2), otherTabDoc);
});

test('MIG-STOR-23: aborts with protected-target if future schema appears right before commit', () => {
  const futureV2 = JSON.stringify({ schemaVersion: 4, groups: [] });
  const tracked = createTrackedFakeStorage(
    { [LEGACY_STORAGE_KEY_V1]: '[{"g":0,"n":94}]' },
    {
      onGetItem(key, data) {
        if (key === LEGACY_STORAGE_KEY_V1) {
          data.set(STORAGE_KEY_V2, futureV2);
        }
        return data.has(key) ? data.get(key) : null;
      },
    },
  );

  const adapter = new LocalStorageAdapter({ storage: tracked.storage });
  const outcome = adapter.migrateLegacyV1();

  assert.equal(outcome.status, 'protected-target');
  assert.equal(outcome.failureReason, 'unsupported-version');
  assert.equal(tracked.calls.setItem.length, 0);
  assert.equal(tracked.rawGet(STORAGE_KEY_V2), futureV2);
});

test('MIG-STOR-24: standalone migrateLegacyV1 helper supports storage options and adapter instances', () => {
  const tracked = createTrackedFakeStorage({
    [LEGACY_STORAGE_KEY_V1]: '[{"g":1,"n":96.4}]',
  });

  const outcome = migrateLegacyV1({ storage: tracked.storage });
  assert.equal(outcome.status, 'migrated');
  assert.equal(outcome.migrated, true);

  const adapter = new LocalStorageAdapter({ storage: tracked.storage });
  assert.equal(adapter.getLegacyBest('find-center')?.score, 96.4);
  assert.equal(migrateLegacyV1(adapter).status, 'already-migrated');
});
