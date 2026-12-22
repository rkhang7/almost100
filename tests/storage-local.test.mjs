import test from 'node:test';
import assert from 'node:assert/strict';
import { createGameResult } from '../src/core/results/index.ts';
import {
  LocalStorageAdapter,
  STORAGE_KEY_V2,
  STORAGE_SCHEMA_VERSION,
  createStorageAdapter,
} from '../src/core/storage/index.ts';

function createFakeStorage(initialEntries = {}, hooks = {}) {
  const data = new Map(Object.entries(initialEntries));
  let clearAllCalled = false;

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
    clear() {
      clearAllCalled = true;
      data.clear();
    },
    snapshot() {
      return new Map(data);
    },
    wasClearCalled() {
      return clearAllCalled;
    },
  };
}

function makeResult(overrides = {}) {
  return createGameResult({
    gameId: 'find-center',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 5,
    scale: 250,
    unit: 'px',
    playedAt: '2026-12-20T10:00:00.000Z',
    seed: 'seed-1',
    summaryText: '5 px from center',
    meta: { round: 1 },
    ...overrides,
  });
}

function makeGroup(overrides = {}) {
  return {
    gameId: 'find-center',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    unit: 'px',
    ...overrides,
  };
}

test('LOCAL-01: initializes cleanly on empty storage in persistent mode without writing eagerly', () => {
  const fake = createFakeStorage();
  const adapter = new LocalStorageAdapter({ storage: fake });

  assert.deepEqual(adapter.getStorageStatus(), {
    mode: 'persistent',
    isPersistent: true,
    reason: null,
  });
  assert.deepEqual(adapter.getGroups(), []);
  assert.equal(fake.getItem(STORAGE_KEY_V2), null);
});

test('LOCAL-02: saves results and reloads history and personal best across instances', () => {
  const fake = createFakeStorage();
  const adapter1 = new LocalStorageAdapter({ storage: fake });

  const r1 = makeResult({ rawError: 15, playedAt: '2026-12-20T10:00:00.000Z' });
  const r2 = makeResult({ rawError: 4, playedAt: '2026-12-20T10:01:00.000Z' });
  const r3 = makeResult({ rawError: 9, playedAt: '2026-12-20T10:02:00.000Z' });

  assert.equal(adapter1.saveResult(r1).persisted, true);
  assert.equal(adapter1.saveResult(r2).persisted, true);
  assert.equal(adapter1.saveResult(r3).persisted, true);

  const adapter2 = new LocalStorageAdapter({ storage: fake });
  assert.deepEqual(adapter2.getStorageStatus(), {
    mode: 'persistent',
    isPersistent: true,
    reason: null,
  });
  assert.deepEqual(adapter2.getBest(makeGroup()), r2);
  assert.deepEqual(adapter2.getHistory(makeGroup()), [r3, r2, r1]);
});

test('LOCAL-03: persists V2 schema with schemaVersion separate from scoringVersion', () => {
  const fake = createFakeStorage();
  const adapter = new LocalStorageAdapter({ storage: fake });
  adapter.saveResult(makeResult());

  const raw = fake.getItem(STORAGE_KEY_V2);
  assert.equal(typeof raw, 'string');
  const parsed = JSON.parse(raw);

  assert.equal(parsed.schemaVersion, STORAGE_SCHEMA_VERSION);
  assert.equal(parsed.groups.length, 1);
  assert.equal(parsed.groups[0].group.scoringVersion, 1);
  assert.ok(Array.isArray(parsed.groups[0].history));
  assert.ok(parsed.groups[0].best !== null);
});

