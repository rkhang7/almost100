import test from 'node:test';
import assert from 'node:assert/strict';
import { createGameResult } from '../src/core/results/index.ts';
import {
  LocalStorageAdapter,
  STORAGE_KEY_V2,
  createStorageAdapter,
} from '../src/core/storage/index.ts';

const LEGACY_V1_KEY = 'almost100.playful.v1';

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
          return hooks.onGetItem(key, data);
        }
        return data.has(key) ? data.get(key) : null;
      },
      setItem(key, value) {
        calls.setItem.push({ key, value: String(value) });
        if (hooks.onSetItem) {
          hooks.onSetItem(key, value, data);
        }
        data.set(key, String(value));
      },
      removeItem(key) {
        calls.removeItem.push(key);
        if (hooks.onRemoveItem) {
          hooks.onRemoveItem(key, data);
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

function makeResult(overrides = {}) {
  return createGameResult({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 25,
    scale: 10000,
    unit: 'ms',
    playedAt: '2026-12-22T10:00:00.000Z',
    seed: 'seed-1',
    summaryText: 'Muộn 25 ms',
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

test('PROTECT-01: default adapter uses STORAGE_KEY_V2 exclusively for getItem, setItem, and removeItem', () => {
  const tracked = createTrackedFakeStorage();
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });

  adapter.saveResult(makeResult());
  adapter.clearAll();

  assert.deepEqual(tracked.calls.getItem, [STORAGE_KEY_V2, STORAGE_KEY_V2, STORAGE_KEY_V2]);
  assert.deepEqual(
    tracked.calls.setItem.map((c) => c.key),
    [STORAGE_KEY_V2],
  );
  assert.deepEqual(tracked.calls.removeItem, [STORAGE_KEY_V2]);
  assert.equal(tracked.calls.clear, 0);
});

test('PROTECT-02: explicit V1 storageKey cannot redirect reads and rejects before any storage call', () => {
  const legacyV1 = '[{"g":0,"n":99.1}]';
  const tracked = createTrackedFakeStorage({ [LEGACY_V1_KEY]: legacyV1 });

  assert.throws(
    () => new LocalStorageAdapter({ storage: tracked.storage, storageKey: LEGACY_V1_KEY }),
    RangeError,
  );
  assert.deepEqual(tracked.calls.getItem, []);
  assert.deepEqual(tracked.calls.setItem, []);
  assert.deepEqual(tracked.calls.removeItem, []);
  assert.equal(tracked.rawGet(LEGACY_V1_KEY), legacyV1);
});

test('PROTECT-03: explicit V1 storageKey cannot redirect writes via constructor or createStorageAdapter', () => {
  const legacyV1 = '[{"g":1,"n":95.0}]';
  const tracked = createTrackedFakeStorage({ [LEGACY_V1_KEY]: legacyV1 });

  assert.throws(
    () => createStorageAdapter({ storage: tracked.storage, storageKey: LEGACY_V1_KEY }),
    RangeError,
  );
  assert.equal(tracked.calls.getItem.length, 0);
  assert.equal(tracked.calls.setItem.length, 0);
  assert.equal(tracked.rawGet(LEGACY_V1_KEY), legacyV1);
});

test('PROTECT-04: explicit V1 storageKey cannot redirect removal', () => {
  const legacyV1 = '[{"g":2,"n":98.5}]';
  const tracked = createTrackedFakeStorage({ [LEGACY_V1_KEY]: legacyV1 });

  assert.throws(
    () => new LocalStorageAdapter({ storage: tracked.storage, storageKey: LEGACY_V1_KEY }),
    RangeError,
  );
  assert.equal(tracked.calls.removeItem.length, 0);
  assert.equal(tracked.calls.clear, 0);
  assert.equal(tracked.rawGet(LEGACY_V1_KEY), legacyV1);
});

test('PROTECT-05: arbitrary or malformed storageKey configuration is rejected before any storage operation', () => {
  const tracked = createTrackedFakeStorage({ 'other.app.key': 'preserve-me' });

  for (const badKey of ['other.app.key', '', 'almost100.playful.v3']) {
    assert.throws(
      () => new LocalStorageAdapter({ storage: tracked.storage, storageKey: badKey }),
      RangeError,
    );
  }
  for (const nonStringKey of [undefined, null, 123, {}]) {
    assert.throws(
      () => new LocalStorageAdapter({ storage: tracked.storage, storageKey: nonStringKey }),
      TypeError,
    );
  }

  assert.deepEqual(tracked.calls.getItem, []);
  assert.deepEqual(tracked.calls.setItem, []);
  assert.deepEqual(tracked.calls.removeItem, []);
  assert.equal(tracked.rawGet('other.app.key'), 'preserve-me');
});

test('PROTECT-06: legacy V1 key survives saveResult untouched', () => {
  const legacyV1 = '[{"g":0,"n":99.0}]';
  const tracked = createTrackedFakeStorage({ [LEGACY_V1_KEY]: legacyV1 });
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });

  const outcome = adapter.saveResult(makeResult());
  assert.equal(outcome.persisted, true);
  assert.equal(tracked.calls.getItem.includes(LEGACY_V1_KEY), false);
  assert.equal(tracked.calls.setItem.some((c) => c.key === LEGACY_V1_KEY), false);
  assert.equal(tracked.rawGet(LEGACY_V1_KEY), legacyV1);
});

test('PROTECT-07: legacy V1 key survives clearGroup untouched', () => {
  const legacyV1 = '[{"g":1,"n":97.5}]';
  const tracked = createTrackedFakeStorage({ [LEGACY_V1_KEY]: legacyV1 });
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });

  adapter.saveResult(makeResult({ inputType: 'mouse' }));
  adapter.saveResult(makeResult({ inputType: 'touch' }));
  const cleared = adapter.clearGroup(makeGroup({ inputType: 'mouse' }));

  assert.equal(cleared.cleared, true);
  assert.equal(cleared.persisted, true);
  assert.equal(tracked.calls.setItem.some((c) => c.key === LEGACY_V1_KEY), false);
  assert.equal(tracked.calls.removeItem.includes(LEGACY_V1_KEY), false);
  assert.equal(tracked.rawGet(LEGACY_V1_KEY), legacyV1);
});

