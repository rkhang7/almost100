import test from 'node:test';
import assert from 'node:assert/strict';
import { GameEngine } from '../src/core/engine/index.ts';
import { LocalStorageAdapter, MemoryStorageAdapter } from '../src/core/storage/index.ts';
import { getGameById } from '../src/games/index.ts';

function createFakeStorage() {
  const data = new Map();
  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      data.set(key, String(value));
    },
    removeItem(key) {
      data.delete(key);
    },
  };
}

function createSpyStorage() {
  const inner = new LocalStorageAdapter({ storage: createFakeStorage() });
  const saveCalls = [];
  return {
    saveCalls,
    saveResult(result) {
      saveCalls.push(result);
      return inner.saveResult(result);
    },
    getHistory(group) {
      return inner.getHistory(group);
    },
    getBest(group) {
      return inner.getBest(group);
    },
    getGroups() {
      return inner.getGroups();
    },
    clearGroup(group) {
      return inner.clearGroup(group);
    },
    clearAll() {
      return inner.clearAll();
    },
    getStorageStatus() {
      return inner.getStorageStatus();
    },
    migrateLegacyV1() {
      return inner.migrateLegacyV1();
    },
    getLegacyHistory(gameId) {
      return inner.getLegacyHistory(gameId);
    },
    getLegacyBest(gameId) {
      return inner.getLegacyBest(gameId);
    },
    getMigrationStatus() {
      return inner.getMigrationStatus();
    },
    clearLegacyHistory() {
      return inner.clearLegacyHistory();
    },
  };
}

test('BUG-P3-07-01: accepts completion when payload unit matches definition unit', async () => {
  const spyStorage = createSpyStorage();
  const engine = new GameEngine({
    definition: getGameById('perfect-second'),
    storage: spyStorage,
  });

  await engine.prepare();
  engine.start();

  const outcome = engine.complete({
    rawError: 37,
    scale: 10000,
    unit: 'ms',
    inputType: 'mouse',
    summaryText: 'Muộn 37 ms',
  });

  assert.equal(outcome.accepted, true);
  assert.equal(outcome.snapshot.session.state, 'COMPLETED');
  assert.equal(outcome.snapshot.session.result?.unit, 'ms');
  assert.equal(outcome.snapshot.best?.unit, 'ms');
  assert.equal(spyStorage.saveCalls.length, 1);
  assert.equal(spyStorage.getGroups().length, 1);
});

test('BUG-P3-07-02: missing optional payload unit defaults to definition unit', async () => {
  const spyStorage = createSpyStorage();
  const engine = new GameEngine({
    definition: getGameById('perfect-second'),
    storage: spyStorage,
  });

  await engine.prepare();
  engine.start();

  const outcome = engine.complete({
    rawError: 12,
    scale: 10000,
    inputType: 'keyboard',
    summaryText: 'Sớm 12 ms',
  });

  assert.equal(outcome.accepted, true);
  assert.equal(outcome.snapshot.session.result?.unit, 'ms');
  assert.equal(outcome.snapshot.best?.rawError, 12);
  assert.equal(spyStorage.saveCalls.length, 1);
});

test('BUG-P3-07-03: rejects mismatched unit without calling saveResult or creating false record', async () => {
  const spyStorage = createSpyStorage();
  const engine = new GameEngine({
    definition: getGameById('perfect-second'),
    storage: spyStorage,
  });

  await engine.prepare();
  engine.start();

  const outcome = engine.complete({
    rawError: 0,
    scale: 10000,
    unit: 'px',
    inputType: 'mouse',
    summaryText: 'Mismatched unit',
  });

  assert.equal(outcome.accepted, false);
  assert.equal(outcome.reason, 'invalid-payload');
  assert.match(outcome.error ?? '', /does not match/i);
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');
  assert.equal(engine.getSnapshot().session.result, null);
  assert.equal(engine.getSnapshot().best, null);
  assert.equal(spyStorage.saveCalls.length, 0);
  assert.equal(spyStorage.getGroups().length, 0);
});

test('BUG-P3-07-04: rejects empty or whitespace-only unit without saving', async () => {
  const spyStorage = createSpyStorage();
  const engine = new GameEngine({
    definition: getGameById('perfect-second'),
    storage: spyStorage,
  });

  await engine.prepare();
  engine.start();

  for (const badUnit of ['', ' ', ' ms', 'ms ']) {
    const outcome = engine.complete({
      rawError: 10,
      scale: 10000,
      unit: badUnit,
      inputType: 'mouse',
      summaryText: 'Bad unit',
    });

    assert.equal(outcome.accepted, false);
    assert.equal(outcome.reason, 'invalid-payload');
  }

  assert.equal(engine.getSnapshot().session.state, 'PLAYING');
  assert.equal(spyStorage.saveCalls.length, 0);
});