test('LOCAL-04: JSON round-trip preserves exact numeric precision and special meta keys including __proto__', () => {
  const fake = createFakeStorage();
  const adapter1 = new LocalStorageAdapter({ storage: fake });

  const specialMeta = JSON.parse('{"__proto__":{"tier":"gold"},"nested":[1,2]}');
  const result = makeResult({
    rawError: Number.MIN_VALUE,
    scale: Number.MAX_VALUE,
    meta: specialMeta,
  });
  adapter1.saveResult(result);

  const adapter2 = new LocalStorageAdapter({ storage: fake });
  const reloaded = adapter2.getBest(makeGroup());
  assert.deepEqual(reloaded, result);
  assert.equal(reloaded?.rawError, Number.MIN_VALUE);
  assert.equal(reloaded?.scale, Number.MAX_VALUE);
  assert.equal(reloaded?.normalizedError, 0);
  assert.equal(reloaded?.isPerfect, false);
  assert.equal(Object.hasOwn(reloaded?.meta ?? {}, '__proto__'), true);
});

test('LOCAL-05: preserves personal best across reload even after 20+ newer worse results evict it from history', () => {
  const fake = createFakeStorage();
  const adapter1 = new LocalStorageAdapter({ storage: fake });
  const best = makeResult({ rawError: 1, playedAt: '2026-12-20T09:00:00.000Z' });
  adapter1.saveResult(best);

  for (let i = 1; i <= 22; i += 1) {
    const sec = String(i).padStart(2, '0');
    adapter1.saveResult(
      makeResult({ rawError: 50 + i, playedAt: `2026-12-20T10:00:${sec}.000Z` }),
    );
  }

  const adapter2 = new LocalStorageAdapter({ storage: fake });
  assert.equal(adapter2.getHistory(makeGroup()).length, 20);
  assert.equal(adapter2.getHistory(makeGroup()).some((r) => r.rawError === 1), false);
  assert.deepEqual(adapter2.getBest(makeGroup()), best);
});

test('LOCAL-06: falls back to memory mode when storage is unavailable or null', () => {
  const adapterNull = new LocalStorageAdapter({ storage: null });
  assert.deepEqual(adapterNull.getStorageStatus(), {
    mode: 'memory',
    isPersistent: false,
    reason: 'unavailable',
  });

  const outcome = adapterNull.saveResult(makeResult());
  assert.equal(outcome.persisted, false);
  assert.equal(adapterNull.getHistory(makeGroup()).length, 1);

  // Without injected storage in Node.js (no browser localStorage)
  const adapterDefault = new LocalStorageAdapter();
  assert.deepEqual(adapterDefault.getStorageStatus(), {
    mode: 'memory',
    isPersistent: false,
    reason: 'unavailable',
  });
});

test('LOCAL-07: handles SecurityError on getItem by entering memory mode with security reason', () => {
  const fake = createFakeStorage({}, {
    onGetItem() {
      const err = new Error('Access denied');
      err.name = 'SecurityError';
      throw err;
    },
  });

  const adapter = new LocalStorageAdapter({ storage: fake });
  assert.deepEqual(adapter.getStorageStatus(), {
    mode: 'memory',
    isPersistent: false,
    reason: 'security',
  });

  const outcome = adapter.saveResult(makeResult());
  assert.equal(outcome.persisted, false);
  assert.equal(adapter.getBest(makeGroup())?.rawError, 5);
});

test('LOCAL-08: handles SecurityError on globalThis.localStorage property access safely', () => {
  const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      const err = new Error('Blocked');
      err.name = 'SecurityError';
      throw err;
    },
  });

  try {
    const adapter = new LocalStorageAdapter();
    assert.deepEqual(adapter.getStorageStatus(), {
      mode: 'memory',
      isPersistent: false,
      reason: 'security',
    });
  } finally {
    if (originalDescriptor) {
      Object.defineProperty(globalThis, 'localStorage', originalDescriptor);
    } else {
      delete globalThis.localStorage;
    }
  }
});

test('LOCAL-09: handles QuotaExceededError on setItem, switches to memory, and retains prior + new results', () => {
  const initial = makeResult({ rawError: 20, playedAt: '2026-12-20T09:00:00.000Z' });
  let writes = 0;
  const fake = createFakeStorage({}, {
    onSetItem() {
      writes += 1;
      if (writes > 1) {
        const err = new Error('Quota exceeded');
        err.name = 'QuotaExceededError';
        throw err;
      }
    },
  });

  const adapter = new LocalStorageAdapter({ storage: fake });
  assert.equal(adapter.saveResult(initial).persisted, true);

  const better = makeResult({ rawError: 3, playedAt: '2026-12-20T09:05:00.000Z' });
  const outcome = adapter.saveResult(better);

  assert.equal(outcome.persisted, false);
  assert.deepEqual(outcome.status, {
    mode: 'memory',
    isPersistent: false,
    reason: 'quota',
  });
  assert.deepEqual(adapter.getBest(makeGroup()), better);
  assert.deepEqual(adapter.getHistory(makeGroup()), [better, initial]);
});