test('PROTECT-08: legacy V1 key survives clearAll untouched and clear() is never invoked', () => {
  const legacyV1 = '[{"g":2,"n":99.63}]';
  const tracked = createTrackedFakeStorage({ [LEGACY_V1_KEY]: legacyV1 });
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });

  adapter.saveResult(makeResult());
  const cleared = adapter.clearAll();

  assert.equal(cleared.cleared, true);
  assert.equal(cleared.persisted, true);
  assert.equal(tracked.calls.clear, 0);
  assert.deepEqual(tracked.calls.removeItem, [STORAGE_KEY_V2]);
  assert.equal(tracked.rawGet(LEGACY_V1_KEY), legacyV1);
});

test('PROTECT-09: unrelated application keys survive clearAll untouched', () => {
  const tracked = createTrackedFakeStorage({
    'user.preferences': '{"lang":"vi"}',
    'analytics.session': 'abc-123',
  });
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });

  adapter.saveResult(makeResult());
  const cleared = adapter.clearAll();

  assert.equal(cleared.persisted, true);
  assert.equal(tracked.calls.clear, 0);
  assert.equal(tracked.rawGet('user.preferences'), '{"lang":"vi"}');
  assert.equal(tracked.rawGet('analytics.session'), 'abc-123');
});

test('PROTECT-10: unsupported future schema survives clearAll without removeItem or setItem', () => {
  const futureDoc = JSON.stringify({ schemaVersion: 3, groups: [{ future: true }] });
  const tracked = createTrackedFakeStorage({ [STORAGE_KEY_V2]: futureDoc });
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });

  assert.deepEqual(adapter.getStorageStatus(), {
    mode: 'memory',
    isPersistent: false,
    reason: 'unsupported-version',
  });

  const cleared = adapter.clearAll();
  assert.equal(cleared.cleared, true);
  assert.equal(cleared.persisted, false);
  assert.deepEqual(cleared.status, {
    mode: 'memory',
    isPersistent: false,
    reason: 'unsupported-version',
  });
  assert.deepEqual(tracked.calls.removeItem, []);
  assert.deepEqual(tracked.calls.setItem, []);
  assert.equal(tracked.rawGet(STORAGE_KEY_V2), futureDoc);
});