test('BUG-P3-07-05: rejects invalid non-string unit types (null, number, object, boolean)', async () => {
  const spyStorage = createSpyStorage();
  const engine = new GameEngine({
    definition: getGameById('perfect-second'),
    storage: spyStorage,
  });

  await engine.prepare();
  engine.start();

  for (const badUnit of [null, 123, true, {}, ['ms']]) {
    const outcome = engine.complete({
      rawError: 10,
      scale: 10000,
      unit: badUnit,
      inputType: 'mouse',
      summaryText: 'Invalid unit type',
    });

    assert.equal(outcome.accepted, false);
    assert.equal(outcome.reason, 'invalid-payload');
  }

  assert.equal(engine.getSnapshot().session.state, 'PLAYING');
  assert.equal(spyStorage.saveCalls.length, 0);
});

test('BUG-P3-07-06: rejects unsupported inputType for game definition while preserving supported inputs', async () => {
  const spyStorage = createSpyStorage();
  // perfect-circle supports ['mouse', 'touch', 'pen'] (not 'keyboard' or 'unknown')
  const circleEngine = new GameEngine({
    definition: getGameById('perfect-circle'),
    storage: spyStorage,
  });

  await circleEngine.prepare();
  circleEngine.start();

  for (const badInput of ['keyboard', 'unknown', 'gamepad', 42, null]) {
    const outcome = circleEngine.complete({
      rawError: 5,
      scale: 250,
      unit: 'radius-ratio',
      inputType: badInput,
      summaryText: 'Unsupported input',
    });

    assert.equal(outcome.accepted, false);
    assert.equal(outcome.reason, 'invalid-payload');
  }

  assert.equal(spyStorage.saveCalls.length, 0);

  // Legitimate supported input types remain accepted
  for (const supportedInput of ['mouse', 'touch', 'pen']) {
    const e = new GameEngine({
      definition: getGameById('perfect-circle'),
      storage: new MemoryStorageAdapter(),
    });
    await e.prepare();
    e.start();
    const ok = e.complete({
      rawError: 5,
      scale: 250,
      inputType: supportedInput,
      summaryText: `Valid ${supportedInput}`,
    });
    assert.equal(ok.accepted, true);
    assert.equal(ok.snapshot.session.result?.inputType, supportedInput);
  }
});

test('BUG-P3-07-07: preserves legitimate supported input types on perfect-second', async () => {
  for (const supportedInput of ['mouse', 'touch', 'pen', 'keyboard']) {
    const spyStorage = createSpyStorage();
    const engine = new GameEngine({
      definition: getGameById('perfect-second'),
      storage: spyStorage,
    });

    await engine.prepare();
    engine.start();

    const outcome = engine.complete({
      rawError: 25,
      scale: 10000,
      unit: 'ms',
      inputType: supportedInput,
      summaryText: `Valid ${supportedInput}`,
    });

    assert.equal(outcome.accepted, true);
    assert.equal(outcome.snapshot.session.result?.inputType, supportedInput);
    assert.equal(spyStorage.saveCalls.length, 1);
  }
});

test('BUG-P3-07-08: valid completion succeeds cleanly in same round after rejected payload', async () => {
  const spyStorage = createSpyStorage();
  const engine = new GameEngine({
    definition: getGameById('perfect-second'),
    storage: spyStorage,
  });

  await engine.prepare();
  engine.start();
  const roundIdBefore = engine.getSnapshot().session.roundId;

  const rejected1 = engine.complete({
    rawError: 10,
    scale: 10000,
    unit: 'px',
    inputType: 'mouse',
    summaryText: 'Wrong unit',
  });
  assert.equal(rejected1.accepted, false);
  assert.equal(spyStorage.saveCalls.length, 0);

  const rejected2 = engine.complete({
    rawError: 10,
    scale: 10000,
    unit: 'ms',
    inputType: 'unknown',
    summaryText: 'Unsupported input',
  });
  assert.equal(rejected2.accepted, false);
  assert.equal(spyStorage.saveCalls.length, 0);
  assert.equal(engine.getSnapshot().session.roundId, roundIdBefore);
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');

  const accepted = engine.complete({
    rawError: 37,
    scale: 10000,
    unit: 'ms',
    inputType: 'mouse',
    summaryText: 'Muộn 37 ms',
  });
  assert.equal(accepted.accepted, true);
  assert.equal(accepted.snapshot.session.state, 'COMPLETED');
  assert.equal(accepted.snapshot.session.result?.unit, 'ms');
  assert.equal(accepted.snapshot.best?.rawError, 37);
  assert.equal(spyStorage.saveCalls.length, 1);
  assert.equal(spyStorage.getGroups().length, 1);
});
