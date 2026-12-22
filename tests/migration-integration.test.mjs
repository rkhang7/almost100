import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compareGameResults,
  createGameResult,
  evaluateRecord,
  getRecordGroup,
  isGameResult,
} from '../src/core/results/index.ts';
import {
  LEGACY_STORAGE_KEY_V1,
  LocalStorageAdapter,
  MAX_LEGACY_HISTORY_PER_GAME,
  STORAGE_KEY_V2,
} from '../src/core/storage/index.ts';

function createFakeStorage(initialEntries = {}, hooks = {}) {
  const data = new Map(Object.entries(initialEntries));
  return {
    getItem(key) {
      if (hooks.onGetItem) {
        return hooks.onGetItem(key, data);
      }
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      if (hooks.onSetItem) {
        hooks.onSetItem(key, value, data);
      }
      data.set(key, String(value));
    },
    removeItem(key) {
      if (hooks.onRemoveItem) {
        hooks.onRemoveItem(key, data);
      }
      data.delete(key);
    },
    rawGet(key) {
      return data.has(key) ? data.get(key) : null;
    },
  };
}

function makeModernResult(overrides = {}) {
  return createGameResult({
    gameId: 'perfect-circle',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 10,
    scale: 250,
    unit: 'px',
    playedAt: '2026-12-22T10:00:00.000Z',
    summaryText: '10 px',
    ...overrides,
  });
}

test('MIG-INT-01: migration followed by modern saveResult preserves legacy data', () => {
  const fake = createFakeStorage({
    [LEGACY_STORAGE_KEY_V1]: JSON.stringify([
      { g: 0, n: 98.2 },
      { g: 2, n: 99.5 },
    ]),
  });
  const adapter = new LocalStorageAdapter({ storage: fake });
  assert.equal(adapter.migrateLegacyV1().status, 'migrated');

  const modern = makeModernResult({ rawError: 5 });
  const saved = adapter.saveResult(modern);
  assert.equal(saved.persisted, true);

  assert.equal(adapter.getLegacyBest('perfect-circle')?.score, 98.2);
  assert.equal(adapter.getLegacyBest('perfect-second')?.score, 99.5);
  assert.deepEqual(adapter.getBest(getRecordGroup(modern)), modern);
});

test('MIG-INT-02: migration followed by page reload simulation retains both modern and legacy records', () => {
  const fake = createFakeStorage({
    [LEGACY_STORAGE_KEY_V1]: JSON.stringify([
      { g: 0, n: 92.1 },
      { g: 1, n: 96.4 },
    ]),
  });

  const session1 = new LocalStorageAdapter({ storage: fake });
  assert.equal(session1.migrateLegacyV1().status, 'migrated');
  const modern = makeModernResult({ gameId: 'find-center', rawError: 3 });
  session1.saveResult(modern);

  const session2 = new LocalStorageAdapter({ storage: fake });
  assert.equal(session2.getMigrationStatus().status, 'completed');
  assert.equal(session2.getLegacyBest('perfect-circle')?.score, 92.1);
  assert.equal(session2.getLegacyBest('find-center')?.score, 96.4);
  assert.deepEqual(session2.getBest(getRecordGroup(modern)), modern);
});

test('MIG-INT-03: legacy personal best survives subsequent modern records across reloads', () => {
  const fake = createFakeStorage({
    [LEGACY_STORAGE_KEY_V1]: JSON.stringify([{ g: 0, n: 99.4 }]),
  });
  const adapter1 = new LocalStorageAdapter({ storage: fake });
  adapter1.migrateLegacyV1();

  for (let i = 0; i < 25; i += 1) {
    const sec = String(i).padStart(2, '0');
    adapter1.saveResult(
      makeModernResult({
        rawError: 20 + i,
        playedAt: `2026-12-22T10:00:${sec}.000Z`,
      }),
    );
  }

  const adapter2 = new LocalStorageAdapter({ storage: fake });
  assert.equal(adapter2.getLegacyBest('perfect-circle')?.score, 99.4);
  assert.equal(adapter2.getHistory(getRecordGroup(makeModernResult())).length, 20);
  assert.equal(adapter2.getBest(getRecordGroup(makeModernResult()))?.rawError, 20);
});