test('PROTECT-11: corrupted JSON survives clearAll without removeItem or setItem', () => {
  const corrupted = '{"schemaVersion":2,"groups":[';
  const tracked = createTrackedFakeStorage({ [STORAGE_KEY_V2]: corrupted });
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });

  assert.equal(adapter.getStorageStatus().reason, 'corrupted-data');

  const cleared = adapter.clearAll();
  assert.equal(cleared.cleared, true);
  assert.equal(cleared.persisted, false);
  assert.deepEqual(cleared.status, {
    mode: 'memory',
    isPersistent: false,
    reason: 'corrupted-data',
  });
  assert.deepEqual(tracked.calls.removeItem, []);
  assert.deepEqual(tracked.calls.setItem, []);
  assert.equal(tracked.rawGet(STORAGE_KEY_V2), corrupted);
});

test('PROTECT-12: failed initial getItem prevents persistent deletion on clearAll', () => {
  const existingDoc = JSON.stringify({ schemaVersion: 2, groups: [] });
  const tracked = createTrackedFakeStorage(
    { [STORAGE_KEY_V2]: existingDoc },
    {
      onGetItem() {
        throw new Error('Transient read failure');
      },
    },
  );
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });

  assert.deepEqual(adapter.getStorageStatus(), {
    mode: 'memory',
    isPersistent: false,
    reason: 'unavailable',
  });

  const cleared = adapter.clearAll();
  assert.equal(cleared.cleared, true);
  assert.equal(cleared.persisted, false);
  assert.deepEqual(cleared.status, {
    mode: 'memory',
    isPersistent: false,
    reason: 'unavailable',
  });
  assert.deepEqual(tracked.calls.removeItem, []);
  assert.deepEqual(tracked.calls.setItem, []);
  assert.equal(tracked.rawGet(STORAGE_KEY_V2), existingDoc);
});

test('PROTECT-13: SecurityError prevents any destructive setItem or removeItem operations', () => {
  const existingDoc = JSON.stringify({ schemaVersion: 2, groups: [] });
  const tracked = createTrackedFakeStorage(
    { [STORAGE_KEY_V2]: existingDoc },
    {
      onGetItem() {
        const err = new Error('Blocked');
        err.name = 'SecurityError';
        throw err;
      },
    },
  );
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });

  const saveRes = adapter.saveResult(makeResult());
  const groupRes = adapter.clearGroup(makeGroup());
  const clearRes = adapter.clearAll();

  assert.equal(saveRes.persisted, false);
  assert.equal(groupRes.persisted, false);
  assert.equal(clearRes.persisted, false);
  assert.equal(clearRes.status.reason, 'security');
  assert.deepEqual(tracked.calls.setItem, []);
  assert.deepEqual(tracked.calls.removeItem, []);
  assert.equal(tracked.rawGet(STORAGE_KEY_V2), existingDoc);
});

test('PROTECT-14: valid V2 clearAll succeeds, removes only V2 key, and preserves V1 and unrelated keys', () => {
  const tracked = createTrackedFakeStorage({
    [LEGACY_V1_KEY]: '[{"g":0,"n":90}]',
    'other.key': 'safe',
  });
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });

  adapter.saveResult(makeResult());
  assert.ok(tracked.rawGet(STORAGE_KEY_V2) !== null);

  const cleared = adapter.clearAll();
  assert.equal(cleared.cleared, true);
  assert.equal(cleared.persisted, true);
  assert.deepEqual(cleared.status, {
    mode: 'persistent',
    isPersistent: true,
    reason: null,
  });
  assert.deepEqual(tracked.calls.removeItem, [STORAGE_KEY_V2]);
  assert.equal(tracked.rawGet(STORAGE_KEY_V2), null);
  assert.equal(tracked.rawGet(LEGACY_V1_KEY), '[{"g":0,"n":90}]');
  assert.equal(tracked.rawGet('other.key'), 'safe');
});

