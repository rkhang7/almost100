import test from 'node:test';
import assert from 'node:assert/strict';
import { GameEngine } from '../src/core/engine/index.ts';
import { MemoryStorageAdapter } from '../src/core/storage/index.ts';
import {
  MIN_STOP_INTERVAL_MS,
  PERFECT_SECOND_DEFINITION,
  createPerfectSecondController,
} from '../src/games/perfect-second/index.ts';
import { formatScoreResult } from '../src/core/scoring/index.ts';

function createFakeClock(initialNow = 0) {
  let nowValue = initialNow;
  let isoCounter = 0;
  return {
    now() {
      return nowValue;
    },
    isoNow() {
      isoCounter += 1;
      return `2026-12-24T14:00:${String(isoCounter).padStart(2, '0')}.000Z`;
    },
    advance(ms) {
      nowValue += ms;
    },
    setNow(ms) {
      nowValue = ms;
    },
  };
}

function createHarness(options = {}) {
  const clock = options.clock ?? createFakeClock(0);
  const storage = options.storage ?? new MemoryStorageAdapter();
  const controller = createPerfectSecondController({ clock });
  const engine = new GameEngine({
    definition: PERFECT_SECOND_DEFINITION,
    clock,
    storage,
    controller,
  });
  return { clock, storage, controller, engine };
}

test('INPUT-01: start at t=0, stop at t=0 stays PLAYING without persisting result', async () => {
  const clock = createFakeClock(0);
  const { engine, controller } = createHarness({ clock });
  await engine.prepare();

  assert.equal(MIN_STOP_INTERVAL_MS, 150);
  assert.equal(controller.handleInputTrigger(engine.getRoundContext(), 'mouse'), true);
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');
  assert.equal(engine.getSnapshot().session.startedAt, 0);

  assert.equal(controller.handleInputTrigger(engine.getRoundContext(), 'mouse'), false);
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');
  assert.equal(engine.getSnapshot().session.startedAt, 0);
  assert.equal(engine.getSnapshot().session.result, null);
  assert.equal(engine.getHistory('mouse').length, 0);
});

test('INPUT-02: stop at t=1ms stays PLAYING without persisting result', async () => {
  const clock = createFakeClock(0);
  const { engine, controller } = createHarness({ clock });
  await engine.prepare();

  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');
  clock.setNow(1);
  assert.equal(controller.handleInputTrigger(engine.getRoundContext(), 'mouse'), false);

  const snap = engine.getSnapshot();
  assert.equal(snap.session.state, 'PLAYING');
  assert.equal(snap.session.startedAt, 0);
  assert.equal(snap.session.result, null);
  assert.equal(engine.getHistory('mouse').length, 0);
});

test('INPUT-03: stop at t=149ms stays PLAYING without persisting result', async () => {
  const clock = createFakeClock(0);
  const { engine, controller } = createHarness({ clock });
  await engine.prepare();

  controller.handleInputTrigger(engine.getRoundContext(), 'touch');
  clock.setNow(149);
  assert.equal(controller.handleInputTrigger(engine.getRoundContext(), 'touch'), false);

  const snap = engine.getSnapshot();
  assert.equal(snap.session.state, 'PLAYING');
  assert.equal(snap.session.startedAt, 0);
  assert.equal(snap.session.result, null);
  assert.equal(engine.getHistory('touch').length, 0);
});

test('INPUT-04: stop at t=149.999ms stays PLAYING without persisting result', async () => {
  const clock = createFakeClock(0);
  const { engine, controller } = createHarness({ clock });
  await engine.prepare();

  controller.handleInputTrigger(engine.getRoundContext(), 'keyboard');
  clock.setNow(149.999);
  assert.equal(controller.handleInputTrigger(engine.getRoundContext(), 'keyboard'), false);

  const snap = engine.getSnapshot();
  assert.equal(snap.session.state, 'PLAYING');
  assert.equal(snap.session.startedAt, 0);
  assert.equal(snap.session.result, null);
  assert.equal(engine.getHistory('keyboard').length, 0);
});

test('INPUT-05: stop at t=150ms completes validly with full 150ms elapsed time', async () => {
  const clock = createFakeClock(0);
  const { engine, controller } = createHarness({ clock });
  await engine.prepare();

  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');
  clock.setNow(150);
  assert.equal(controller.handleInputTrigger(engine.getRoundContext(), 'mouse'), true);

  const snap = engine.getSnapshot();
  assert.equal(snap.session.state, 'COMPLETED');
  assert.equal(snap.session.startedAt, 0);
  assert.equal(snap.session.endedAt, 150);
  assert.equal(snap.session.result?.meta?.elapsedMs, 150);
  assert.equal(snap.session.result?.rawError, 9850);
  assert.ok(Math.abs((snap.session.result?.score ?? 0) - 1.5) < 1e-12);
  assert.equal(formatScoreResult(snap.session.result), '1,50%');
  assert.equal(engine.getHistory('mouse').length, 1);
});