test('LOCAL-10: handles generic read failure on getItem', () => {
  const fake = createFakeStorage({}, {
    onGetItem() {
      throw new Error('Disk read error');
    },
  });

  const adapter = new LocalStorageAdapter({ storage: fake });
  assert.deepEqual(adapter.getStorageStatus(), {
    mode: 'memory',
    isPersistent: false,
    reason: 'unavailable',
  });
});

test('LOCAL-11: handles generic write failure on setItem and retains existing + new results in memory', () => {
  const r1 = makeResult({ rawError: 18, playedAt: '2026-12-20T09:00:00.000Z' });
  let allowWrites = true;
  const fake = createFakeStorage({}, {
    onSetItem() {
      if (!allowWrites) {
        throw new Error('I/O write failure');
      }
    },
  });

  const adapter = new LocalStorageAdapter({ storage: fake });
  assert.equal(adapter.saveResult(r1).persisted, true);

  allowWrites = false;
  const r2 = makeResult({ rawError: 12, playedAt: '2026-12-20T09:05:00.000Z' });
  const outcome = adapter.saveResult(r2);

  assert.equal(outcome.persisted, false);
  assert.deepEqual(outcome.status, {
    mode: 'memory',
    isPersistent: false,
    reason: 'write-failed',
  });
  assert.deepEqual(adapter.getHistory(makeGroup()), [r2, r1]);
  assert.deepEqual(adapter.getBest(makeGroup()), r2);
});

test('LOCAL-12: reports removal failure when removeItem or clearGroup setItem fails', () => {
  const fakeRemoveFail = createFakeStorage({}, {
    onRemoveItem() {
      throw new Error('Cannot remove');
    },
  });
  const adapter1 = new LocalStorageAdapter({ storage: fakeRemoveFail });
  adapter1.saveResult(makeResult());
  const clearAllRes = adapter1.clearAll();
  assert.equal(clearAllRes.cleared, true);
  assert.equal(clearAllRes.persisted, false);
  assert.equal(clearAllRes.status.mode, 'memory');
  assert.equal(clearAllRes.status.reason, 'write-failed');

  let blockWrite = false;
  const fakeSetFail = createFakeStorage({}, {
    onSetItem() {
      if (blockWrite) {
        const err = new Error('Quota on clearGroup');
        err.name = 'QuotaExceededError';
        throw err;
      }
    },
  });
  const adapter2 = new LocalStorageAdapter({ storage: fakeSetFail });
  adapter2.saveResult(makeResult());
  blockWrite = true;
  const clearGroupRes = adapter2.clearGroup(makeGroup());
  assert.equal(clearGroupRes.cleared, true);
  assert.equal(clearGroupRes.persisted, false);
  assert.equal(clearGroupRes.status.mode, 'memory');
  assert.equal(clearGroupRes.status.reason, 'quota');
});

test('LOCAL-13: detects corrupted JSON and switches to memory mode non-destructively', () => {
  const corruptStrings = [
    '{not valid json',
    'null',
    '[]',
    '{"groups":[]}',
    '{"schemaVersion":"2","groups":[]}',
    '{"schemaVersion":2,"groups":"bad"}',
  ];

  for (const raw of corruptStrings) {
    const fake = createFakeStorage({ [STORAGE_KEY_V2]: raw });
    const adapter = new LocalStorageAdapter({ storage: fake });

    assert.deepEqual(adapter.getStorageStatus(), {
      mode: 'memory',
      isPersistent: false,
      reason: 'corrupted-data',
    });
    assert.deepEqual(adapter.getGroups(), []);
    assert.equal(fake.getItem(STORAGE_KEY_V2), raw);

    // Subsequent saves must stay in memory and not overwrite corrupted data
    const saved = adapter.saveResult(makeResult());
    assert.equal(saved.persisted, false);
    assert.equal(fake.getItem(STORAGE_KEY_V2), raw);
  }
});