test('PROTECT-15: failed removeItem on valid V2 clearAll reports persisted: false and failure reason', () => {
  const tracked = createTrackedFakeStorage(
    {},
    {
      onRemoveItem() {
        throw new Error('Remove denied');
      },
    },
  );
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });
  adapter.saveResult(makeResult());

  const cleared = adapter.clearAll();
  assert.equal(cleared.cleared, true);
  assert.equal(cleared.persisted, false);
  assert.deepEqual(cleared.status, {
    mode: 'memory',
    isPersistent: false,
    reason: 'write-failed',
  });
  assert.deepEqual(tracked.calls.removeItem, [STORAGE_KEY_V2]);
  assert.ok(tracked.rawGet(STORAGE_KEY_V2) !== null);
});

test('PROTECT-16: in-memory results can still be cleared during protected fallback while preserving persistent data', () => {
  const futureDoc = JSON.stringify({ schemaVersion: 4, groups: [] });
  const tracked = createTrackedFakeStorage({ [STORAGE_KEY_V2]: futureDoc });
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });

  const r1 = makeResult({ rawError: 15 });
  adapter.saveResult(r1);
  assert.equal(adapter.getHistory(makeGroup()).length, 1);
  assert.deepEqual(adapter.getBest(makeGroup()), r1);

  const cleared = adapter.clearAll();
  assert.equal(cleared.cleared, true);
  assert.equal(cleared.persisted, false);
  assert.equal(cleared.status.reason, 'unsupported-version');
  assert.deepEqual(adapter.getHistory(makeGroup()), []);
  assert.equal(adapter.getBest(makeGroup()), null);
  assert.deepEqual(adapter.getGroups(), []);
  assert.equal(tracked.rawGet(STORAGE_KEY_V2), futureDoc);
  assert.deepEqual(tracked.calls.removeItem, []);
  assert.deepEqual(tracked.calls.setItem, []);
});

test('PROTECT-17: future schema introduced after initialization survives clearAll', () => {
  const tracked = createTrackedFakeStorage();
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });
  assert.equal(adapter.saveResult(makeResult()).persisted, true);

  const futureDoc = JSON.stringify({ schemaVersion: 3, groups: [{ newer: 1 }] });
  tracked.rawSet(STORAGE_KEY_V2, futureDoc);

  const cleared = adapter.clearAll();
  assert.equal(cleared.cleared, true);
  assert.equal(cleared.persisted, false);
  assert.deepEqual(cleared.status, {
    mode: 'memory',
    isPersistent: false,
    reason: 'unsupported-version',
  });
  assert.deepEqual(tracked.calls.removeItem, []);
  assert.equal(tracked.rawGet(STORAGE_KEY_V2), futureDoc);
});

test('PROTECT-18: future schema introduced after initialization survives saveResult and clearGroup', () => {
  const tracked = createTrackedFakeStorage();
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });
  const r1 = makeResult({ rawError: 30, playedAt: '2026-12-22T10:00:00.000Z' });
  assert.equal(adapter.saveResult(r1).persisted, true);

  const futureDoc = JSON.stringify({ schemaVersion: 3, groups: [{ newer: 1 }] });
  tracked.rawSet(STORAGE_KEY_V2, futureDoc);
  const setCountBefore = tracked.calls.setItem.length;

  const r2 = makeResult({ rawError: 10, playedAt: '2026-12-22T10:01:00.000Z' });
  const saveRes = adapter.saveResult(r2);

  assert.equal(saveRes.persisted, false);
  assert.deepEqual(saveRes.status, {
    mode: 'memory',
    isPersistent: false,
    reason: 'unsupported-version',
  });
  assert.equal(tracked.calls.setItem.length, setCountBefore);
  assert.equal(tracked.rawGet(STORAGE_KEY_V2), futureDoc);
  assert.deepEqual(adapter.getBest(makeGroup()), r2);

  const clearGroupRes = adapter.clearGroup(makeGroup());
  assert.equal(clearGroupRes.cleared, true);
  assert.equal(clearGroupRes.persisted, false);
  assert.equal(tracked.calls.setItem.length, setCountBefore);
  assert.equal(tracked.rawGet(STORAGE_KEY_V2), futureDoc);
});

