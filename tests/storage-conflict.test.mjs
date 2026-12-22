import test from 'node:test';
import assert from 'node:assert/strict';
import { createGameResult, getRecordGroup } from '../src/core/results/index.ts';
import {
  LEGACY_STORAGE_KEY_V1,
  LocalStorageAdapter,
  STORAGE_KEY_V2,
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
    rawDelete(key) {
      data.delete(key);
    },
  };
}

function makeResult(overrides = {}) {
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

function makeGroup(overrides = {}) {
  return {
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    unit: 'ms',
    ...overrides,
  };
}

function makeV1History(count = 22) {
  return Array.from({ length: count }, (_, i) => ({
    g: 0,
    n: 80 + (i % 19),
  }));
}

test('CONFLICT-01: BUG-P3-06 reproduction — stale adapter saveResult after clearAll cannot restore deleted legacy history', () => {
  const v1Raw = JSON.stringify(makeV1History(22));
  const tracked = createTrackedFakeStorage({ [LEGACY_STORAGE_KEY_V1]: v1Raw });

  const adapterA = new LocalStorageAdapter({ storage: tracked.storage });
  const migration = adapterA.migrateLegacyV1();
  assert.equal(migration.status, 'migrated');
  assert.equal(migration.counters.retainedHistoryEntries, 20);

  const adapterB = new LocalStorageAdapter({ storage: tracked.storage });
  assert.equal(adapterB.getMigrationStatus().status, 'completed');
  assert.equal(
    adapterB.getLegacyHistory('perfect-circle').length +
      adapterB.getLegacyHistory('find-center').length +
      adapterB.getLegacyHistory('perfect-second').length,
    20,
  );

  const cleared = adapterA.clearAll();
  assert.equal(cleared.cleared, true);
  assert.equal(cleared.persisted, true);

  const freshBeforeStaleSave = new LocalStorageAdapter({ storage: tracked.storage });
  assert.equal(freshBeforeStaleSave.getMigrationStatus().status, 'cleared');
  assert.deepEqual(freshBeforeStaleSave.getLegacyHistory('perfect-circle'), []);
  assert.deepEqual(freshBeforeStaleSave.getLegacyHistory('find-center'), []);
  assert.deepEqual(freshBeforeStaleSave.getLegacyHistory('perfect-second'), []);

  const setCountBefore = tracked.calls.setItem.length;
  const staleSave = adapterB.saveResult(makeResult({ rawError: 15 }));
  assert.equal(staleSave.persisted, false);
  assert.equal(staleSave.status.reason, 'conflict');
  assert.equal(tracked.calls.setItem.length, setCountBefore);

  const freshAfterStaleSave = new LocalStorageAdapter({ storage: tracked.storage });
  assert.equal(freshAfterStaleSave.getMigrationStatus().status, 'cleared');
  assert.deepEqual(freshAfterStaleSave.getLegacyHistory('perfect-circle'), []);
  assert.deepEqual(freshAfterStaleSave.getLegacyHistory('find-center'), []);
  assert.deepEqual(freshAfterStaleSave.getLegacyHistory('perfect-second'), []);
  assert.deepEqual(freshAfterStaleSave.getGroups(), []);
});

test('CONFLICT-02: legacy history remains absent after clearAll across repeated stale writes', () => {
  const v1Raw = JSON.stringify(makeV1History(22));
  const tracked = createTrackedFakeStorage({ [LEGACY_STORAGE_KEY_V1]: v1Raw });

  const adapterA = new LocalStorageAdapter({ storage: tracked.storage });
  adapterA.migrateLegacyV1();
  const adapterB = new LocalStorageAdapter({ storage: tracked.storage });

  adapterA.clearAll();

  const s1 = adapterB.saveResult(makeResult({ rawError: 10 }));
  const s2 = adapterB.saveResult(makeResult({ rawError: 5 }));
  assert.equal(s1.persisted, false);
  assert.equal(s2.persisted, false);
  assert.equal(s1.status.reason, 'conflict');
  assert.equal(s2.status.reason, 'conflict');

  const fresh = new LocalStorageAdapter({ storage: tracked.storage });
  assert.equal(fresh.getMigrationStatus().status, 'cleared');
  assert.equal(fresh.getLegacyBest('perfect-circle'), null);
});

test('CONFLICT-03: legacy history does not reappear after clearLegacyHistory when stale adapter saves', () => {
  const v1Raw = JSON.stringify([{ g: 0, n: 98.5 }, { g: 2, n: 99.1 }]);
  const tracked = createTrackedFakeStorage({ [LEGACY_STORAGE_KEY_V1]: v1Raw });

  const adapterA = new LocalStorageAdapter({ storage: tracked.storage });
  adapterA.migrateLegacyV1();
  const adapterB = new LocalStorageAdapter({ storage: tracked.storage });

  const clearedLegacy = adapterA.clearLegacyHistory();
  assert.equal(clearedLegacy.cleared, true);
  assert.equal(clearedLegacy.persisted, true);

  const staleSave = adapterB.saveResult(makeResult({ rawError: 8 }));
  assert.equal(staleSave.persisted, false);
  assert.equal(staleSave.status.reason, 'conflict');

  const fresh = new LocalStorageAdapter({ storage: tracked.storage });
  assert.equal(fresh.getMigrationStatus().status, 'cleared');
  assert.deepEqual(fresh.getLegacyHistory('perfect-circle'), []);
  assert.equal(fresh.getLegacyBest('perfect-second'), null);
});

test('CONFLICT-04: stale save cannot overwrite newer personal best written by another adapter', () => {
  const tracked = createTrackedFakeStorage();
  const adapterA = new LocalStorageAdapter({ storage: tracked.storage });
  const rInitial = makeResult({ rawError: 40, playedAt: '2026-12-22T10:00:00.000Z' });
  assert.equal(adapterA.saveResult(rInitial).persisted, true);

  const adapterB = new LocalStorageAdapter({ storage: tracked.storage });
  const rChampion = makeResult({ rawError: 1, playedAt: '2026-12-22T10:01:00.000Z' });
  assert.equal(adapterA.saveResult(rChampion).persisted, true);

  const staleResult = makeResult({ rawError: 20, playedAt: '2026-12-22T10:02:00.000Z' });
  const staleSave = adapterB.saveResult(staleResult);
  assert.equal(staleSave.persisted, false);
  assert.equal(staleSave.status.reason, 'conflict');

  const fresh = new LocalStorageAdapter({ storage: tracked.storage });
  assert.deepEqual(fresh.getBest(makeGroup()), rChampion);
  assert.deepEqual(fresh.getHistory(makeGroup()), [rChampion, rInitial]);
});

test('CONFLICT-05: stale save cannot delete newly added unrelated groups', () => {
  const tracked = createTrackedFakeStorage();
  const adapterA = new LocalStorageAdapter({ storage: tracked.storage });
  const adapterB = new LocalStorageAdapter({ storage: tracked.storage });

  const circleResult = makeResult({
    gameId: 'perfect-circle',
    scale: 250,
    unit: 'px',
    rawError: 5,
  });
  assert.equal(adapterA.saveResult(circleResult).persisted, true);

  const staleSave = adapterB.saveResult(makeResult({ rawError: 12 }));
  assert.equal(staleSave.persisted, false);
  assert.equal(staleSave.status.reason, 'conflict');

  const fresh = new LocalStorageAdapter({ storage: tracked.storage });
  assert.equal(fresh.getGroups().length, 1);
  assert.deepEqual(fresh.getBest(getRecordGroup(circleResult)), circleResult);
});

test('CONFLICT-06: stale clearGroup cannot overwrite newer data', () => {
  const tracked = createTrackedFakeStorage();
  const adapterA = new LocalStorageAdapter({ storage: tracked.storage });
  const r1 = makeResult({ rawError: 25, playedAt: '2026-12-22T10:00:00.000Z' });
  adapterA.saveResult(r1);

  const adapterB = new LocalStorageAdapter({ storage: tracked.storage });
  const r2 = makeResult({ rawError: 3, playedAt: '2026-12-22T10:01:00.000Z' });
  adapterA.saveResult(r2);

  const setCountBefore = tracked.calls.setItem.length;
  const staleClearGroup = adapterB.clearGroup(makeGroup());
  assert.equal(staleClearGroup.cleared, true);
  assert.equal(staleClearGroup.persisted, false);
  assert.equal(staleClearGroup.status.reason, 'conflict');
  assert.equal(tracked.calls.setItem.length, setCountBefore);

  const fresh = new LocalStorageAdapter({ storage: tracked.storage });
  assert.deepEqual(fresh.getBest(makeGroup()), r2);
  assert.equal(fresh.getHistory(makeGroup()).length, 2);
});

test('CONFLICT-07: stale clearAll cannot remove newer data', () => {
  const tracked = createTrackedFakeStorage();
  const adapterA = new LocalStorageAdapter({ storage: tracked.storage });
  const r1 = makeResult({ rawError: 20, playedAt: '2026-12-22T10:00:00.000Z' });
  adapterA.saveResult(r1);

  const adapterB = new LocalStorageAdapter({ storage: tracked.storage });
  const r2 = makeResult({ rawError: 2, playedAt: '2026-12-22T10:01:00.000Z' });
  adapterA.saveResult(r2);

  const setCountBefore = tracked.calls.setItem.length;
  const removeCountBefore = tracked.calls.removeItem.length;
  const staleClearAll = adapterB.clearAll();
  assert.equal(staleClearAll.cleared, true);
  assert.equal(staleClearAll.persisted, false);
  assert.equal(staleClearAll.status.reason, 'conflict');
  assert.equal(tracked.calls.setItem.length, setCountBefore);
  assert.equal(tracked.calls.removeItem.length, removeCountBefore);

  const fresh = new LocalStorageAdapter({ storage: tracked.storage });
  assert.deepEqual(fresh.getBest(makeGroup()), r2);
});

test('CONFLICT-08: stale clearLegacyHistory cannot overwrite newer data', () => {
  const tracked = createTrackedFakeStorage({
    [LEGACY_STORAGE_KEY_V1]: JSON.stringify([{ g: 0, n: 95 }]),
  });
  const adapterA = new LocalStorageAdapter({ storage: tracked.storage });
  adapterA.migrateLegacyV1();

  const adapterB = new LocalStorageAdapter({ storage: tracked.storage });
  const modern = makeResult({ rawError: 4 });
  adapterA.saveResult(modern);

  const setCountBefore = tracked.calls.setItem.length;
  const staleClearLegacy = adapterB.clearLegacyHistory();
  assert.equal(staleClearLegacy.cleared, true);
  assert.equal(staleClearLegacy.persisted, false);
  assert.equal(staleClearLegacy.status.reason, 'conflict');
  assert.equal(tracked.calls.setItem.length, setCountBefore);

  const fresh = new LocalStorageAdapter({ storage: tracked.storage });
  assert.deepEqual(fresh.getBest(makeGroup()), modern);
  assert.equal(fresh.getLegacyBest('perfect-circle')?.score, 95);
});

test('CONFLICT-09: migrateLegacyV1 detects changed destination and exposes conflict status', () => {
  const tracked = createTrackedFakeStorage({
    [LEGACY_STORAGE_KEY_V1]: JSON.stringify([{ g: 1, n: 97 }]),
  });
  const adapterA = new LocalStorageAdapter({ storage: tracked.storage });
  const adapterB = new LocalStorageAdapter({ storage: tracked.storage });

  const modern = makeResult({ rawError: 9 });
  adapterA.saveResult(modern);

  const setCountBefore = tracked.calls.setItem.length;
  const migOutcome = adapterB.migrateLegacyV1();
  assert.equal(migOutcome.status, 'conflict');
  assert.equal(migOutcome.migrated, false);
  assert.equal(migOutcome.wroteToStorage, false);
  assert.equal(migOutcome.failureReason, 'conflict');
  assert.equal(migOutcome.storageStatus.mode, 'memory');
  assert.equal(migOutcome.storageStatus.reason, 'conflict');
  assert.equal(adapterB.getStorageStatus().reason, 'conflict');
  assert.equal(tracked.calls.setItem.length, setCountBefore);

  const fresh = new LocalStorageAdapter({ storage: tracked.storage });
  assert.deepEqual(fresh.getBest(makeGroup()), modern);
  assert.equal(fresh.getMigrationStatus().status, 'not-migrated');
});

test('CONFLICT-10: initial null snapshot followed by externally created valid V2 triggers conflict', () => {
  const tracked = createTrackedFakeStorage();
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });

  const externalResult = makeResult({ rawError: 6 });
  tracked.rawSet(
    STORAGE_KEY_V2,
    JSON.stringify({
      schemaVersion: 2,
      groups: [
        {
          group: getRecordGroup(externalResult),
          history: [externalResult],
          best: externalResult,
        },
      ],
    }),
  );

  const outcome = adapter.saveResult(makeResult({ rawError: 20 }));
  assert.equal(outcome.persisted, false);
  assert.equal(outcome.status.reason, 'conflict');
  assert.equal(tracked.calls.setItem.length, 0);

  const fresh = new LocalStorageAdapter({ storage: tracked.storage });
  assert.deepEqual(fresh.getBest(makeGroup()), externalResult);
});