test('LOCAL-14: detects unsupported schemaVersion (future or legacy) without overwriting stored data', () => {
  for (const version of [1, 3, 99]) {
    const futureDoc = JSON.stringify({
      schemaVersion: version,
      groups: [{ something: 'future' }],
    });
    const fake = createFakeStorage({ [STORAGE_KEY_V2]: futureDoc });
    const adapter = new LocalStorageAdapter({ storage: fake });

    assert.deepEqual(adapter.getStorageStatus(), {
      mode: 'memory',
      isPersistent: false,
      reason: 'unsupported-version',
    });
    assert.deepEqual(adapter.getGroups(), []);
    assert.equal(fake.getItem(STORAGE_KEY_V2), futureDoc);

    const saved = adapter.saveResult(makeResult());
    assert.equal(saved.persisted, false);
    assert.equal(fake.getItem(STORAGE_KEY_V2), futureDoc);
  }
});

test('LOCAL-15: rejects forged scores, forged isPerfect, cancelled results, invalid timestamps, and unsupported scoringVersion in persisted JSON', () => {
  const valid = makeResult({ rawError: 25, scale: 250 });
  const forgedScore = { ...valid, score: 100 };
  const forgedPerfect = { ...valid, isPerfect: true };
  const forgedNorm = { ...valid, normalizedError: 0 };
  const cancelled = { ...valid, status: 'cancelled' };
  const badTime = { ...valid, playedAt: '2026-12-20T10:00:00Z' };
  const badScoring = { ...valid, scoringVersion: 2 };

  const stored = JSON.stringify({
    schemaVersion: 2,
    groups: [
      {
        group: makeGroup(),
        history: [forgedScore, forgedPerfect, forgedNorm, cancelled, badTime, badScoring, valid],
        best: forgedScore,
      },
    ],
  });

  const fake = createFakeStorage({ [STORAGE_KEY_V2]: stored });
  const adapter = new LocalStorageAdapter({ storage: fake });

  assert.deepEqual(adapter.getHistory(makeGroup()), [valid]);
  assert.deepEqual(adapter.getBest(makeGroup()), valid);
  // Non-destructive on load: original stored document is untouched
  assert.equal(fake.getItem(STORAGE_KEY_V2), stored);
});

test('LOCAL-16: recovers true personal best when persisted best is worse than a valid history entry', () => {
  const worse = makeResult({ rawError: 30, playedAt: '2026-12-20T10:00:00.000Z' });
  const better = makeResult({ rawError: 2, playedAt: '2026-12-20T09:00:00.000Z' });

  const stored = JSON.stringify({
    schemaVersion: 2,
    groups: [
      {
        group: makeGroup(),
        history: [worse, better],
        best: worse,
      },
    ],
  });

  const fake = createFakeStorage({ [STORAGE_KEY_V2]: stored });
  const adapter = new LocalStorageAdapter({ storage: fake });

  assert.deepEqual(adapter.getBest(makeGroup()), better);
  assert.deepEqual(adapter.getHistory(makeGroup()), [worse, better]);
  assert.equal(fake.getItem(STORAGE_KEY_V2), stored);
});

test('LOCAL-17: rejects records belonging to another group and does not fabricate best from invalid data', () => {
  const touchResult = makeResult({ inputType: 'touch', rawError: 1 });
  const stored = JSON.stringify({
    schemaVersion: 2,
    groups: [
      {
        group: makeGroup({ inputType: 'mouse' }),
        history: [touchResult],
        best: touchResult,
      },
    ],
  });

  const fake = createFakeStorage({ [STORAGE_KEY_V2]: stored });
  const adapter = new LocalStorageAdapter({ storage: fake });

  assert.deepEqual(adapter.getHistory(makeGroup({ inputType: 'mouse' })), []);
  assert.equal(adapter.getBest(makeGroup({ inputType: 'mouse' })), null);
});

