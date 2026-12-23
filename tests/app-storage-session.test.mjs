import test from 'node:test';
import assert from 'node:assert/strict';
import { createGameResult } from '../src/core/results/index.ts';
import {
  AppStorageSession,
  LEGACY_STORAGE_KEY_V1,
  STORAGE_KEY_V2,
} from '../src/core/storage/index.ts';

function createFakeStorage(initial = {}, hooks = {}) {
  const data = new Map(Object.entries(initial));
  const counts = { get: 0, set: 0, remove: 0 };
  return {
    counts,
    getItem(key) {
      counts.get += 1;
      if (hooks.onGetItem) {
        hooks.onGetItem(key, data);
      }
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      counts.set += 1;
      if (hooks.onSetItem) {
        hooks.onSetItem(key, value, data);
      }
      data.set(key, String(value));
    },
    removeItem(key) {
      counts.remove += 1;
      if (hooks.onRemoveItem) {
        hooks.onRemoveItem(key, data);
      }
      data.delete(key);
    },
  };
}

function makeTimerResult(rawError, playedAt = '2026-12-23T05:00:00.000Z') {
  return createGameResult({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError,
    scale: 10000,
    unit: 'ms',
    playedAt,
    summaryText: `Lệch ${rawError} ms`,
    meta: {
      elapsedMs: 10000 + rawError,
      deltaMs: rawError,
      targetMs: 10000,
    },
  });
}

test('SESS-01: explicit initialization migrates V1 once and preserves V1 byte-for-byte', () => {
  const rawV1 = JSON.stringify([{ g: 0, n: 91.25 }, { g: 2, n: 100 }]);
  const fake = createFakeStorage({ [LEGACY_STORAGE_KEY_V1]: rawV1 });
  const session = new AppStorageSession({ storage: fake });

  assert.equal(session.isInitialized(), false);
  const outcome = session.ensureInitialized();
  assert.equal(session.isInitialized(), true);
  assert.equal(outcome.status, 'migrated');
  assert.equal(outcome.wroteToStorage, true);
  assert.equal(fake.getItem(LEGACY_STORAGE_KEY_V1), rawV1);
  assert.equal(session.getAdapter().getLegacyBest('perfect-circle')?.score, 91.25);
  assert.equal(session.getAdapter().getLegacyBest('perfect-second')?.score, 100);
});

test('SESS-02: repeated ensureInitialized calls (Strict Mode remounts) are strictly idempotent without extra writes', () => {
  const rawV1 = JSON.stringify([{ g: 1, n: 88.5 }]);
  const fake = createFakeStorage({ [LEGACY_STORAGE_KEY_V1]: rawV1 });
  const session = new AppStorageSession({ storage: fake });

  const first = session.ensureInitialized();
  const setsAfterFirst = fake.counts.set;
  const revAfterFirst = session.getRevision();

  for (let i = 0; i < 5; i += 1) {
    const again = session.ensureInitialized();
    assert.equal(again, first);
  }

  assert.equal(fake.counts.set, setsAfterFirst);
  assert.equal(session.getRevision(), revAfterFirst);
});

test('SESS-03: preserves existing modern V2 records during V1 migration', () => {
  const rawV1 = JSON.stringify([{ g: 2, n: 95 }]);
  const fake = createFakeStorage({ [LEGACY_STORAGE_KEY_V1]: rawV1 });

  // Pre-seed modern V2 result prior to migration
  const preSession = new AppStorageSession({ storage: fake });
  preSession.getAdapter().saveResult(makeTimerResult(20));

  const freshSession = new AppStorageSession({ storage: fake });
  const outcome = freshSession.ensureInitialized();
  assert.equal(outcome.status, 'migrated');

  const group = {
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    unit: 'ms',
  };
  assert.equal(freshSession.getAdapter().getBest(group)?.rawError, 20);
  assert.equal(freshSession.getAdapter().getLegacyBest('perfect-second')?.score, 95);
});