test('CONFLICT-11: valid V2 followed by external removal triggers conflict on save, clearGroup, and clearAll', () => {
  const tracked = createTrackedFakeStorage();
  const r1 = makeResult({ rawError: 18 });

  const a1 = new LocalStorageAdapter({ storage: tracked.storage });
  a1.saveResult(r1);
  tracked.rawDelete(STORAGE_KEY_V2);

  const setBefore1 = tracked.calls.setItem.length;
  const saveRes = a1.saveResult(makeResult({ rawError: 5 }));
  assert.equal(saveRes.persisted, false);
  assert.equal(saveRes.status.reason, 'conflict');
  assert.equal(tracked.calls.setItem.length, setBefore1);
  assert.equal(tracked.rawGet(STORAGE_KEY_V2), null);

  // Separate adapter testing clearGroup after external removal
  const a2 = new LocalStorageAdapter({ storage: tracked.storage });
  a2.saveResult(r1);
  tracked.rawDelete(STORAGE_KEY_V2);
  const setBefore2 = tracked.calls.setItem.length;
  const clearGroupRes = a2.clearGroup(makeGroup());
  assert.equal(clearGroupRes.cleared, true);
  assert.equal(clearGroupRes.persisted, false);
  assert.equal(clearGroupRes.status.reason, 'conflict');
  assert.equal(tracked.calls.setItem.length, setBefore2);

  // Separate adapter testing clearAll after external removal
  const a3 = new LocalStorageAdapter({ storage: tracked.storage });
  a3.saveResult(r1);
  tracked.rawDelete(STORAGE_KEY_V2);
  const removeBefore3 = tracked.calls.removeItem.length;
  const clearAllRes = a3.clearAll();
  assert.equal(clearAllRes.cleared, true);
  assert.equal(clearAllRes.persisted, false);
  assert.equal(clearAllRes.status.reason, 'conflict');
  assert.equal(tracked.calls.removeItem.length, removeBefore3);
});