test('MIG-INT-04: modern personal best survives subsequent V1 migration', () => {
  const fake = createFakeStorage({
    [LEGACY_STORAGE_KEY_V1]: JSON.stringify([{ g: 0, n: 99.99 }]),
  });
  const adapter1 = new LocalStorageAdapter({ storage: fake });
  const modernBest = makeModernResult({ rawError: 8 });
  adapter1.saveResult(modernBest);

  assert.equal(adapter1.migrateLegacyV1().status, 'migrated');

  const adapter2 = new LocalStorageAdapter({ storage: fake });
  assert.deepEqual(adapter2.getBest(getRecordGroup(modernBest)), modernBest);
  assert.equal(adapter2.getLegacyBest('perfect-circle')?.score, 99.99);
});

test('MIG-INT-05: legacy history survives clearGroup including clearing the last modern group', () => {
  const fake = createFakeStorage({
    [LEGACY_STORAGE_KEY_V1]: JSON.stringify([{ g: 1, n: 97.8 }]),
  });
  const adapter1 = new LocalStorageAdapter({ storage: fake });
  adapter1.migrateLegacyV1();

  const modern = makeModernResult({ gameId: 'find-center', rawError: 4 });
  adapter1.saveResult(modern);
  const clearGroupOutcome = adapter1.clearGroup(getRecordGroup(modern));

  assert.equal(clearGroupOutcome.cleared, true);
  assert.equal(clearGroupOutcome.persisted, true);
  assert.deepEqual(adapter1.getGroups(), []);

  const adapter2 = new LocalStorageAdapter({ storage: fake });
  assert.equal(adapter2.getLegacyBest('find-center')?.score, 97.8);
  assert.equal(adapter2.getLegacyHistory('find-center').length, 1);
  assert.equal(adapter2.getMigrationStatus().status, 'completed');
});

test('MIG-INT-06: maps all three V1 game indices accurately and keeps unknown modern games empty', () => {
  const fake = createFakeStorage({
    [LEGACY_STORAGE_KEY_V1]: JSON.stringify([
      { g: 0, n: 91.1 },
      { g: 1, n: 92.2 },
      { g: 2, n: 93.3 },
    ]),
  });
  const adapter = new LocalStorageAdapter({ storage: fake });
  adapter.migrateLegacyV1();

  assert.equal(adapter.getLegacyBest('perfect-circle')?.score, 91.1);
  assert.equal(adapter.getLegacyBest('find-center')?.score, 92.2);
  assert.equal(adapter.getLegacyBest('perfect-second')?.score, 93.3);
  assert.throws(() => adapter.getLegacyHistory('split-in-half'), RangeError);
  assert.throws(() => adapter.getLegacyBest('split-in-half'), RangeError);
});

test('MIG-INT-07: enforces independent 20-entry history capacity per game across all three games', () => {
  const v1 = [];
  for (let i = 0; i < 24; i += 1) {
    v1.push({ g: 0, n: 60 + i });
    v1.push({ g: 1, n: 65 + i });
    v1.push({ g: 2, n: 70 + i });
  }
  const fake = createFakeStorage({ [LEGACY_STORAGE_KEY_V1]: JSON.stringify(v1) });
  const adapter = new LocalStorageAdapter({ storage: fake });

  const outcome = adapter.migrateLegacyV1();
  assert.equal(outcome.status, 'migrated');
  assert.equal(outcome.counters.validEntries, 72);
  assert.equal(outcome.counters.retainedHistoryEntries, 60);

  for (const gameId of ['perfect-circle', 'find-center', 'perfect-second']) {
    const history = adapter.getLegacyHistory(gameId);
    assert.equal(history.length, MAX_LEGACY_HISTORY_PER_GAME);
    assert.ok(history[0].sourceIndex > history[19].sourceIndex);
  }
});