test('LOCAL-18: merges duplicate group collisions safely and strips unvalidated extra fields', () => {
  const r1 = makeResult({ rawError: 12, playedAt: '2026-12-20T10:00:00.000Z' });
  const r2 = makeResult({ rawError: 3, playedAt: '2026-12-20T10:05:00.000Z' });

  const stored = JSON.stringify({
    schemaVersion: 2,
    groups: [
      {
        group: { ...makeGroup(), extraGroupField: 'drop-me' },
        history: [{ ...r1, extraResultField: 'drop-me-too' }],
        best: r1,
      },
      {
        group: makeGroup(),
        history: [r2],
        best: r2,
      },
    ],
  });

  const fake = createFakeStorage({ [STORAGE_KEY_V2]: stored });
  const adapter = new LocalStorageAdapter({ storage: fake });

  assert.equal(adapter.getGroups().length, 1);
  assert.equal('extraGroupField' in adapter.getGroups()[0], false);
  const history = adapter.getHistory(makeGroup());
  assert.equal(history.length, 2);
  assert.equal('extraResultField' in history[1], false);
  assert.deepEqual(adapter.getBest(makeGroup()), r2);
});

test('LOCAL-19: preserves legacy almost100.playful.v1 key and unrelated application keys across all operations', () => {
  const legacyV1 = JSON.stringify([{ g: 0, n: 98.5 }]);
  const otherAppData = '{"theme":"playful"}';
  const fake = createFakeStorage({
    'almost100.playful.v1': legacyV1,
    'unrelated.app.key': otherAppData,
  });

  const adapter = new LocalStorageAdapter({ storage: fake });
  adapter.saveResult(makeResult({ inputType: 'mouse' }));
  adapter.saveResult(makeResult({ inputType: 'touch' }));
  adapter.clearGroup(makeGroup({ inputType: 'mouse' }));
  adapter.clearAll();

  assert.equal(fake.wasClearCalled(), false);
  assert.equal(fake.getItem('almost100.playful.v1'), legacyV1);
  assert.equal(fake.getItem('unrelated.app.key'), otherAppData);
  assert.equal(fake.getItem(STORAGE_KEY_V2), null);
});

test('LOCAL-20: clearGroup updates persisted storage for remaining groups and clearAll removes V2 key', () => {
  const fake = createFakeStorage();
  const adapter1 = new LocalStorageAdapter({ storage: fake });

  const mouse = makeResult({ inputType: 'mouse', rawError: 10 });
  const touch = makeResult({ inputType: 'touch', rawError: 8 });
  adapter1.saveResult(mouse);
  adapter1.saveResult(touch);

  const clearRes = adapter1.clearGroup(makeGroup({ inputType: 'mouse' }));
  assert.equal(clearRes.cleared, true);
  assert.equal(clearRes.persisted, true);

  const adapter2 = new LocalStorageAdapter({ storage: fake });
  assert.deepEqual(adapter2.getHistory(makeGroup({ inputType: 'mouse' })), []);
  assert.equal(adapter2.getBest(makeGroup({ inputType: 'mouse' })), null);
  assert.deepEqual(adapter2.getBest(makeGroup({ inputType: 'touch' })), touch);

  const clearAllRes = adapter2.clearAll();
  assert.equal(clearAllRes.cleared, true);
  assert.equal(clearAllRes.persisted, true);
  assert.equal(fake.getItem(STORAGE_KEY_V2), null);
});

test('LOCAL-21: clearGroup on non-existent group returns cleared false without writing', () => {
  let writeCount = 0;
  const fake = createFakeStorage({}, {
    onSetItem() {
      writeCount += 1;
    },
  });
  const adapter = new LocalStorageAdapter({ storage: fake });
  const res = adapter.clearGroup(makeGroup());

  assert.equal(res.cleared, false);
  assert.equal(res.persisted, true);
  assert.equal(writeCount, 0);
});