test('SESS-04: clearing legacy history suppresses re-import across new sessions and reloads', () => {
  const rawV1 = JSON.stringify([{ g: 0, n: 96 }]);
  const fake = createFakeStorage({ [LEGACY_STORAGE_KEY_V1]: rawV1 });

  const session1 = new AppStorageSession({ storage: fake });
  session1.ensureInitialized();
  const clearOutcome = session1.getAdapter().clearLegacyHistory();
  assert.equal(clearOutcome.cleared, true);
  assert.equal(clearOutcome.persisted, true);

  const session2 = new AppStorageSession({ storage: fake });
  const secondOutcome = session2.ensureInitialized();
  assert.equal(secondOutcome.status, 'already-migrated');
  assert.equal(secondOutcome.wroteToStorage, false);
  assert.equal(session2.getAdapter().getMigrationStatus().isSuppressed, true);
  assert.equal(session2.getAdapter().getLegacyHistory('perfect-circle').length, 0);
  assert.equal(fake.getItem(LEGACY_STORAGE_KEY_V1), rawV1);
});

test('SESS-05: clearAll clears modern groups, preserves clearing suppression, and preserves unrelated keys', () => {
  const rawV1 = JSON.stringify([{ g: 2, n: 93 }]);
  const fake = createFakeStorage({
    [LEGACY_STORAGE_KEY_V1]: rawV1,
    other_key: 'untouched',
  });
  const session = new AppStorageSession({ storage: fake });
  session.ensureInitialized();
  session.getAdapter().saveResult(makeTimerResult(15));

  const outcome = session.getAdapter().clearAll();
  assert.equal(outcome.cleared, true);
  assert.equal(outcome.persisted, true);
  assert.equal(session.getAdapter().getGroups().length, 0);
  assert.equal(session.getAdapter().getLegacyHistory('perfect-second').length, 0);
  assert.equal(fake.getItem('other_key'), 'untouched');
  assert.equal(fake.getItem(LEGACY_STORAGE_KEY_V1), rawV1);

  const reloaded = new AppStorageSession({ storage: fake });
  reloaded.ensureInitialized();
  assert.equal(reloaded.getAdapter().getGroups().length, 0);
  assert.equal(reloaded.getAdapter().getLegacyHistory('perfect-second').length, 0);
});

test('SESS-06: clearGroup removes only targeted group while keeping other groups and legacy intact', () => {
  const rawV1 = JSON.stringify([{ g: 0, n: 90 }]);
  const fake = createFakeStorage({ [LEGACY_STORAGE_KEY_V1]: rawV1 });
  const session = new AppStorageSession({ storage: fake });
  session.ensureInitialized();

  const mouseRes = makeTimerResult(30, '2026-12-23T05:00:00.000Z');
  const kbRes = createGameResult({
    ...mouseRes,
    inputType: 'keyboard',
    rawError: 10,
  });
  session.getAdapter().saveResult(mouseRes);
  session.getAdapter().saveResult(kbRes);

  const outcome = session.getAdapter().clearGroup({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    unit: 'ms',
  });
  assert.equal(outcome.cleared, true);
  assert.equal(outcome.persisted, true);
  assert.equal(session.getAdapter().getGroups().length, 1);
  assert.equal(session.getAdapter().getGroups()[0].inputType, 'keyboard');
  assert.equal(session.getAdapter().getLegacyBest('perfect-circle')?.score, 90);
});

test('SESS-07: does not automatically retry writes after a migration or save conflict', () => {
  const rawV1 = JSON.stringify([{ g: 0, n: 94 }]);
  const fake = createFakeStorage({ [LEGACY_STORAGE_KEY_V1]: rawV1 });
  const session = new AppStorageSession({ storage: fake });

  // External tab writes V2 after session constructed but before ensureInitialized
  const externalDoc = JSON.stringify({ schemaVersion: 2, groups: [] });
  fake.setItem(STORAGE_KEY_V2, externalDoc);
  const setsBeforeInit = fake.counts.set;

  const first = session.ensureInitialized();
  assert.equal(first.status, 'conflict');
  assert.equal(first.wroteToStorage, false);
  assert.equal(fake.counts.set, setsBeforeInit);

  // Subsequent ensureInitialized must NOT retry
  const second = session.ensureInitialized();
  assert.equal(second.status, 'conflict');
  assert.equal(fake.counts.set, setsBeforeInit);
  assert.equal(fake.getItem(STORAGE_KEY_V2), externalDoc);
});

