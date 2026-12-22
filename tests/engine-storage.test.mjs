import test from 'node:test';
import assert from 'node:assert/strict';
import { GameEngine } from '../src/core/engine/index.ts';
import {
  LEGACY_STORAGE_KEY_V1,
  LocalStorageAdapter,
  MemoryStorageAdapter,
  STORAGE_KEY_V2,
} from '../src/core/storage/index.ts';
import { getGameById } from '../src/games/index.ts';

function createFakeStorage(initial = {}, hooks = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem(key) {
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
  };
}

test('ENG-STOR-01: first valid completion records first-record and persists', async () => {
  const fake = createFakeStorage();
  const storage = new LocalStorageAdapter({ storage: fake });
  const engine = new GameEngine({
    definition: getGameById('perfect-second'),
    storage,
  });

  await engine.prepare();
  engine.start();
  const outcome = engine.complete({
    rawError: 37,
    scale: 10000,
    inputType: 'mouse',
    summaryText: 'Muộn 37 ms',
  });

  assert.equal(outcome.accepted, true);
  assert.equal(outcome.saveOutcome.persisted, true);
  assert.equal(outcome.saveOutcome.decision.reason, 'first-record');
  assert.equal(outcome.saveOutcome.decision.isNewRecord, true);
  assert.equal(outcome.snapshot.best?.rawError, 37);
});

test('ENG-STOR-02: improved, equal, and worse performances update personal best accurately', async () => {
  const fake = createFakeStorage();
  const storage = new LocalStorageAdapter({ storage: fake });
  const engine = new GameEngine({
    definition: getGameById('perfect-second'),
    storage,
  });

  // 1) First record: 37 ms
  await engine.prepare();
  engine.start();
  engine.complete({ rawError: 37, scale: 10000, inputType: 'mouse', summaryText: '37 ms' });

  // 2) Equal performance: 37 ms
  await engine.retry();
  engine.start();
  const equalOutcome = engine.complete({
    rawError: 37,
    scale: 10000,
    inputType: 'mouse',
    summaryText: '37 ms again',
  });
  assert.equal(equalOutcome.accepted, true);
  assert.equal(equalOutcome.saveOutcome.decision.reason, 'equal');
  assert.equal(equalOutcome.saveOutcome.decision.isNewRecord, false);

  // 3) Worse performance: 50 ms
  await engine.retry();
  engine.start();
  const worseOutcome = engine.complete({
    rawError: 50,
    scale: 10000,
    inputType: 'mouse',
    summaryText: '50 ms',
  });
  assert.equal(worseOutcome.accepted, true);
  assert.equal(worseOutcome.saveOutcome.decision.reason, 'worse');
  assert.equal(worseOutcome.snapshot.best?.rawError, 37);

  // 4) Improved performance: 12 ms
  await engine.retry();
  engine.start();
  const improvedOutcome = engine.complete({
    rawError: 12,
    scale: 10000,
    inputType: 'mouse',
    summaryText: '12 ms',
  });
  assert.equal(improvedOutcome.accepted, true);
  assert.equal(improvedOutcome.saveOutcome.decision.reason, 'improved');
  assert.equal(improvedOutcome.saveOutcome.decision.isNewRecord, true);
  assert.equal(improvedOutcome.snapshot.best?.rawError, 12);
});

test('ENG-STOR-03: tie in formatted 99,99% score still marks rawError improvement as new record', async () => {
  const storage = new MemoryStorageAdapter();
  const engine = new GameEngine({
    definition: getGameById('perfect-second'),
    storage,
  });

  await engine.prepare();
  engine.start();
  const first = engine.complete({
    rawError: 0.8,
    scale: 10000,
    inputType: 'mouse',
    summaryText: '0.8 ms',
  });
  assert.equal(first.accepted, true);

  await engine.retry();
  engine.start();
  const second = engine.complete({
    rawError: 0.2,
    scale: 10000,
    inputType: 'mouse',
    summaryText: '0.2 ms',
  });
  assert.equal(second.accepted, true);
  assert.equal(second.saveOutcome.decision.isNewRecord, true);
  assert.equal(second.saveOutcome.decision.reason, 'improved');
});

test('ENG-STOR-04: cancelled and invalidated rounds never persist or alter personal best', async () => {
  const fake = createFakeStorage();
  const storage = new LocalStorageAdapter({ storage: fake });
  const engine = new GameEngine({
    definition: getGameById('perfect-second'),
    storage,
  });

  await engine.prepare();
  engine.start();
  engine.complete({ rawError: 25, scale: 10000, inputType: 'mouse', summaryText: '25 ms' });

  await engine.retry();
  engine.start();
  engine.cancel('USER_CANCELLED');

  await engine.retry();
  engine.start();
  engine.cancel('TAB_HIDDEN');

  await engine.retry();
  engine.start();
  engine.invalidateToReady('Invalid');

  const group = {
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    unit: 'ms',
  };
  assert.equal(storage.getHistory(group).length, 1);
  assert.equal(storage.getBest(group)?.rawError, 25);
});

test('ENG-STOR-05: MemoryStorageAdapter fallback keeps gameplay functional with persisted=false', async () => {
  const storage = new MemoryStorageAdapter();
  const engine = new GameEngine({
    definition: getGameById('perfect-second'),
    storage,
  });

  await engine.prepare();
  engine.start();
  const outcome = engine.complete({
    rawError: 0,
    scale: 10000,
    inputType: 'mouse',
    summaryText: 'Exact 10 s',
  });

  assert.equal(outcome.accepted, true);
  assert.equal(outcome.saveOutcome.persisted, false);
  assert.equal(outcome.snapshot.storageStatus.mode, 'memory');
  assert.equal(outcome.snapshot.storageStatus.isPersistent, false);
  assert.equal(outcome.snapshot.session.result?.isPerfect, true);
});

