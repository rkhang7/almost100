import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GameEngine,
  canTransitionSessionState,
  createFrozenSnapshot,
  createRoundSession,
  deepFreeze,
  formatRoundToken,
} from '../src/core/engine/index.ts';
import { getGameById } from '../src/games/index.ts';

test('SESSION-01: formatRoundToken creates deterministic token', () => {
  assert.equal(formatRoundToken('perfect-circle', 1), 'perfect-circle#1');
  assert.equal(formatRoundToken('find-center', 42), 'find-center#42');
});

test('SESSION-02: canTransitionSessionState enforces valid READY transitions', () => {
  assert.equal(canTransitionSessionState('READY', 'PLAYING'), true);
  assert.equal(canTransitionSessionState('READY', 'CANCELLED', 'USER_CANCELLED'), true);
  assert.equal(canTransitionSessionState('READY', 'CANCELLED', 'TAB_HIDDEN'), false);
  assert.equal(canTransitionSessionState('READY', 'CANCELLED', 'POINTER_CANCELLED'), false);
  assert.equal(canTransitionSessionState('READY', 'COMPLETED'), false);
});

test('SESSION-03: canTransitionSessionState enforces valid PLAYING transitions', () => {
  assert.equal(canTransitionSessionState('PLAYING', 'COMPLETED'), true);
  assert.equal(canTransitionSessionState('PLAYING', 'READY'), true);
  assert.equal(canTransitionSessionState('PLAYING', 'CANCELLED', 'USER_CANCELLED'), true);
  assert.equal(canTransitionSessionState('PLAYING', 'CANCELLED', 'TAB_HIDDEN'), true);
  assert.equal(canTransitionSessionState('PLAYING', 'CANCELLED', 'POINTER_CANCELLED'), true);
  assert.equal(canTransitionSessionState('PLAYING', 'PLAYING'), false);
});

test('SESSION-04: COMPLETED and CANCELLED are terminal states per round', () => {
  for (const terminal of ['COMPLETED', 'CANCELLED']) {
    assert.equal(canTransitionSessionState(terminal, 'READY'), false);
    assert.equal(canTransitionSessionState(terminal, 'PLAYING'), false);
    assert.equal(canTransitionSessionState(terminal, 'COMPLETED'), false);
    assert.equal(canTransitionSessionState(terminal, 'CANCELLED', 'USER_CANCELLED'), false);
    assert.equal(canTransitionSessionState(terminal, 'CANCELLED', 'TAB_HIDDEN'), false);
  }
});

test('SESSION-05: createRoundSession initializes fields cleanly with and without seed', () => {
  const def = getGameById('perfect-second');
  const s1 = createRoundSession({
    definition: def,
    roundId: 3,
    inputType: 'keyboard',
  });
  assert.equal(s1.roundId, 3);
  assert.equal(s1.roundToken, 'perfect-second#3');
  assert.equal(s1.state, 'READY');
  assert.equal(Object.hasOwn(s1, 'seed'), false);

  const s2 = createRoundSession({
    definition: def,
    roundId: 4,
    inputType: 'mouse',
    seed: 4281,
    isPreparing: true,
  });
  assert.equal(s2.seed, 4281);
  assert.equal(s2.isPreparing, true);
});

test('SESSION-06: deepFreeze freezes nested arrays and objects safely', () => {
  const value = deepFreeze({ a: [{ b: 1 }], c: null });
  assert.equal(Object.isFrozen(value), true);
  assert.equal(Object.isFrozen(value.a), true);
  assert.equal(Object.isFrozen(value.a[0]), true);
});

test('SESSION-07: createFrozenSnapshot isolates snapshot from input object mutations', () => {
  const def = getGameById('perfect-circle');
  const session = createRoundSession({ definition: def, roundId: 1, inputType: 'mouse' });
  const storageStatus = { mode: 'memory', isPersistent: false, reason: 'unavailable' };
  const snapshot = createFrozenSnapshot({
    session,
    best: null,
    lastSaveOutcome: null,
    rawErrorDescription: null,
    storageStatus,
    disposed: false,
  });

  storageStatus.mode = 'persistent';
  assert.equal(snapshot.storageStatus.mode, 'memory');
  assert.equal(Object.isFrozen(snapshot), true);
});

test('SESSION-08: synchronous prepare error keeps READY state and exposes preparationError', async () => {
  const engine = new GameEngine({
    definition: getGameById('find-center'),
    controller: {
      prepare() {
        throw new Error('Seed generator failure');
      },
    },
  });

  const snap = await engine.prepare();
  assert.equal(snap.session.state, 'READY');
  assert.equal(snap.session.isPreparing, false);
  assert.equal(snap.session.preparationError, 'Seed generator failure');
});

test('SESSION-09: asynchronous prepare rejection keeps READY state and exposes preparationError', async () => {
  const engine = new GameEngine({
    definition: getGameById('find-center'),
    controller: {
      async prepare() {
        throw new Error('Async load failed');
      },
    },
  });

  const snap = await engine.prepare();
  assert.equal(snap.session.state, 'READY');
  assert.equal(snap.session.isPreparing, false);
  assert.equal(snap.session.preparationError, 'Async load failed');
});

test('SESSION-10: setInputType updates active inputType in READY/PLAYING and ignores terminal states', async () => {
  const engine = new GameEngine({
    definition: getGameById('perfect-second'),
  });
  await engine.prepare();
  assert.equal(engine.getSnapshot().session.inputType, 'mouse');

  engine.setInputType('keyboard');
  assert.equal(engine.getSnapshot().session.inputType, 'keyboard');

  engine.start();
  engine.complete({
    rawError: 15,
    scale: 10000,
    inputType: 'keyboard',
    summaryText: '15 ms',
  });

  engine.setInputType('touch');
  assert.equal(engine.getSnapshot().session.inputType, 'keyboard');
});