test('MIG-INT-08: repeated migration across adapter instances is idempotent and preserves sourceIndex', () => {
  const fake = createFakeStorage({
    [LEGACY_STORAGE_KEY_V1]: JSON.stringify([
      { g: 0, n: 80 },
      { g: 0, n: 'bad' },
      { g: 0, n: 95 },
    ]),
  });

  const adapter1 = new LocalStorageAdapter({ storage: fake });
  assert.equal(adapter1.migrateLegacyV1().status, 'migrated');
  const snapshot1 = fake.rawGet(STORAGE_KEY_V2);
  const history1 = adapter1.getLegacyHistory('perfect-circle');

  const adapter2 = new LocalStorageAdapter({ storage: fake });
  const repeatOutcome = adapter2.migrateLegacyV1();
  assert.equal(repeatOutcome.status, 'already-migrated');
  assert.equal(repeatOutcome.wroteToStorage, false);
  assert.equal(fake.rawGet(STORAGE_KEY_V2), snapshot1);
  assert.deepEqual(adapter2.getLegacyHistory('perfect-circle'), history1);
  assert.deepEqual(
    history1.map((r) => r.sourceIndex),
    [2, 0],
  );
});

test('MIG-INT-09: imported legacy data serializes cleanly alongside modern groups in V2', () => {
  const fake = createFakeStorage({
    [LEGACY_STORAGE_KEY_V1]: JSON.stringify([{ g: 2, n: 99.63 }]),
  });
  const adapter = new LocalStorageAdapter({ storage: fake });
  adapter.migrateLegacyV1();
  adapter.saveResult(
    makeModernResult({
      gameId: 'perfect-second',
      scale: 10000,
      unit: 'ms',
      rawError: 37,
    }),
  );

  const rawDoc = JSON.parse(fake.rawGet(STORAGE_KEY_V2));
  assert.equal(rawDoc.schemaVersion, 2);
  assert.equal(rawDoc.groups.length, 1);
  assert.equal(rawDoc.legacy.sourceVersion, 1);
  assert.equal(rawDoc.legacy.migrationVersion, 1);
  assert.equal(rawDoc.legacy.status, 'completed');
  assert.equal(rawDoc.legacy.importedCount, 1);
  assert.equal(rawDoc.legacy.skippedCount, 0);
  assert.equal(rawDoc.legacy.games.length, 1);
});

test('MIG-INT-10: legacy score 100 remains unverified and is rejected by GameResult APIs', () => {
  const fake = createFakeStorage({
    [LEGACY_STORAGE_KEY_V1]: JSON.stringify([{ g: 0, n: 100 }]),
  });
  const adapter = new LocalStorageAdapter({ storage: fake });
  adapter.migrateLegacyV1();

  const legacyBest = adapter.getLegacyBest('perfect-circle');
  assert.ok(legacyBest !== null);
  assert.equal(legacyBest.score, 100);
  assert.equal(legacyBest.source, 'legacy-v1');
  assert.equal(isGameResult(legacyBest), false);
  assert.throws(() => createGameResult(legacyBest), TypeError);
  assert.throws(() => evaluateRecord(legacyBest, null), TypeError);
  assert.throws(
    () => compareGameResults(legacyBest, makeModernResult()),
    TypeError,
  );
});

test('MIG-INT-11: modern perfect score remains valid and independent from legacy 100', () => {
  const fake = createFakeStorage({
    [LEGACY_STORAGE_KEY_V1]: JSON.stringify([{ g: 0, n: 100 }]),
  });
  const adapter1 = new LocalStorageAdapter({ storage: fake });
  adapter1.migrateLegacyV1();

  const modernPerfect = makeModernResult({ rawError: 0 });
  adapter1.saveResult(modernPerfect);

  const adapter2 = new LocalStorageAdapter({ storage: fake });
  const loadedModernBest = adapter2.getBest(getRecordGroup(modernPerfect));
  const loadedLegacyBest = adapter2.getLegacyBest('perfect-circle');

  assert.equal(isGameResult(loadedModernBest), true);
  assert.equal(loadedModernBest?.isPerfect, true);
  assert.equal(loadedModernBest?.score, 100);
  assert.equal(isGameResult(loadedLegacyBest), false);
  assert.equal(loadedLegacyBest?.score, 100);
});

test('MIG-INT-12: legacy read APIs return defensive copies isolating internal state', () => {
  const fake = createFakeStorage({
    [LEGACY_STORAGE_KEY_V1]: JSON.stringify([{ g: 0, n: 95.5 }]),
  });
  const adapter = new LocalStorageAdapter({ storage: fake });
  adapter.migrateLegacyV1();

  const history = adapter.getLegacyHistory('perfect-circle');
  history[0].score = 100;
  history.push({ gameId: 'perfect-circle', score: 99, sourceIndex: 99, source: 'legacy-v1' });

  const best = adapter.getLegacyBest('perfect-circle');
  best.score = 0;

  const status = adapter.getMigrationStatus();
  status.status = 'not-migrated';

  assert.equal(adapter.getLegacyHistory('perfect-circle').length, 1);
  assert.equal(adapter.getLegacyHistory('perfect-circle')[0].score, 95.5);
  assert.equal(adapter.getLegacyBest('perfect-circle')?.score, 95.5);
  assert.equal(adapter.getMigrationStatus().status, 'completed');
});