test('ENG-STOR-06: QuotaExceededError falls back to memory while preserving completed result', async () => {
  const fake = createFakeStorage({}, {
    onSetItem() {
      const err = new Error('Quota exceeded');
      err.name = 'QuotaExceededError';
      throw err;
    },
  });
  const storage = new LocalStorageAdapter({ storage: fake });
  const engine = new GameEngine({
    definition: getGameById('perfect-second'),
    storage,
  });

  await engine.prepare();
  engine.start();
  const outcome = engine.complete({
    rawError: 15,
    scale: 10000,
    inputType: 'mouse',
    summaryText: '15 ms',
  });

  assert.equal(outcome.accepted, true);
  assert.equal(outcome.saveOutcome.persisted, false);
  assert.equal(outcome.snapshot.storageStatus.mode, 'memory');
  assert.equal(outcome.snapshot.storageStatus.reason, 'quota');
  assert.equal(outcome.snapshot.session.state, 'COMPLETED');
  assert.equal(outcome.snapshot.session.result?.rawError, 15);
});

test('ENG-STOR-07: external storage conflict blocks overwrite and exposes conflict status', async () => {
  const fake = createFakeStorage();
  const storage = new LocalStorageAdapter({ storage: fake });
  const engine = new GameEngine({
    definition: getGameById('perfect-second'),
    storage,
  });

  await engine.prepare();
  engine.start();

  // Simulate another tab writing to V2 storage
  const externalPayload = JSON.stringify({ schemaVersion: 2, groups: [] });
  fake.setItem(STORAGE_KEY_V2, externalPayload);

  const outcome = engine.complete({
    rawError: 5,
    scale: 10000,
    inputType: 'mouse',
    summaryText: '5 ms',
  });

  assert.equal(outcome.accepted, true);
  assert.equal(outcome.saveOutcome.persisted, false);
  assert.equal(outcome.snapshot.storageStatus.mode, 'memory');
  assert.equal(outcome.snapshot.storageStatus.reason, 'conflict');
  assert.equal(fake.getItem(STORAGE_KEY_V2), externalPayload);
});

test('ENG-STOR-08: does not automatically invoke V1 legacy migration', async () => {
  const legacyV1 = JSON.stringify([{ g: 2, n: 99.63 }]);
  const fake = createFakeStorage({ [LEGACY_STORAGE_KEY_V1]: legacyV1 });
  const storage = new LocalStorageAdapter({ storage: fake });
  const engine = new GameEngine({
    definition: getGameById('perfect-second'),
    storage,
  });

  await engine.prepare();
  engine.start();
  engine.complete({ rawError: 40, scale: 10000, inputType: 'mouse', summaryText: '40 ms' });

  assert.equal(storage.getMigrationStatus().status, 'not-migrated');
  assert.equal(fake.getItem(LEGACY_STORAGE_KEY_V1), legacyV1);
});

test('ENG-STOR-09: repeated complete calls save at most once per round across retries', async () => {
  const fake = createFakeStorage();
  const storage = new LocalStorageAdapter({ storage: fake });
  const engine = new GameEngine({
    definition: getGameById('perfect-second'),
    storage,
  });

  await engine.prepare();
  engine.start();
  engine.complete({ rawError: 30, scale: 10000, inputType: 'mouse', summaryText: '30 ms' });
  engine.complete({ rawError: 10, scale: 10000, inputType: 'mouse', summaryText: 'duplicate' });

  await engine.retry();
  engine.start();
  engine.complete({ rawError: 20, scale: 10000, inputType: 'mouse', summaryText: '20 ms' });
  engine.complete({ rawError: 0, scale: 10000, inputType: 'mouse', summaryText: 'duplicate' });

  const history = storage.getHistory({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    unit: 'ms',
  });
  assert.equal(history.length, 2);
});

test('ENG-STOR-10: mouse and keyboard completions track independent personal bests', async () => {
  const fake = createFakeStorage();
  const storage = new LocalStorageAdapter({ storage: fake });
  const engine = new GameEngine({
    definition: getGameById('perfect-second'),
    storage,
  });

  await engine.prepare();
  engine.start();
  const mouseRes = engine.complete({
    rawError: 50,
    scale: 10000,
    inputType: 'mouse',
    summaryText: '50 ms mouse',
  });
  assert.equal(mouseRes.accepted, true);
  assert.equal(mouseRes.saveOutcome.decision.reason, 'first-record');

  await engine.retry();
  engine.start();
  const keyRes = engine.complete({
    rawError: 10,
    scale: 10000,
    inputType: 'keyboard',
    summaryText: '10 ms keyboard',
  });
  assert.equal(keyRes.accepted, true);
  assert.equal(keyRes.saveOutcome.decision.reason, 'first-record');
  assert.equal(storage.getGroups().length, 2);
});

test('ENG-STOR-11: new GameEngine instance loads persisted personal best on prepare', async () => {
  const fake = createFakeStorage();
  const storage1 = new LocalStorageAdapter({ storage: fake });
  const engine1 = new GameEngine({
    definition: getGameById('perfect-second'),
    storage: storage1,
  });

  await engine1.prepare();
  engine1.start();
  engine1.complete({ rawError: 18, scale: 10000, inputType: 'mouse', summaryText: '18 ms' });

  const storage2 = new LocalStorageAdapter({ storage: fake });
  const engine2 = new GameEngine({
    definition: getGameById('perfect-second'),
    storage: storage2,
  });
  const snap = await engine2.prepare();
  assert.equal(snap.best?.rawError, 18);
});