test('CONFLICT-12: valid V2 followed by another valid V2 (migration marker change) triggers conflict', () => {
  const tracked = createTrackedFakeStorage({
    [LEGACY_STORAGE_KEY_V1]: JSON.stringify([{ g: 0, n: 93 }]),
  });
  const adapterA = new LocalStorageAdapter({ storage: tracked.storage });
  const r1 = makeResult({ rawError: 30 });
  adapterA.saveResult(r1);

  const adapterB = new LocalStorageAdapter({ storage: tracked.storage });
  // Adapter A migrates V1 while B holds pre-migration snapshot
  assert.equal(adapterA.migrateLegacyV1().status, 'migrated');

  const staleSave = adapterB.saveResult(makeResult({ rawError: 10 }));
  assert.equal(staleSave.persisted, false);
  assert.equal(staleSave.status.reason, 'conflict');

  const fresh = new LocalStorageAdapter({ storage: tracked.storage });
  assert.equal(fresh.getMigrationStatus().status, 'completed');
  assert.equal(fresh.getLegacyBest('perfect-circle')?.score, 93);
});

test('CONFLICT-13: consecutive saves from the same adapter update baseline and succeed cleanly', () => {
  const tracked = createTrackedFakeStorage();
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });

  const r1 = makeResult({ rawError: 30, playedAt: '2026-12-22T10:00:00.000Z' });
  const r2 = makeResult({ rawError: 15, playedAt: '2026-12-22T10:01:00.000Z' });
  const r3 = makeResult({ rawError: 5, playedAt: '2026-12-22T10:02:00.000Z' });

  assert.equal(adapter.saveResult(r1).persisted, true);
  assert.equal(adapter.saveResult(r2).persisted, true);
  assert.equal(adapter.saveResult(r3).persisted, true);
  assert.deepEqual(adapter.getStorageStatus(), {
    mode: 'persistent',
    isPersistent: true,
    reason: null,
  });

  const fresh = new LocalStorageAdapter({ storage: tracked.storage });
  assert.deepEqual(fresh.getBest(makeGroup()), r3);
  assert.deepEqual(fresh.getHistory(makeGroup()), [r3, r2, r1]);
});