test('MIG-INT-13: clearLegacyHistory removes imported legacy data, preserves modern data, and suppresses reimport', () => {
  const rawV1 = JSON.stringify([{ g: 0, n: 98.5 }]);
  const fake = createFakeStorage({ [LEGACY_STORAGE_KEY_V1]: rawV1 });
  const adapter1 = new LocalStorageAdapter({ storage: fake });

  adapter1.migrateLegacyV1();
  const modern = makeModernResult({ rawError: 6 });
  adapter1.saveResult(modern);

  const cleared = adapter1.clearLegacyHistory();
  assert.equal(cleared.cleared, true);
  assert.equal(cleared.persisted, true);
  assert.deepEqual(adapter1.getLegacyHistory('perfect-circle'), []);
  assert.equal(adapter1.getLegacyBest('perfect-circle'), null);
  assert.equal(adapter1.getMigrationStatus().status, 'cleared');
  assert.equal(adapter1.getMigrationStatus().isSuppressed, true);
  assert.deepEqual(adapter1.getBest(getRecordGroup(modern)), modern);
  assert.equal(fake.rawGet(LEGACY_STORAGE_KEY_V1), rawV1);

  // Clearing a second time is a no-op
  const secondClear = adapter1.clearLegacyHistory();
  assert.equal(secondClear.cleared, false);
});

test('MIG-INT-14: clearAll after migration removes all records and stores minimal suppression document', () => {
  const rawV1 = JSON.stringify([{ g: 1, n: 96.2 }]);
  const fake = createFakeStorage({ [LEGACY_STORAGE_KEY_V1]: rawV1 });
  const adapter1 = new LocalStorageAdapter({ storage: fake });

  adapter1.migrateLegacyV1();
  const modern = makeModernResult({ gameId: 'find-center', rawError: 4 });
  adapter1.saveResult(modern);

  const clearOutcome = adapter1.clearAll();
  assert.equal(clearOutcome.cleared, true);
  assert.equal(clearOutcome.persisted, true);
  assert.deepEqual(adapter1.getGroups(), []);
  assert.deepEqual(adapter1.getLegacyHistory('find-center'), []);
  assert.equal(adapter1.getLegacyBest('find-center'), null);

  const stored = JSON.parse(fake.rawGet(STORAGE_KEY_V2));
  assert.deepEqual(stored, {
    schemaVersion: 2,
    groups: [],
    legacy: {
      sourceVersion: 1,
      migrationVersion: 1,
      status: 'cleared',
      importedCount: 0,
      skippedCount: 0,
      games: [],
    },
  });
  assert.equal(fake.rawGet(LEGACY_STORAGE_KEY_V1), rawV1);
});

test('MIG-INT-15: no legacy history resurrection after clearLegacyHistory or clearAll across reload and migration retry', () => {
  const rawV1 = JSON.stringify([
    { g: 0, n: 97.1 },
    { g: 2, n: 99.4 },
  ]);
  const fake = createFakeStorage({ [LEGACY_STORAGE_KEY_V1]: rawV1 });

  const session1 = new LocalStorageAdapter({ storage: fake });
  assert.equal(session1.migrateLegacyV1().status, 'migrated');
  assert.equal(session1.clearAll().persisted, true);

  // Page reload simulation + retry migration
  const session2 = new LocalStorageAdapter({ storage: fake });
  assert.equal(session2.getMigrationStatus().status, 'cleared');
  assert.equal(session2.getMigrationStatus().isSuppressed, true);
  assert.deepEqual(session2.getLegacyHistory('perfect-circle'), []);
  assert.equal(session2.getLegacyBest('perfect-circle'), null);

  const retry = session2.migrateLegacyV1();
  assert.equal(retry.status, 'already-migrated');
  assert.equal(retry.migrated, false);
  assert.equal(retry.wroteToStorage, false);
  assert.deepEqual(session2.getLegacyHistory('perfect-circle'), []);
  assert.equal(session2.getLegacyBest('perfect-second'), null);
  assert.equal(fake.rawGet(LEGACY_STORAGE_KEY_V1), rawV1);
});