test('SESS-08: reloadFromStorage explicitly syncs external changes without touching V1', () => {
  const fake = createFakeStorage();
  const session = new AppStorageSession({ storage: fake });
  session.ensureInitialized();

  // External tab writes a new modern result
  const externalResult = makeTimerResult(8);
  fake.setItem(
    STORAGE_KEY_V2,
    JSON.stringify({
      schemaVersion: 2,
      groups: [
        {
          group: {
            gameId: 'perfect-second',
            rulesVersion: 1,
            scoringVersion: 1,
            difficulty: 'standard',
            inputType: 'mouse',
            unit: 'ms',
          },
          history: [externalResult],
          best: externalResult,
        },
      ],
    }),
  );

  // Local save triggers conflict
  const localSave = session.getAdapter().saveResult(makeTimerResult(40));
  assert.equal(localSave.persisted, false);
  assert.equal(localSave.status.reason, 'conflict');

  // Explicit reload replaces temporary state with external persistent state
  session.reloadFromStorage();
  assert.equal(session.getAdapter().getStorageStatus().isPersistent, true);
  assert.equal(session.getAdapter().getGroups().length, 1);
  assert.equal(
    session.getAdapter().getBest(session.getAdapter().getGroups()[0])?.rawError,
    8,
  );
});

test('SESS-09: handles unavailable and SecurityError storage without crashing and reports temporary status', () => {
  const nullSession = new AppStorageSession({ storage: null });
  const nullInit = nullSession.ensureInitialized();
  assert.equal(nullInit.status, 'storage-unavailable');
  assert.equal(nullSession.getAdapter().getStorageStatus().isPersistent, false);

  const secStorage = {
    getItem() {
      const err = new Error('Blocked');
      err.name = 'SecurityError';
      throw err;
    },
    setItem() {
      const err = new Error('Blocked');
      err.name = 'SecurityError';
      throw err;
    },
    removeItem() {
      const err = new Error('Blocked');
      err.name = 'SecurityError';
      throw err;
    },
  };
  const secSession = new AppStorageSession({ storage: secStorage });
  const secInit = secSession.ensureInitialized();
  assert.equal(secInit.status, 'storage-unavailable');
  assert.equal(secInit.failureReason, 'security');

  // Gameplay saves still work in memory fallback
  const saveOut = secSession.getAdapter().saveResult(makeTimerResult(25));
  assert.equal(saveOut.persisted, false);
  assert.equal(secSession.getAdapter().getGroups().length, 1);
});

test('SESS-10: subscribers receive notifications on init, save, clear, and reload', () => {
  const fake = createFakeStorage();
  const session = new AppStorageSession({ storage: fake });
  let notifications = 0;
  const unsubscribe = session.subscribe(() => {
    notifications += 1;
  });

  session.ensureInitialized();
  assert.equal(notifications, 1);

  session.getAdapter().saveResult(makeTimerResult(12));
  assert.equal(notifications, 2);

  session.getAdapter().clearAll();
  assert.equal(notifications, 3);

  session.reloadFromStorage();
  assert.equal(notifications, 4);

  unsubscribe();
  session.getAdapter().saveResult(makeTimerResult(10));
  assert.equal(notifications, 4);
});

test('SESS-11: clearing when QuotaExceededError occurs reports persisted=false', () => {
  const fake = createFakeStorage({}, {
    onSetItem() {
      const err = new Error('QuotaExceededError');
      err.name = 'QuotaExceededError';
      throw err;
    },
  });
  const session = new AppStorageSession({ storage: fake });
  session.ensureInitialized();
  session.getAdapter().saveResult(makeTimerResult(19));

  const outcome = session.getAdapter().clearGroup({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    unit: 'ms',
  });
  assert.equal(outcome.cleared, true);
  assert.equal(outcome.persisted, false);
  assert.equal(outcome.status.reason, 'quota');
});