test('CONFLICT-14: successful clearAll followed by a new save from the same adapter succeeds for both unmigrated and migrated paths', () => {
  // Unmigrated path (removeItem -> baseline null -> setItem)
  const tracked1 = createTrackedFakeStorage();
  const adapter1 = new LocalStorageAdapter({ storage: tracked1.storage });
  adapter1.saveResult(makeResult({ rawError: 25 }));
  assert.equal(adapter1.clearAll().persisted, true);

  const postClear1 = makeResult({ rawError: 7 });
  const saved1 = adapter1.saveResult(postClear1);
  assert.equal(saved1.persisted, true);
  assert.deepEqual(new LocalStorageAdapter({ storage: tracked1.storage }).getBest(makeGroup()), postClear1);

  // Migrated path (suppression doc -> baseline suppression JSON -> setItem)
  const tracked2 = createTrackedFakeStorage({
    [LEGACY_STORAGE_KEY_V1]: JSON.stringify([{ g: 0, n: 96 }]),
  });
  const adapter2 = new LocalStorageAdapter({ storage: tracked2.storage });
  assert.equal(adapter2.migrateLegacyV1().status, 'migrated');
  assert.equal(adapter2.clearAll().persisted, true);

  const postClear2 = makeResult({ rawError: 4 });
  const saved2 = adapter2.saveResult(postClear2);
  assert.equal(saved2.persisted, true);

  const fresh2 = new LocalStorageAdapter({ storage: tracked2.storage });
  assert.deepEqual(fresh2.getBest(makeGroup()), postClear2);
  assert.equal(fresh2.getMigrationStatus().status, 'cleared');
});

