import assert from 'node:assert/strict';
import test from 'node:test';
import { GameEngine } from '../src/core/engine/index.ts';
import { MemoryStorageAdapter } from '../src/core/storage/index.ts';
import {
  INVISIBLE_BALL_DEFINITION,
  createInvisibleBallController,
} from '../src/games/invisible-ball/index.ts';

function createFakeClock(initialNow = 1000) {
  let nowMs = initialNow;
  let seq = 0;
  return {
    now: () => nowMs,
    isoNow: () => new Date(1_700_000_000_000 + Math.round(nowMs) + seq++).toISOString(),
    set(value) {
      nowMs = value;
    },
    advance(delta) {
      nowMs += delta;
    },
  };
}

function withFakeRaf(run) {
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCancel = globalThis.cancelAnimationFrame;
  const prevPerf = globalThis.performance;
  const callbacks = new Map();
  let nextId = 1;
  let clockNow = 1000;

  globalThis.requestAnimationFrame = (cb) => {
    const id = nextId++;
    callbacks.set(id, cb);
    return id;
  };
  globalThis.cancelAnimationFrame = (id) => {
    callbacks.delete(id);
  };
  const clockRef = {
    setNow(v) {
      clockNow = v;
    },
    flushFrame(ts = clockNow) {
      const pending = Array.from(callbacks.values());
      callbacks.clear();
      for (const cb of pending) cb(ts);
    },
  };
  Object.defineProperty(globalThis, 'performance', {
    configurable: true,
    value: { now: () => clockNow },
  });

  try {
    run(clockRef);
  } finally {
    globalThis.requestAnimationFrame = prevRaf;
    globalThis.cancelAnimationFrame = prevCancel;
    Object.defineProperty(globalThis, 'performance', {
      configurable: true,
      value: prevPerf,
    });
  }
}