test('LOCAL-22: non-empty groups array with zero valid group shapes is treated as corrupted-data', () => {
  const malformed = JSON.stringify({
    schemaVersion: 2,
    groups: ['not-an-object', { group: { gameId: '' }, history: [] }],
  });
  const fake = createFakeStorage({ [STORAGE_KEY_V2]: malformed });
  const adapter = new LocalStorageAdapter({ storage: fake });

  assert.deepEqual(adapter.getStorageStatus(), {
    mode: 'memory',
    isPersistent: false,
    reason: 'corrupted-data',
  });
  assert.equal(fake.getItem(STORAGE_KEY_V2), malformed);
});

test('LOCAL-23: clearGroup in memory fallback mode does not overwrite unsupported stored data', () => {
  const v3Doc = JSON.stringify({ schemaVersion: 3, groups: [] });
  const fake = createFakeStorage({ [STORAGE_KEY_V2]: v3Doc });
  const adapter = new LocalStorageAdapter({ storage: fake });

  adapter.saveResult(makeResult());
  const clearGroupOutcome = adapter.clearGroup(makeGroup());

  assert.equal(clearGroupOutcome.cleared, true);
  assert.equal(clearGroupOutcome.persisted, false);
  assert.equal(clearGroupOutcome.status.reason, 'unsupported-version');
  assert.equal(fake.getItem(STORAGE_KEY_V2), v3Doc);
});

test('LOCAL-24: preserves loaded valid results after mid-session write failure when reload happens', () => {
  const fake = createFakeStorage();
  const adapter1 = new LocalStorageAdapter({ storage: fake });
  const r1 = makeResult({ rawError: 12, playedAt: '2026-12-20T09:00:00.000Z' });
  adapter1.saveResult(r1);

  let failWrites = true;
  const flakyFake = {
    getItem: (k) => fake.getItem(k),
    setItem: (k, v) => {
      if (failWrites) {
        const err = new Error('Quota');
        err.name = 'QuotaExceededError';
        throw err;
      }
      fake.setItem(k, v);
    },
    removeItem: (k) => fake.removeItem(k),
  };

  const adapter2 = new LocalStorageAdapter({ storage: flakyFake });
  const r2 = makeResult({ rawError: 6, playedAt: '2026-12-20T09:05:00.000Z' });
  const outcome = adapter2.saveResult(r2);

  assert.equal(outcome.persisted, false);
  assert.equal(outcome.status.mode, 'memory');
  assert.equal(outcome.status.reason, 'quota');
  assert.deepEqual(adapter2.getHistory(makeGroup()), [r2, r1]);
  assert.deepEqual(adapter2.getBest(makeGroup()), r2);

  // Underlying storage still retains r1 cleanly
  const adapter3 = new LocalStorageAdapter({ storage: fake });
  assert.deepEqual(adapter3.getHistory(makeGroup()), [r1]);
  assert.deepEqual(adapter3.getBest(makeGroup()), r1);
});

test('LOCAL-25: createStorageAdapter factory supports dependency injection and SSR-safe defaults', () => {
  const fake = createFakeStorage();
  const persistent = createStorageAdapter({ storage: fake });
  assert.equal(persistent.getStorageStatus().isPersistent, true);

  const fallback = createStorageAdapter();
  assert.equal(fallback.getStorageStatus().mode, 'memory');
  assert.equal(fallback.getStorageStatus().reason, 'unavailable');
});

test('LOCAL-26: rejects invalid GameResult and RecordGroup inputs in LocalStorageAdapter', () => {
  const fake = createFakeStorage();
  const adapter = new LocalStorageAdapter({ storage: fake });
  const valid = makeResult();

  assert.throws(() => adapter.saveResult({ ...valid, status: 'cancelled' }), TypeError);
  assert.throws(() => adapter.saveResult({ ...valid, score: 100, isPerfect: true }), TypeError);
  assert.throws(() => adapter.getHistory(makeGroup({ difficulty: ' ' })), RangeError);
  assert.throws(() => adapter.getBest(makeGroup({ gameId: '' })), RangeError);
  assert.equal(fake.getItem(STORAGE_KEY_V2), null);
});