test('CONFLICT-15: failed writes do not advance synchronization baseline', () => {
  let failWrites = false;
  const tracked = createTrackedFakeStorage(
    {},
    {
      onSetItem() {
        if (failWrites) {
          const err = new Error('Quota exceeded');
          err.name = 'QuotaExceededError';
          throw err;
        }
      },
    },
  );

  const adapterA = new LocalStorageAdapter({ storage: tracked.storage });
  const r1 = makeResult({ rawError: 30, playedAt: '2026-12-22T10:00:00.000Z' });
  assert.equal(adapterA.saveResult(r1).persisted, true);

  // Adapter A experiences a failed write -> baseline must stay at r1
  failWrites = true;
  const r2 = makeResult({ rawError: 10, playedAt: '2026-12-22T10:01:00.000Z' });
  const failed = adapterA.saveResult(r2);
  assert.equal(failed.persisted, false);
  assert.equal(failed.status.reason, 'quota');

  // External adapter B saves r3 while storage recovers
  failWrites = false;
  const adapterB = new LocalStorageAdapter({ storage: tracked.storage });
  const r3 = makeResult({ rawError: 2, playedAt: '2026-12-22T10:02:00.000Z' });
  assert.equal(adapterB.saveResult(r3).persisted, true);

  // Adapter A now calls clearAll -> must detect conflict against r3!
  const setBefore = tracked.calls.setItem.length;
  const removeBefore = tracked.calls.removeItem.length;
  const cleared = adapterA.clearAll();
  assert.equal(cleared.persisted, false);
  assert.equal(cleared.status.reason, 'conflict');
  assert.equal(tracked.calls.setItem.length, setBefore);
  assert.equal(tracked.calls.removeItem.length, removeBefore);
  assert.deepEqual(new LocalStorageAdapter({ storage: tracked.storage }).getBest(makeGroup()), r3);
});