test('INPUT-06: stop at t=151ms completes validly with full 151ms elapsed time', async () => {
  const clock = createFakeClock(0);
  const { engine, controller } = createHarness({ clock });
  await engine.prepare();

  controller.handleInputTrigger(engine.getRoundContext(), 'pen');
  clock.setNow(151);
  assert.equal(controller.handleInputTrigger(engine.getRoundContext(), 'pen'), true);

  const snap = engine.getSnapshot();
  assert.equal(snap.session.state, 'COMPLETED');
  assert.equal(snap.session.endedAt, 151);
  assert.equal(snap.session.result?.meta?.elapsedMs, 151);
  assert.equal(snap.session.result?.rawError, 9849);
  assert.ok(Math.abs((snap.session.result?.score ?? 0) - 1.51) < 1e-12);
  assert.equal(formatScoreResult(snap.session.result), '1,51%');
  assert.equal(engine.getHistory('pen').length, 1);
});

test('INPUT-07: ignored stop at 50ms then valid stop at 10000ms awards exact 100% from original start time', async () => {
  const clock = createFakeClock(1000);
  const { engine, controller } = createHarness({ clock });
  await engine.prepare();

  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');
  clock.setNow(1050);
  assert.equal(controller.handleInputTrigger(engine.getRoundContext(), 'mouse'), false);
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');
  assert.equal(engine.getSnapshot().session.startedAt, 1000);

  clock.setNow(11000);
  assert.equal(controller.handleInputTrigger(engine.getRoundContext(), 'mouse'), true);

  const snap = engine.getSnapshot();
  assert.equal(snap.session.state, 'COMPLETED');
  assert.equal(snap.session.result?.meta?.elapsedMs, 10000);
  assert.equal(snap.session.result?.rawError, 0);
  assert.equal(snap.session.result?.score, 100);
  assert.equal(snap.session.result?.isPerfect, true);
  assert.equal(engine.getHistory('mouse').length, 1);
});

test('INPUT-08: ignored stop at 100ms then valid stop at 10037ms awards 99.63%', async () => {
  const clock = createFakeClock(2000);
  const { engine, controller } = createHarness({ clock });
  await engine.prepare();

  controller.handleInputTrigger(engine.getRoundContext(), 'touch');
  clock.setNow(2100);
  assert.equal(controller.handleInputTrigger(engine.getRoundContext(), 'touch'), false);
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');

  clock.setNow(12037);
  assert.equal(controller.handleInputTrigger(engine.getRoundContext(), 'touch'), true);

  const snap = engine.getSnapshot();
  assert.equal(snap.session.state, 'COMPLETED');
  assert.equal(snap.session.result?.meta?.elapsedMs, 10037);
  assert.equal(snap.session.result?.meta?.deltaMs, 37);
  assert.equal(snap.session.result?.rawError, 37);
  assert.equal(snap.session.result?.score, 99.63);
  assert.equal(engine.getHistory('touch').length, 1);
});

test('INPUT-09: multiple ignored stop attempts leave start time unchanged and persist nothing', async () => {
  const clock = createFakeClock(500);
  const { engine, controller } = createHarness({ clock });
  await engine.prepare();

  controller.handleInputTrigger(engine.getRoundContext(), 'keyboard');
  for (const offsetMs of [0, 1, 25, 75, 149, 149.999]) {
    clock.setNow(500 + offsetMs);
    assert.equal(controller.handleInputTrigger(engine.getRoundContext(), 'keyboard'), false);
    const snap = engine.getSnapshot();
    assert.equal(snap.session.state, 'PLAYING');
    assert.equal(snap.session.startedAt, 500);
    assert.equal(snap.session.result, null);
    assert.equal(snap.best, null);
    assert.equal(engine.getHistory('keyboard').length, 0);
  }
});

test('INPUT-10: cancel during protected interval transitions to CANCELLED and saves no result', async () => {
  const clock = createFakeClock(1000);
  const { engine, controller } = createHarness({ clock });
  await engine.prepare();

  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');
  clock.advance(40);
  assert.equal(engine.cancel('USER_CANCELLED'), true);

  const snap = engine.getSnapshot();
  assert.equal(snap.session.state, 'CANCELLED');
  assert.equal(snap.session.cancelReason, 'USER_CANCELLED');
  assert.equal(snap.session.result, null);
  assert.equal(snap.best, null);
  assert.equal(engine.getHistory('mouse').length, 0);
});