test('G07 timeout safety: input immediately before timeout completes, exact/after timeout cancels with zero history', () => {
  withFakeRaf((raf) => {
    // 1) Immediately before timeout -> COMPLETED
    {
      const clock = createFakeClock(1000);
      const storage = new MemoryStorageAdapter();
      const ctrl = createInvisibleBallController();
      const engine = new GameEngine({
        definition: INVISIBLE_BALL_DEFINITION,
        storage,
        clock,
        controller: ctrl,
      });
      ctrl.prepare(engine.getRoundContext(), 'seed-timeout-1');
      const challenge = ctrl.getUIState(engine.getSnapshot()).challenge;
      const timeoutAt =
        1000 +
        challenge.visibleDurationMs +
        challenge.targetHiddenMs +
        challenge.timeoutAfterTargetMs;

      raf.setNow(1000);
      ctrl.handleInputTrigger(engine.getRoundContext(), 'mouse', 1000);
      assert.equal(engine.getSnapshot().session.state, 'PLAYING');

      // Input 1ms before timeout BEFORE any rAF callback fires
      raf.setNow(timeoutAt - 1);
      clock.set(timeoutAt - 1);
      ctrl.handleInputTrigger(engine.getRoundContext(), 'mouse', timeoutAt - 1);
      assert.equal(engine.getSnapshot().session.state, 'COMPLETED');
      assert.equal(engine.getHistory().length, 1);

      // Duplicate trigger after completion must be ignored
      ctrl.handleInputTrigger(engine.getRoundContext(), 'mouse', timeoutAt - 1);
      assert.equal(engine.getHistory().length, 1);
      engine.dispose();
    }

    // 2) Exactly at timeout (no rAF fired yet!) -> CANCELLED, no history
    {
      const clock = createFakeClock(1000);
      const storage = new MemoryStorageAdapter();
      const ctrl = createInvisibleBallController();
      const engine = new GameEngine({
        definition: INVISIBLE_BALL_DEFINITION,
        storage,
        clock,
        controller: ctrl,
      });
      ctrl.prepare(engine.getRoundContext(), 'seed-timeout-2');
      const challenge = ctrl.getUIState(engine.getSnapshot()).challenge;
      const timeoutAt =
        1000 +
        challenge.visibleDurationMs +
        challenge.targetHiddenMs +
        challenge.timeoutAfterTargetMs;

      raf.setNow(1000);
      ctrl.handleInputTrigger(engine.getRoundContext(), 'mouse', 1000);

      raf.setNow(timeoutAt);
      clock.set(timeoutAt);
      ctrl.handleInputTrigger(engine.getRoundContext(), 'mouse', timeoutAt);
      assert.equal(engine.getSnapshot().session.state, 'CANCELLED');
      assert.equal(engine.getHistory().length, 0);

      // Delayed rAF firing later must not duplicate cancel or throw
      raf.flushFrame(timeoutAt + 500);
      assert.equal(engine.getSnapshot().session.state, 'CANCELLED');
      assert.equal(engine.getHistory().length, 0);
      engine.dispose();
    }

    // 3) Immediately after timeout with delayed rAF -> CANCELLED, no history
    {
      const clock = createFakeClock(1000);
      const storage = new MemoryStorageAdapter();
      const ctrl = createInvisibleBallController();
      const engine = new GameEngine({
        definition: INVISIBLE_BALL_DEFINITION,
        storage,
        clock,
        controller: ctrl,
      });
      ctrl.prepare(engine.getRoundContext(), 'seed-timeout-3');
      const challenge = ctrl.getUIState(engine.getSnapshot()).challenge;
      const timeoutAt =
        1000 +
        challenge.visibleDurationMs +
        challenge.targetHiddenMs +
        challenge.timeoutAfterTargetMs;

      raf.setNow(1000);
      ctrl.handleInputTrigger(engine.getRoundContext(), 'mouse', 1000);

      raf.setNow(timeoutAt + 1);
      clock.set(timeoutAt + 1);
      ctrl.handleInputTrigger(engine.getRoundContext(), 'mouse', timeoutAt + 1);
      assert.equal(engine.getSnapshot().session.state, 'CANCELLED');
      assert.equal(ctrl.getUIState(engine.getSnapshot()).phase, 'CANCELLED');
      assert.match(
        ctrl.getUIState(engine.getSnapshot()).earlyCancelMessage ?? '',
        /Hết thời gian chờ/,
      );
      assert.equal(engine.getHistory().length, 0);
      engine.dispose();
    }
  });
});

test('G07 timeout safety: delayed rAF crossing timeout cancels cleanly and ignores subsequent input', () => {
  withFakeRaf((raf) => {
    const clock = createFakeClock(2000);
    const storage = new MemoryStorageAdapter();
    const ctrl = createInvisibleBallController();
    const engine = new GameEngine({
      definition: INVISIBLE_BALL_DEFINITION,
      storage,
      clock,
      controller: ctrl,
    });
    ctrl.prepare(engine.getRoundContext(), 'seed-raf-delay');
    const challenge = ctrl.getUIState(engine.getSnapshot()).challenge;
    const timeoutAt =
      2000 +
      challenge.visibleDurationMs +
      challenge.targetHiddenMs +
      challenge.timeoutAfterTargetMs;

    raf.setNow(2000);
    ctrl.handleInputTrigger(engine.getRoundContext(), 'keyboard', 2000);
    assert.equal(engine.getSnapshot().session.state, 'PLAYING');

    // Simulate long background stall: next rAF arrives well after timeout
    raf.setNow(timeoutAt + 250);
    clock.set(timeoutAt + 250);
    raf.flushFrame(timeoutAt + 250);
    assert.equal(engine.getSnapshot().session.state, 'CANCELLED');
    assert.equal(engine.getHistory().length, 0);

    // Late input after rAF cancellation must be ignored
    ctrl.handleInputTrigger(engine.getRoundContext(), 'keyboard', timeoutAt + 260);
    assert.equal(engine.getSnapshot().session.state, 'CANCELLED');
    assert.equal(engine.getHistory().length, 0);
    engine.dispose();
  });
});