test('CONFLICT-16: conflict returns persisted false and exposes memory fallback with conflict reason', () => {
  const tracked = createTrackedFakeStorage();
  const adapterA = new LocalStorageAdapter({ storage: tracked.storage });
  const adapterB = new LocalStorageAdapter({ storage: tracked.storage });

  adapterA.saveResult(makeResult({ rawError: 20 }));

  const outcome = adapterB.saveResult(makeResult({ rawError: 10 }));
  assert.equal(outcome.persisted, false);
  assert.deepEqual(outcome.status, {
    mode: 'memory',
    isPersistent: false,
    reason: 'conflict',
  });
  assert.deepEqual(adapterB.getStorageStatus(), {
    mode: 'memory',
    isPersistent: false,
    reason: 'conflict',
  });
});

test('CONFLICT-17: conflict preserves newly completed candidate in in-memory store', () => {
  const tracked = createTrackedFakeStorage();
  const adapterA = new LocalStorageAdapter({ storage: tracked.storage });
  const adapterB = new LocalStorageAdapter({ storage: tracked.storage });

  adapterA.saveResult(makeResult({ rawError: 25 }));

  const localCandidate = makeResult({ rawError: 3, playedAt: '2026-12-22T10:05:00.000Z' });
  const outcome = adapterB.saveResult(localCandidate);

  assert.equal(outcome.persisted, false);
  assert.equal(outcome.status.reason, 'conflict');
  assert.deepEqual(adapterB.getBest(makeGroup()), localCandidate);
  assert.deepEqual(adapterB.getHistory(makeGroup()), [localCandidate]);
});

test('CONFLICT-18: repeated stale operations on a conflicted adapter remain blocked', () => {
  const tracked = createTrackedFakeStorage({
    [LEGACY_STORAGE_KEY_V1]: JSON.stringify([{ g: 0, n: 94 }]),
  });
  const adapterA = new LocalStorageAdapter({ storage: tracked.storage });
  adapterA.migrateLegacyV1();
  const rInitial = makeResult({ rawError: 30, playedAt: '2026-12-22T10:00:00.000Z' });
  adapterA.saveResult(rInitial);

  const adapterB = new LocalStorageAdapter({ storage: tracked.storage });

  const rNewer = makeResult({ rawError: 5, playedAt: '2026-12-22T10:01:00.000Z' });
  adapterA.saveResult(rNewer);

  const setCountBefore = tracked.calls.setItem.length;
  const removeCountBefore = tracked.calls.removeItem.length;
  const rawSnapshotBefore = tracked.rawGet(STORAGE_KEY_V2);

  // 1st conflict via saveResult
  const op1 = adapterB.saveResult(makeResult({ rawError: 12 }));
  assert.equal(op1.persisted, false);
  assert.equal(op1.status.reason, 'conflict');

  // Repeated stale operations on B must all stay blocked
  const op2 = adapterB.clearGroup(makeGroup());
  const op3 = adapterB.clearLegacyHistory();
  const op4 = adapterB.clearAll();
  const op5 = adapterB.migrateLegacyV1();

  assert.equal(op2.persisted, false);
  assert.equal(op2.status.reason, 'conflict');
  assert.equal(op3.persisted, false);
  assert.equal(op3.status.reason, 'conflict');
  assert.equal(op4.persisted, false);
  assert.equal(op4.status.reason, 'conflict');
  assert.equal(op5.status, 'conflict');
  assert.equal(op5.wroteToStorage, false);
  assert.equal(tracked.calls.setItem.length, setCountBefore);
  assert.equal(tracked.calls.removeItem.length, removeCountBefore);
  assert.equal(tracked.rawGet(STORAGE_KEY_V2), rawSnapshotBefore);
});

test('CONFLICT-19: fresh adapter loads latest persistent snapshot after another adapter conflicted', () => {
  const tracked = createTrackedFakeStorage();
  const adapterA = new LocalStorageAdapter({ storage: tracked.storage });
  const adapterB = new LocalStorageAdapter({ storage: tracked.storage });

  const newer = makeResult({ rawError: 2 });
  adapterA.saveResult(newer);
  assert.equal(adapterB.saveResult(makeResult({ rawError: 50 })).status.reason, 'conflict');

  const fresh = new LocalStorageAdapter({ storage: tracked.storage });
  assert.deepEqual(fresh.getStorageStatus(), {
    mode: 'persistent',
    isPersistent: true,
    reason: null,
  });
  assert.deepEqual(fresh.getBest(makeGroup()), newer);
  assert.equal(fresh.saveResult(makeResult({ rawError: 1 })).persisted, true);
});