test('INPUT-11: retry after cancellation creates an independent 150ms protection window', async () => {
  const clock = createFakeClock(1000);
  const { engine, controller } = createHarness({ clock });
  await engine.prepare();

  const firstRoundCtx = engine.getRoundContext();
  controller.handleInputTrigger(firstRoundCtx, 'mouse');
  clock.advance(30);
  assert.equal(engine.cancel('USER_CANCELLED'), true);

  clock.advance(500);
  await engine.retry();
  assert.equal(engine.getSnapshot().session.state, 'READY');

  // Stale round context from round 1 cannot affect round 2
  assert.equal(controller.handleInputTrigger(firstRoundCtx, 'mouse'), false);
  assert.equal(engine.getSnapshot().session.state, 'READY');

  const secondRoundCtx = engine.getRoundContext();
  controller.handleInputTrigger(secondRoundCtx, 'mouse');
  assert.equal(engine.getSnapshot().session.startedAt, 1530);

  clock.advance(100);
  assert.equal(controller.handleInputTrigger(secondRoundCtx, 'mouse'), false);
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');

  clock.advance(9900);
  assert.equal(controller.handleInputTrigger(secondRoundCtx, 'mouse'), true);
  assert.equal(engine.getSnapshot().session.state, 'COMPLETED');
  assert.equal(engine.getSnapshot().session.result?.score, 100);
});

test('INPUT-12: retry after completion creates an independent 150ms protection window', async () => {
  const clock = createFakeClock(1000);
  const { engine, controller } = createHarness({ clock });
  await engine.prepare();

  const round1Ctx = engine.getRoundContext();
  controller.handleInputTrigger(round1Ctx, 'mouse');
  clock.advance(10000);
  assert.equal(controller.handleInputTrigger(round1Ctx, 'mouse'), true);
  assert.equal(engine.getSnapshot().session.state, 'COMPLETED');

  await engine.retry();
  assert.equal(engine.getSnapshot().session.state, 'READY');

  // Stale context from completed round 1 cannot start or stop round 2
  assert.equal(controller.handleInputTrigger(round1Ctx, 'mouse'), false);
  assert.equal(engine.getSnapshot().session.state, 'READY');

  const round2Ctx = engine.getRoundContext();
  controller.handleInputTrigger(round2Ctx, 'mouse');
  clock.advance(140);
  assert.equal(controller.handleInputTrigger(round2Ctx, 'mouse'), false);
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');

  clock.advance(9860);
  assert.equal(controller.handleInputTrigger(round2Ctx, 'mouse'), true);
  assert.equal(engine.getSnapshot().session.state, 'COMPLETED');
  assert.equal(engine.getHistory('mouse').length, 2);
});

test('INPUT-13: visibility hidden (TAB_HIDDEN) during protected interval cancels round without result', async () => {
  const clock = createFakeClock(1000);
  const { engine, controller } = createHarness({ clock });
  await engine.prepare();

  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');
  clock.advance(20);
  assert.equal(engine.cancel('TAB_HIDDEN'), true);

  const snap = engine.getSnapshot();
  assert.equal(snap.session.state, 'CANCELLED');
  assert.equal(snap.session.cancelReason, 'TAB_HIDDEN');
  assert.equal(snap.session.result, null);
  assert.equal(engine.getHistory('mouse').length, 0);
});

test('INPUT-14: controller disposal during protected interval prevents late results', async () => {
  const clock = createFakeClock(1000);
  const { engine, controller } = createHarness({ clock });
  await engine.prepare();

  const ctx = engine.getRoundContext();
  controller.handleInputTrigger(ctx, 'mouse');
  clock.advance(50);

  controller.dispose();
  clock.advance(9950);
  assert.equal(controller.handleInputTrigger(ctx, 'mouse'), false);
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');
  assert.equal(engine.getSnapshot().session.result, null);
  assert.equal(engine.getHistory('mouse').length, 0);
});

test('INPUT-15: rapid stop inputs after valid completion produce exactly one persisted result', async () => {
  const clock = createFakeClock(1000);
  const { engine, controller, storage } = createHarness({ clock });
  await engine.prepare();

  const ctx = engine.getRoundContext();
  controller.handleInputTrigger(ctx, 'mouse');
  clock.advance(10037);
  assert.equal(controller.handleInputTrigger(ctx, 'mouse'), true);

  clock.advance(5);
  assert.equal(controller.handleInputTrigger(ctx, 'mouse'), false);
  clock.advance(20);
  assert.equal(controller.handleInputTrigger(ctx, 'mouse'), false);
  assert.equal(controller.handleInputTrigger(engine.getRoundContext(), 'mouse'), false);

  const history = engine.getHistory('mouse');
  assert.equal(history.length, 1);
  assert.equal(history[0].rawError, 37);
  assert.equal(storage.getGroups().length, 1);
});