test('PROTECT-19: corrupted JSON introduced after initialization survives saveResult and clearAll', () => {
  const tracked = createTrackedFakeStorage();
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });
  assert.equal(adapter.saveResult(makeResult()).persisted, true);

  const corruptedLater = '{corrupted-after-init';
  tracked.rawSet(STORAGE_KEY_V2, corruptedLater);
  const setCountBefore = tracked.calls.setItem.length;

  const saveRes = adapter.saveResult(makeResult({ rawError: 5 }));
  assert.equal(saveRes.persisted, false);
  assert.equal(saveRes.status.reason, 'corrupted-data');
  assert.equal(tracked.calls.setItem.length, setCountBefore);
  assert.equal(tracked.rawGet(STORAGE_KEY_V2), corruptedLater);

  const clearRes = adapter.clearAll();
  assert.equal(clearRes.cleared, true);
  assert.equal(clearRes.persisted, false);
  assert.equal(clearRes.status.reason, 'corrupted-data');
  assert.deepEqual(tracked.calls.removeItem, []);
  assert.equal(tracked.rawGet(STORAGE_KEY_V2), corruptedLater);
});

test('PROTECT-20: partially corrupted V2 document recovers valid entries in memory without discarding stored data on save or clear', () => {
  const valid = makeResult({ rawError: 18 });
  const forged = { ...valid, score: 100, isPerfect: true };
  const partiallyCorrupted = JSON.stringify({
    schemaVersion: 2,
    groups: [
      {
        group: makeGroup(),
        history: [forged, valid],
        best: forged,
      },
    ],
  });

  const tracked = createTrackedFakeStorage({ [STORAGE_KEY_V2]: partiallyCorrupted });
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });

  // Recovers valid data in memory non-destructively
  assert.deepEqual(adapter.getHistory(makeGroup()), [valid]);
  assert.deepEqual(adapter.getBest(makeGroup()), valid);
  assert.deepEqual(adapter.getStorageStatus(), {
    mode: 'memory',
    isPersistent: false,
    reason: 'corrupted-data',
  });

  // Subsequent operations must not silently discard the original stored document
  const saveRes = adapter.saveResult(makeResult({ rawError: 5 }));
  assert.equal(saveRes.persisted, false);
  assert.equal(saveRes.status.reason, 'corrupted-data');
  assert.deepEqual(tracked.calls.setItem, []);
  assert.equal(tracked.rawGet(STORAGE_KEY_V2), partiallyCorrupted);

  const clearRes = adapter.clearAll();
  assert.equal(clearRes.cleared, true);
  assert.equal(clearRes.persisted, false);
  assert.deepEqual(tracked.calls.removeItem, []);
  assert.equal(tracked.rawGet(STORAGE_KEY_V2), partiallyCorrupted);
});

test('PROTECT-21: after quota failure on valid V2, clearAll revalidates stored doc and blocks deletion if future schema appeared', () => {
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
  const adapter = new LocalStorageAdapter({ storage: tracked.storage });
  assert.equal(adapter.saveResult(makeResult({ rawError: 20 })).persisted, true);

  failWrites = true;
  const quotaOutcome = adapter.saveResult(makeResult({ rawError: 10 }));
  assert.equal(quotaOutcome.persisted, false);
  assert.equal(quotaOutcome.status.reason, 'quota');

  // Case 1: future schema arrives before clearAll -> must NOT delete
  const futureDoc = JSON.stringify({ schemaVersion: 3, groups: [] });
  tracked.rawSet(STORAGE_KEY_V2, futureDoc);
  const blockedClear = adapter.clearAll();
  assert.equal(blockedClear.cleared, true);
  assert.equal(blockedClear.persisted, false);
  assert.equal(blockedClear.status.reason, 'unsupported-version');
  assert.deepEqual(tracked.calls.removeItem, []);
  assert.equal(tracked.rawGet(STORAGE_KEY_V2), futureDoc);
});
