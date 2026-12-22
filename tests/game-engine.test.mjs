import test from 'node:test';
import assert from 'node:assert/strict';
import { GameEngine } from '../src/core/engine/index.ts';
import { MemoryStorageAdapter } from '../src/core/storage/index.ts';
import { getGameById } from '../src/games/index.ts';

function createFakeClock(initialNow = 1000, initialIso = '2026-12-22T10:00:00.000Z') {
  let currentNow = initialNow;
  let currentIso = initialIso;
  return {
    now() {
      return currentNow;
    },
    isoNow() {
      return currentIso;
    },
    advance(ms) {
      currentNow += ms;
    },
    setIso(iso) {
      currentIso = iso;
    },
  };
}

function createSpyStorage() {
  const inner = new MemoryStorageAdapter();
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

test('ENGINE-01: G01 and G03 start in READY state after prepare', async () => {
  const g01 = new GameEngine({ definition: getGameById('perfect-circle') });
  const g03 = new GameEngine({ definition: getGameById('perfect-second') });

  await g01.prepare();
  await g03.prepare();

  assert.equal(g01.getSnapshot().session.state, 'READY');
  assert.equal(g01.getSnapshot().session.startedAt, null);
  assert.equal(g03.getSnapshot().session.state, 'READY');
  assert.equal(g03.getSnapshot().session.startedAt, null);
});

test('ENGINE-02: G02 transitions to PLAYING after synchronous challenge preparation', async () => {
  const clock = createFakeClock(2500);
  let prepared = false;
  const g02 = new GameEngine({
    definition: getGameById('find-center'),
    clock,
    controller: {
      prepare() {
        prepared = true;
      },
    },
  });

  await g02.prepare('seed-42');

  assert.equal(prepared, true);
  assert.equal(g02.getSnapshot().session.state, 'PLAYING');
  assert.equal(g02.getSnapshot().session.startedAt, 2500);
  assert.equal(g02.getSnapshot().session.seed, 'seed-42');
});

test('ENGINE-03: valid start transitions READY to PLAYING with monotonic clock', async () => {
  const clock = createFakeClock(500);
  const engine = new GameEngine({
    definition: getGameById('perfect-second'),
    clock,
  });
  await engine.prepare();

  clock.advance(250.75);
  const started = engine.start();

  assert.equal(started, true);
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');
  assert.equal(engine.getSnapshot().session.startedAt, 750.75);
});

test('ENGINE-04: starting an already PLAYING round does not create duplicate session', async () => {
  const clock = createFakeClock(100);
  const engine = new GameEngine({
    definition: getGameById('perfect-second'),
    clock,
  });
  await engine.prepare();

  assert.equal(engine.start(), true);
  const roundIdBefore = engine.getSnapshot().session.roundId;
  const startedAtBefore = engine.getSnapshot().session.startedAt;

  clock.advance(500);
  assert.equal(engine.start(), false);
  assert.equal(engine.getSnapshot().session.roundId, roundIdBefore);
  assert.equal(engine.getSnapshot().session.startedAt, startedAtBefore);
});

test('ENGINE-05: valid completion uses fake clock, preserves unrounded error, and saves once', async () => {
  const clock = createFakeClock(1000, '2026-12-22T12:34:56.789Z');
  const spyStorage = createSpyStorage();
  const engine = new GameEngine({
    definition: getGameById('perfect-second'),
    clock,
    storage: spyStorage,
  });
  await engine.prepare();
  engine.start();
  clock.advance(10037.42);

  const elapsed = clock.now() - engine.getSnapshot().session.startedAt;
  const outcome = engine.complete({
    rawError: Math.abs(elapsed - 10000),
    scale: 10000,
    inputType: 'mouse',
    summaryText: 'Muộn 37,42 ms',
    rawErrorDescription: 'Sai số thô: 37,42 ms',
  });

  assert.equal(outcome.accepted, true);
  assert.equal(spyStorage.saveCalls.length, 1);
  assert.equal(outcome.snapshot.session.state, 'COMPLETED');
  assert.equal(outcome.snapshot.session.result?.rawError, 37.42000000000007 || Math.abs(10037.42 - 10000));
  assert.equal(outcome.snapshot.session.result?.playedAt, '2026-12-22T12:34:56.789Z');
  assert.equal(outcome.snapshot.rawErrorDescription, 'Sai số thô: 37,42 ms');
});

test('ENGINE-06: READY cannot generate completed results', async () => {
  const spyStorage = createSpyStorage();
  const engine = new GameEngine({
    definition: getGameById('perfect-circle'),
    storage: spyStorage,
  });
  await engine.prepare();

  const outcome = engine.complete({
    rawError: 0,
    scale: 250,
    inputType: 'mouse',
    summaryText: 'Invalid READY completion',
  });

  assert.equal(outcome.accepted, false);
  assert.equal(outcome.reason, 'invalid-state');
  assert.equal(engine.getSnapshot().session.state, 'READY');
  assert.equal(engine.getSnapshot().session.result, null);
  assert.equal(spyStorage.saveCalls.length, 0);
});

test('ENGINE-07: invalid completion payload is rejected without saving or leaving PLAYING', async () => {
  const spyStorage = createSpyStorage();
  const engine = new GameEngine({
    definition: getGameById('perfect-second'),
    storage: spyStorage,
  });
  await engine.prepare();
  engine.start();

  const badOutcome = engine.complete({
    rawError: -5,
    scale: 10000,
    inputType: 'mouse',
    summaryText: 'Negative error',
  });

  assert.equal(badOutcome.accepted, false);
  assert.equal(badOutcome.reason, 'invalid-payload');
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');
  assert.equal(spyStorage.saveCalls.length, 0);
});

test('ENGINE-08: duplicate completion calls are safe and never save duplicate records', async () => {
  const spyStorage = createSpyStorage();
  const engine = new GameEngine({
    definition: getGameById('perfect-second'),
    storage: spyStorage,
  });
  await engine.prepare();
  engine.start();

  const first = engine.complete({
    rawError: 10,
    scale: 10000,
    inputType: 'keyboard',
    summaryText: '10 ms',
  });
  const second = engine.complete({
    rawError: 0,
    scale: 10000,
    inputType: 'keyboard',
    summaryText: '0 ms',
  });

  assert.equal(first.accepted, true);
  assert.equal(second.accepted, false);
  assert.equal(second.reason, 'invalid-state');
  assert.equal(spyStorage.saveCalls.length, 1);
  assert.equal(engine.getSnapshot().session.result?.rawError, 10);
});

test('ENGINE-09: cancellation transitions and overwrite protection', async () => {
  const spyStorage = createSpyStorage();
  const engine = new GameEngine({
    definition: getGameById('perfect-second'),
    storage: spyStorage,
  });
  await engine.prepare();

  // TAB_HIDDEN does not cancel READY
  assert.equal(engine.cancel('TAB_HIDDEN'), false);
  assert.equal(engine.getSnapshot().session.state, 'READY');

  // POINTER_CANCELLED does not cancel READY
  assert.equal(engine.cancel('POINTER_CANCELLED'), false);
  assert.equal(engine.getSnapshot().session.state, 'READY');

  // USER_CANCELLED can cancel READY
  assert.equal(engine.cancel('USER_CANCELLED'), true);
  assert.equal(engine.getSnapshot().session.state, 'CANCELLED');
  assert.equal(engine.getSnapshot().session.cancelReason, 'USER_CANCELLED');

  // Repeated cancel is safe no-op
  assert.equal(engine.cancel('TAB_HIDDEN'), false);
  assert.equal(engine.getSnapshot().session.cancelReason, 'USER_CANCELLED');

  // CANCELLED cannot be overwritten by completion
  const lateComplete = engine.complete({
    rawError: 0,
    scale: 10000,
    inputType: 'mouse',
    summaryText: 'Late',
  });
  assert.equal(lateComplete.accepted, false);
  assert.equal(spyStorage.saveCalls.length, 0);
});

test('ENGINE-10: TAB_HIDDEN and POINTER_CANCELLED cancel PLAYING, and COMPLETED cannot be cancelled', async () => {
  const engine = new GameEngine({
    definition: getGameById('perfect-circle'),
  });

  await engine.prepare();
  engine.start();
  assert.equal(engine.cancel('TAB_HIDDEN'), true);
  assert.equal(engine.getSnapshot().session.cancelReason, 'TAB_HIDDEN');

  await engine.retry();
  engine.start();
  assert.equal(engine.cancel('POINTER_CANCELLED'), true);
  assert.equal(engine.getSnapshot().session.cancelReason, 'POINTER_CANCELLED');

  await engine.retry();
  engine.start();
  const completed = engine.complete({
    rawError: 5,
    scale: 250,
    inputType: 'mouse',
    summaryText: '5 px',
  });
  assert.equal(completed.accepted, true);

  assert.equal(engine.cancel('USER_CANCELLED'), false);
  assert.equal(engine.cancel('TAB_HIDDEN'), false);
  assert.equal(engine.getSnapshot().session.state, 'COMPLETED');
});

test('ENGINE-11: invalidateToReady resets PLAYING to READY with feedback and zero saved results', async () => {
  const spyStorage = createSpyStorage();
  const engine = new GameEngine({
    definition: getGameById('perfect-circle'),
    storage: spyStorage,
  });
  await engine.prepare();
  const initialRoundId = engine.getSnapshot().session.roundId;

  engine.start();
  const resetOk = engine.invalidateToReady('Vẽ vòng kín quanh tâm.');

  assert.equal(resetOk, true);
  assert.equal(engine.getSnapshot().session.state, 'READY');
  assert.equal(engine.getSnapshot().session.feedbackMessage, 'Vẽ vòng kín quanh tâm.');
  assert.equal(engine.getSnapshot().session.startedAt, null);
  assert.ok(engine.getSnapshot().session.roundId > initialRoundId);
  assert.equal(spyStorage.saveCalls.length, 0);
});

test('ENGINE-12: retry after completion and cancellation creates clean rounds', async () => {
  const engine = new GameEngine({
    definition: getGameById('perfect-second'),
  });
  await engine.prepare();
  engine.start();
  engine.complete({
    rawError: 20,
    scale: 10000,
    inputType: 'mouse',
    summaryText: '20 ms',
  });

  const snapAfterRetry1 = await engine.retry();
  assert.equal(snapAfterRetry1.session.state, 'READY');
  assert.equal(snapAfterRetry1.session.result, null);
  assert.equal(snapAfterRetry1.lastSaveOutcome, null);
  assert.ok(snapAfterRetry1.best !== null);

  engine.start();
  engine.cancel('USER_CANCELLED');
  const snapAfterRetry2 = await engine.retry();
  assert.equal(snapAfterRetry2.session.state, 'READY');
  assert.equal(snapAfterRetry2.session.cancelReason, null);
});

test('ENGINE-13: late roundId callbacks and stale async prepare completions are rejected', async () => {
  const spyStorage = createSpyStorage();
  let resolveSlowPrep;
  let prepCount = 0;

  const engine = new GameEngine({
    definition: getGameById('find-center'),
    storage: spyStorage,
    controller: {
      prepare() {
        prepCount += 1;
        if (prepCount === 1) {
          return new Promise((resolve) => {
            resolveSlowPrep = resolve;
          });
        }
        return undefined;
      },
    },
  });

  const slowPromise = engine.prepare('seed-1');
  const staleCtx = engine.getRoundContext();
  assert.equal(engine.getSnapshot().session.isPreparing, true);

  // Rapid retry supersedes slow preparation
  await engine.retry('seed-2');
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');
  assert.equal(engine.getSnapshot().session.seed, 'seed-2');

  // Resolve slow preparation from round 1; must not overwrite round 2
  resolveSlowPrep();
  await slowPromise;
  assert.equal(engine.getSnapshot().session.seed, 'seed-2');

  // Late complete and cancel using old round context must be ignored
  const lateComplete = staleCtx.complete({
    rawError: 0,
    scale: 310,
    inputType: 'mouse',
    summaryText: 'Stale',
  });
  assert.equal(lateComplete.accepted, false);
  assert.equal(lateComplete.reason, 'stale-round');
  assert.equal(staleCtx.cancel('USER_CANCELLED'), false);
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');
  assert.equal(spyStorage.saveCalls.length, 0);
});

test('ENGINE-14: multiple independent engines do not share mutable state', async () => {
  const e1 = new GameEngine({ definition: getGameById('perfect-second') });
  const e2 = new GameEngine({ definition: getGameById('perfect-second') });

  await e1.prepare();
  await e2.prepare();

  e1.start();
  e1.complete({
    rawError: 0,
    scale: 10000,
    inputType: 'mouse',
    summaryText: 'Perfect',
  });

  assert.equal(e1.getSnapshot().session.state, 'COMPLETED');
  assert.equal(e2.getSnapshot().session.state, 'READY');
  assert.equal(e2.getSnapshot().best, null);
});

test('ENGINE-15: dispose prevents further callbacks, state transitions, and storage writes', async () => {
  const spyStorage = createSpyStorage();
  let controllerDisposed = false;
  const events = [];

  const engine = new GameEngine({
    definition: getGameById('perfect-second'),
    storage: spyStorage,
    controller: {
      dispose() {
        controllerDisposed = true;
      },
    },
  });
  await engine.prepare();
  engine.start();

  engine.subscribe((snap) => events.push(snap.session.state));
  engine.dispose();

  assert.equal(controllerDisposed, true);
  assert.equal(engine.getSnapshot().disposed, true);
  assert.equal(
    engine.complete({
      rawError: 0,
      scale: 10000,
      inputType: 'mouse',
      summaryText: 'After dispose',
    }).accepted,
    false,
  );
  assert.equal(engine.cancel('USER_CANCELLED'), false);
  assert.equal(engine.start(), false);
  assert.equal(spyStorage.saveCalls.length, 0);
  assert.deepEqual(events, []);
});

test('ENGINE-16: subscribe and unsubscribe notify only active listeners', async () => {
  const engine = new GameEngine({ definition: getGameById('perfect-second') });
  const statesA = [];
  const statesB = [];

  const unsubA = engine.subscribe((s) => statesA.push(s.session.state));
  const unsubB = engine.subscribe((s) => statesB.push(s.session.state));

  await engine.prepare();
  engine.start();
  unsubA();
  engine.cancel('USER_CANCELLED');
  unsubB();

  assert.deepEqual(statesA, ['READY', 'PLAYING']);
  assert.deepEqual(statesB, ['READY', 'PLAYING', 'CANCELLED']);
});

test('ENGINE-17: snapshots are deeply frozen and immutable', async () => {
  const engine = new GameEngine({ definition: getGameById('perfect-second') });
  await engine.prepare();
  engine.start();
  engine.complete({
    rawError: 5,
    scale: 10000,
    inputType: 'mouse',
    summaryText: '5 ms',
    meta: { nested: [1, 2] },
  });

  const snap = engine.getSnapshot();
  assert.equal(Object.isFrozen(snap), true);
  assert.equal(Object.isFrozen(snap.session), true);
  assert.equal(Object.isFrozen(snap.storageStatus), true);
  assert.equal(Object.isFrozen(snap.session.result), true);
  assert.equal(Object.isFrozen(snap.session.result?.meta), true);
  assert.throws(() => {
    snap.session.state = 'READY';
  }, TypeError);
});

test('ENGINE-18: pointer and key dispatchers guard state transitions and attach current roundId', async () => {
  const received = [];
  const engine = new GameEngine({
    definition: getGameById('perfect-circle'),
    controller: {
      onPointerDown(ev, ctx) {
        received.push(['down', ev.roundId, ev.logicalX]);
        ctx.start();
      },
      onPointerMove(ev) {
        received.push(['move', ev.roundId, ev.logicalX]);
      },
      onPointerUp(ev, ctx) {
        received.push(['up', ev.roundId, ev.logicalX]);
        ctx.complete({ rawError: 4, scale: 250, inputType: ev.inputType, summaryText: '4 px' });
      },
      onKeyDown(ev) {
        received.push(['key', ev.roundId, ev.key]);
      },
    },
  });

  await engine.prepare();
  // pointerMove and pointerUp while READY must be ignored
  engine.dispatchPointerMove({
    logicalX: 10, logicalY: 10, cssX: 10, cssY: 10, inputType: 'mouse', pointerId: 1, isInsideBounds: true,
  });
  engine.dispatchPointerUp({
    logicalX: 10, logicalY: 10, cssX: 10, cssY: 10, inputType: 'mouse', pointerId: 1, isInsideBounds: true,
  });
  assert.deepEqual(received, []);

  const roundId = engine.getSnapshot().session.roundId;
  engine.dispatchPointerDown({
    logicalX: 100, logicalY: 100, cssX: 50, cssY: 50, inputType: 'mouse', pointerId: 1, isInsideBounds: true,
  });
  engine.dispatchPointerMove({
    logicalX: 200, logicalY: 200, cssX: 100, cssY: 100, inputType: 'mouse', pointerId: 1, isInsideBounds: true,
  });
  engine.dispatchPointerUp({
    logicalX: 300, logicalY: 300, cssX: 150, cssY: 150, inputType: 'mouse', pointerId: 1, isInsideBounds: true,
  });
  // Keydown after COMPLETED must be ignored
  engine.dispatchKeyDown({
    key: ' ', code: 'Space', repeat: false, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false,
  });

  assert.deepEqual(received, [
    ['down', roundId, 100],
    ['move', roundId, 200],
    ['up', roundId, 300],
  ]);
});

test('ENGINE-19: subscribeRender notifies render requests and stops after dispose', async () => {
  const engine = new GameEngine({ definition: getGameById('perfect-second') });
  await engine.prepare();
  let renderCount = 0;
  const unsub = engine.subscribeRender(() => {
    renderCount += 1;
  });

  engine.requestRender();
  assert.equal(renderCount, 1);

  unsub();
  engine.requestRender();
  assert.equal(renderCount, 1);

  engine.subscribeRender(() => {
    renderCount += 10;
  });
  engine.dispose();
  engine.requestRender();
  assert.equal(renderCount, 1);
});

test('ENGINE-20: setController disposes prior controller and ignores swaps after dispose', async () => {
  let disposedFirst = false;
  let disposedSecond = false;
  const engine = new GameEngine({
    definition: getGameById('perfect-second'),
    controller: {
      dispose() {
        disposedFirst = true;
      },
    },
  });

  engine.setController({
    dispose() {
      disposedSecond = true;
    },
  });
  assert.equal(disposedFirst, true);
  assert.equal(disposedSecond, false);

  engine.dispose();
  assert.equal(disposedSecond, true);

  let disposedThird = false;
  engine.setController({
    dispose() {
      disposedThird = true;
    },
  });
  assert.equal(disposedThird, false);
});