test('MIG-INT-16: clearLegacyHistory reports persisted false when persistent write fails', () => {
  let failWrite = false;
  const fake = createFakeStorage(
    { [LEGACY_STORAGE_KEY_V1]: '[{"g":0,"n":95}]' },
    {
      onSetItem() {
        if (failWrite) {
          throw new Error('Disk write error');
        }
      },
    },
  );
  const adapter = new LocalStorageAdapter({ storage: fake });
  assert.equal(adapter.migrateLegacyV1().status, 'migrated');

  failWrite = true;
  const clearOutcome = adapter.clearLegacyHistory();
  assert.equal(clearOutcome.cleared, true);
  assert.equal(clearOutcome.persisted, false);
  assert.equal(clearOutcome.status.mode, 'memory');
  assert.equal(clearOutcome.status.reason, 'write-failed');

  // Reloading sees original disk state because failed write did not corrupt disk
  const reloaded = new LocalStorageAdapter({ storage: fake });
  assert.equal(reloaded.getMigrationStatus().status, 'completed');
  assert.equal(reloaded.getLegacyBest('perfect-circle')?.score, 95);
});

test('MIG-INT-17: protected future schema or migration version cannot be overwritten by clear or migrate', () => {
  const futureDoc = JSON.stringify({
    schemaVersion: 2,
    groups: [],
    legacy: {
      sourceVersion: 1,
      migrationVersion: 9,
      status: 'completed',
      games: [],
    },
  });
  const fake = createFakeStorage({
    [STORAGE_KEY_V2]: futureDoc,
    [LEGACY_STORAGE_KEY_V1]: '[{"g":0,"n":95}]',
  });

  const adapter = new LocalStorageAdapter({ storage: fake });
  assert.equal(adapter.getStorageStatus().reason, 'unsupported-version');
  assert.equal(adapter.migrateLegacyV1().status, 'protected-target');
  assert.equal(adapter.clearLegacyHistory().persisted, false);
  assert.equal(adapter.clearAll().persisted, false);
  assert.equal(fake.rawGet(STORAGE_KEY_V2), futureDoc);
});

test('MIG-INT-18: invalid legacy metadata cannot be silently discarded during persistence while valid modern records remain readable', () => {
  const modern = makeModernResult({ rawError: 7 });
  const docWithInvalidLegacy = JSON.stringify({
    schemaVersion: 2,
    groups: [
      {
        group: getRecordGroup(modern),
        history: [modern],
        best: modern,
      },
    ],
    legacy: {
      sourceVersion: 1,
      migrationVersion: 1,
      status: 'completed',
      importedCount: 1,
      skippedCount: 0,
      games: [
        {
          gameId: 'perfect-circle',
          history: [
            {
              gameId: 'perfect-circle',
              score: 150,
              sourceIndex: 0,
              source: 'legacy-v1',
            },
          ],
          best: null,
        },
      ],
    },
  });

  const fake = createFakeStorage({
    [STORAGE_KEY_V2]: docWithInvalidLegacy,
    [LEGACY_STORAGE_KEY_V1]: '[{"g":0,"n":95}]',
  });
  const adapter = new LocalStorageAdapter({ storage: fake });

  assert.deepEqual(adapter.getStorageStatus(), {
    mode: 'memory',
    isPersistent: false,
    reason: 'corrupted-data',
  });
  // Valid modern records recovered safely for read access
  assert.deepEqual(adapter.getBest(getRecordGroup(modern)), modern);
  assert.equal(adapter.getLegacyHistory('perfect-circle').length, 0);

  // Persistence operations must NOT overwrite or discard the stored document
  assert.equal(adapter.saveResult(makeModernResult({ rawError: 3 })).persisted, false);
  assert.equal(adapter.clearGroup(getRecordGroup(modern)).persisted, false);
  assert.equal(adapter.clearAll().persisted, false);
  assert.equal(adapter.migrateLegacyV1().status, 'protected-target');
  assert.equal(fake.rawGet(STORAGE_KEY_V2), docWithInvalidLegacy);
});