test('CONFLICT-20: unsupported future schema protection takes precedence over conflict and preserves disk', () => {
  const tracked = createTrackedFakeStorage();
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });
  adapter.saveResult(makeResult({ rawError: 20 }));

  const futureDoc = JSON.stringify({ schemaVersion: 99, groups: [] });
  tracked.rawSet(STORAGE_KEY_V2, futureDoc);

  const saveRes = adapter.saveResult(makeResult({ rawError: 5 }));
  assert.equal(saveRes.persisted, false);
  assert.equal(saveRes.status.reason, 'unsupported-version');
  assert.equal(tracked.rawGet(STORAGE_KEY_V2), futureDoc);
});

test('CONFLICT-21: corrupted data protection takes precedence over conflict and preserves disk', () => {
  const tracked = createTrackedFakeStorage();
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });
  adapter.saveResult(makeResult({ rawError: 20 }));

  const corrupted = '{"schemaVersion":2,"groups":[';
  tracked.rawSet(STORAGE_KEY_V2, corrupted);

  const clearRes = adapter.clearAll();
  assert.equal(clearRes.persisted, false);
  assert.equal(clearRes.status.reason, 'corrupted-data');
  assert.equal(tracked.rawGet(STORAGE_KEY_V2), corrupted);
});

test('CONFLICT-22: almost100.playful.v1 remains unchanged byte-for-byte across all conflict scenarios', () => {
  const v1Raw = '[\n  { "g": 0, "n": 95 },\n  { "g": 1, "n": 98 }\n]';
  const tracked = createTrackedFakeStorage({ [LEGACY_STORAGE_KEY_V1]: v1Raw });

  const adapterA = new LocalStorageAdapter({ storage: tracked.storage });
  adapterA.migrateLegacyV1();
  const adapterB = new LocalStorageAdapter({ storage: tracked.storage });
  adapterA.clearAll();

  adapterB.saveResult(makeResult({ rawError: 1 }));
  adapterB.clearAll();
  adapterB.migrateLegacyV1();

  assert.equal(tracked.rawGet(LEGACY_STORAGE_KEY_V1), v1Raw);
  assert.equal(
    tracked.calls.setItem.some((c) => c.key === LEGACY_STORAGE_KEY_V1),
    false,
  );
  assert.equal(tracked.calls.removeItem.includes(LEGACY_STORAGE_KEY_V1), false);
});

test('CONFLICT-23: unrelated storage keys remain untouched and storage.clear() is never called', () => {
  const tracked = createTrackedFakeStorage({
    'app.theme': 'playful',
    'other.feature': 'enabled',
  });
  const adapterA = new LocalStorageAdapter({ storage: tracked.storage });
  const adapterB = new LocalStorageAdapter({ storage: tracked.storage });

  adapterA.saveResult(makeResult({ rawError: 10 }));
  adapterB.saveResult(makeResult({ rawError: 5 }));
  adapterB.clearAll();

  assert.equal(tracked.calls.clear, 0);
  assert.equal(tracked.rawGet('app.theme'), 'playful');
  assert.equal(tracked.rawGet('other.feature'), 'enabled');
});

test('CONFLICT-24: verifies zero setItem and zero removeItem calls occur during conflict paths', () => {
  const tracked = createTrackedFakeStorage({
    [LEGACY_STORAGE_KEY_V1]: JSON.stringify([{ g: 0, n: 95 }]),
  });
  const adapterA = new LocalStorageAdapter({ storage: tracked.storage });
  adapterA.migrateLegacyV1();

  const adapterB = new LocalStorageAdapter({ storage: tracked.storage });
  adapterA.saveResult(makeResult({ rawError: 9 }));

  const setsBefore = tracked.calls.setItem.length;
  const removesBefore = tracked.calls.removeItem.length;

  assert.equal(adapterB.saveResult(makeResult({ rawError: 4 })).persisted, false);
  assert.equal(adapterB.clearLegacyHistory().persisted, false);
  assert.equal(adapterB.clearAll().persisted, false);
  assert.equal(adapterB.migrateLegacyV1().wroteToStorage, false);

  assert.equal(tracked.calls.setItem.length, setsBefore);
  assert.equal(tracked.calls.removeItem.length, removesBefore);
});
