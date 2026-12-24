import test from 'node:test';
import assert from 'node:assert/strict';
import { GameEngine } from '../src/core/engine/index.ts';
import {
  LocalStorageAdapter,
  MemoryStorageAdapter,
  STORAGE_KEY_V2,
} from '../src/core/storage/index.ts';
import {
  MIN_STOP_INTERVAL_MS,
  PERFECT_SECOND_DEFINITION,
  createPerfectSecondController,
  detectPerfectSecondTrend,
  extractValidRecentAttempts,
} from '../src/games/perfect-second/index.ts';

function createFakeClock(initialNow = 1000, initialIso = '2026-12-22T14:00:00.000Z') {
  let nowValue = initialNow;
  let isoCounter = 0;
  return {
    now() {
      return nowValue;
    },
    isoNow() {
      isoCounter += 1;
      return `2026-12-22T14:00:${String(isoCounter).padStart(2, '0')}.000Z`;
    },
    advance(ms) {
      nowValue += ms;
    },
    setNow(ms) {
      nowValue = ms;
    },
  };
}

function createFakeStorage(initial = {}, hooks = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      hooks.onSetItem?.(key, value, data);
      data.set(key, String(value));
    },
    removeItem(key) {
      hooks.onRemoveItem?.(key, data);
      data.delete(key);
    },
  };
}

function createHarness(options = {}) {
  const clock = options.clock ?? createFakeClock();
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

test('PS-CTRL-01: prepare initializes READY state with null startedAt', async () => {
  const { engine, controller } = createHarness();
  await engine.prepare();

  const snap = engine.getSnapshot();
  assert.equal(snap.session.state, 'READY');
  assert.equal(snap.session.startedAt, null);
  assert.equal(controller.getActiveActionLabel(snap), 'Bắt đầu');
});

test('PS-CTRL-02: full mouse round uses single authoritative start and stop timestamps', async () => {
  const clock = createFakeClock(500);
  const { engine, controller } = createHarness({ clock });
  await engine.prepare();

  assert.equal(controller.handleInputTrigger(engine.getRoundContext(), 'mouse'), true);
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');
  assert.equal(engine.getSnapshot().session.startedAt, 500);
  assert.equal(controller.getActiveActionLabel(engine.getSnapshot()), 'Dừng');

  clock.advance(10037);
  assert.equal(controller.handleInputTrigger(engine.getRoundContext(), 'mouse'), true);

  const snap = engine.getSnapshot();
  assert.equal(snap.session.state, 'COMPLETED');
  assert.equal(snap.session.endedAt, 10537);
  assert.equal(snap.session.result?.rawError, 37);
  assert.equal(snap.session.result?.score, 99.63);
  assert.equal(snap.session.result?.meta?.elapsedMs, 10037);
  assert.equal(snap.session.result?.meta?.deltaMs, 37);
  assert.equal(snap.session.result?.meta?.targetMs, 10000);
});

test('PS-CTRL-03: supports touch, pen, Space, and Enter inputs cleanly', async () => {
  for (const inputType of ['mouse', 'touch', 'pen']) {
    const clock = createFakeClock(100);
    const { engine, controller } = createHarness({ clock });
    await engine.prepare();

    assert.equal(controller.handleInputTrigger(engine.getRoundContext(), inputType), true);
    clock.advance(9963);
    assert.equal(controller.handleInputTrigger(engine.getRoundContext(), inputType), true);

    const snap = engine.getSnapshot();
    assert.equal(snap.session.state, 'COMPLETED');
    assert.equal(snap.session.result?.inputType, inputType);
    assert.equal(snap.session.result?.score, 99.63);
  }

  for (const key of [' ', 'Enter']) {
    const clock = createFakeClock(200);
    const { engine, controller } = createHarness({ clock });
    await engine.prepare();

    engine.dispatchKeyDown({
      key,
      code: key === ' ' ? 'Space' : 'Enter',
      repeat: false,
      shiftKey: false,
      altKey: false,
      ctrlKey: false,
      metaKey: false,
    });
    assert.equal(engine.getSnapshot().session.state, 'PLAYING');

    clock.advance(10000);
    engine.dispatchKeyDown({
      key,
      code: key === ' ' ? 'Space' : 'Enter',
      repeat: false,
      shiftKey: false,
      altKey: false,
      ctrlKey: false,
      metaKey: false,
    });
    assert.equal(engine.getSnapshot().session.state, 'COMPLETED');
    assert.equal(engine.getSnapshot().session.result?.inputType, 'keyboard');
    assert.equal(engine.getSnapshot().session.result?.isPerfect, true);
  }
});

test('PS-CTRL-04: repeated keydown events are blocked and cannot start or stop', async () => {
  const clock = createFakeClock(1000);
  const { engine } = createHarness({ clock });
  await engine.prepare();

  engine.dispatchKeyDown({
    key: ' ',
    code: 'Space',
    repeat: true,
    shiftKey: false,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
  });
  assert.equal(engine.getSnapshot().session.state, 'READY');

  engine.dispatchKeyDown({
    key: ' ',
    code: 'Space',
    repeat: false,
    shiftKey: false,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
  });
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');

  clock.advance(500);
  engine.dispatchKeyDown({
    key: ' ',
    code: 'Space',
    repeat: true,
    shiftKey: false,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
  });
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');
  assert.equal(engine.getSnapshot().session.result, null);
});

test('PS-CTRL-05: repeated start calls do not reset startedAt', async () => {
  const clock = createFakeClock(1000);
  const { engine } = createHarness({ clock });
  await engine.prepare();

  assert.equal(engine.start(), true);
  clock.advance(2500);
  assert.equal(engine.start(), false);
  assert.equal(engine.getSnapshot().session.startedAt, 1000);
});

test('PS-CTRL-06: repeated stop calls do not save duplicate records', async () => {
  const clock = createFakeClock(1000);
  const { engine, controller, storage } = createHarness({ clock });
  await engine.prepare();

  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');
  clock.advance(10010);
  assert.equal(controller.handleInputTrigger(engine.getRoundContext(), 'mouse'), true);
  clock.advance(1000);
  assert.equal(controller.handleInputTrigger(engine.getRoundContext(), 'mouse'), false);

  assert.equal(engine.getHistory('mouse').length, 1);
  assert.equal(storage.getHistory(engine.getHistory('mouse')[0]).length, 1);
});

test('PS-CTRL-07: ignores accidental sub-150ms stop and preserves full elapsed time at or above MIN_STOP_INTERVAL_MS', async () => {
  const clock = createFakeClock(1000);
  const { engine, controller } = createHarness({ clock });
  await engine.prepare();

  assert.equal(MIN_STOP_INTERVAL_MS, 150);
  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');
  clock.advance(50);
  assert.equal(controller.handleInputTrigger(engine.getRoundContext(), 'mouse'), false);
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');
  assert.equal(engine.getSnapshot().session.startedAt, 1000);

  clock.advance(150);
  assert.equal(controller.handleInputTrigger(engine.getRoundContext(), 'mouse'), true);

  const snap = engine.getSnapshot();
  assert.equal(snap.session.state, 'COMPLETED');
  assert.equal(snap.session.result?.meta?.elapsedMs, 200);
  assert.equal(snap.session.result?.meta?.deltaMs, -9800);
  assert.equal(snap.session.result?.rawError, 9800);
  assert.ok(Math.abs((snap.session.result?.score ?? 0) - 2) < 1e-12);
});

test('PS-CTRL-08: rapid retry and stale round context callbacks are rejected safely', async () => {
  const clock = createFakeClock(1000);
  const { engine, controller } = createHarness({ clock });
  await engine.prepare();

  const staleCtx = engine.getRoundContext();
  controller.handleInputTrigger(staleCtx, 'mouse');
  clock.advance(5000);

  await engine.retry();
  assert.equal(engine.getSnapshot().session.state, 'READY');

  assert.equal(controller.handleInputTrigger(staleCtx, 'mouse'), false);
  assert.equal(engine.getSnapshot().session.state, 'READY');
  assert.equal(engine.getHistory().length, 0);
});

test('PS-CTRL-09: input device switch during PLAYING cancels with INPUT_CHANGED and saves nothing', async () => {
  const combinations = [
    ['mouse', 'keyboard'],
    ['keyboard', 'mouse'],
    ['touch', 'mouse'],
    ['mouse', 'touch'],
    ['pen', 'touch'],
  ];

  for (const [startInput, stopInput] of combinations) {
    const clock = createFakeClock(1000);
    const { engine, controller } = createHarness({ clock });
    await engine.prepare();

    assert.equal(controller.handleInputTrigger(engine.getRoundContext(), startInput), true);
    clock.advance(3000);
    assert.equal(controller.handleInputTrigger(engine.getRoundContext(), stopInput), false);

    const snap = engine.getSnapshot();
    assert.equal(snap.session.state, 'CANCELLED');
    assert.equal(snap.session.cancelReason, 'INPUT_CHANGED');
    assert.equal(snap.session.result, null);
    assert.equal(engine.getHistory(startInput).length, 0);
    assert.equal(engine.getHistory(stopInput).length, 0);
  }
});

test('PS-CTRL-10: Space start followed by Enter stop remains keyboard and completes', async () => {
  const clock = createFakeClock(1000);
  const { engine } = createHarness({ clock });
  await engine.prepare();

  engine.dispatchKeyDown({
    key: ' ',
    code: 'Space',
    repeat: false,
    shiftKey: false,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
  });
  clock.advance(10000);
  engine.dispatchKeyDown({
    key: 'Enter',
    code: 'Enter',
    repeat: false,
    shiftKey: false,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
  });

  const snap = engine.getSnapshot();
  assert.equal(snap.session.state, 'COMPLETED');
  assert.equal(snap.session.result?.inputType, 'keyboard');
  assert.equal(snap.session.result?.isPerfect, true);
});

test('PS-CTRL-11: WINDOW_BLUR cancels PLAYING but never READY or COMPLETED, and never double-cancels with TAB_HIDDEN', async () => {
  const clock = createFakeClock(1000);
  const { engine, controller } = createHarness({ clock });
  await engine.prepare();

  // READY is not cancelled by WINDOW_BLUR or TAB_HIDDEN
  assert.equal(engine.cancel('WINDOW_BLUR'), false);
  assert.equal(engine.cancel('TAB_HIDDEN'), false);
  assert.equal(engine.getSnapshot().session.state, 'READY');

  // PLAYING cancels once on WINDOW_BLUR + TAB_HIDDEN arriving together
  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');
  clock.advance(4000);
  assert.equal(engine.cancel('WINDOW_BLUR'), true);
  assert.equal(engine.cancel('TAB_HIDDEN'), false);
  assert.equal(engine.getSnapshot().session.state, 'CANCELLED');
  assert.equal(engine.getSnapshot().session.cancelReason, 'WINDOW_BLUR');
  assert.equal(engine.getHistory().length, 0);

  // COMPLETED cannot be overwritten by WINDOW_BLUR
  await engine.retry();
  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');
  clock.advance(10000);
  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');
  assert.equal(engine.getSnapshot().session.state, 'COMPLETED');
  assert.equal(engine.cancel('WINDOW_BLUR'), false);
  assert.equal(engine.getSnapshot().session.state, 'COMPLETED');
});

test('PS-CTRL-12: negative clock drift is rejected safely without saving corrupt result', async () => {
  const clock = createFakeClock(5000);
  const { engine, controller } = createHarness({ clock });
  await engine.prepare();

  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');
  clock.setNow(4000);
  assert.equal(controller.handleInputTrigger(engine.getRoundContext(), 'mouse'), false);
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');
  assert.equal(engine.getHistory().length, 0);
});

test('PS-CTRL-13: tracks previousBest for exact millisecond improvement on 99,99% ties', async () => {
  const clock = createFakeClock(1000);
  const { engine, controller } = createHarness({ clock });

  await engine.prepare();
  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');
  clock.advance(10000.8);
  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');
  assert.equal(engine.getSnapshot().lastSaveOutcome?.decision.reason, 'first-record');

  await engine.retry();
  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');
  clock.advance(10000.2);
  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');

  const snap = engine.getSnapshot();
  assert.equal(snap.lastSaveOutcome?.decision.reason, 'improved');
  assert.ok(Math.abs((snap.previousBest?.rawError ?? 0) - 0.8) < 1e-9);
  assert.ok(Math.abs((snap.best?.rawError ?? 0) - 0.2) < 1e-9);
});

test('PS-CTRL-14: LocalStorageAdapter persists 3 recent attempts and trend across engine reload', async () => {
  const fake = createFakeStorage();
  const clock = createFakeClock(1000);
  const storage1 = new LocalStorageAdapter({ storage: fake });
  const { engine: engine1, controller: ctrl1 } = createHarness({ clock, storage: storage1 });

  for (const elapsed of [9900, 9950, 9975]) {
    await engine1.prepare();
    ctrl1.handleInputTrigger(engine1.getRoundContext(), 'mouse');
    clock.advance(elapsed);
    ctrl1.handleInputTrigger(engine1.getRoundContext(), 'mouse');
  }

  // Reload into a fresh engine & adapter backed by the same storage
  const storage2 = new LocalStorageAdapter({ storage: fake });
  const { engine: engine2 } = createHarness({ clock, storage: storage2 });
  await engine2.prepare();

  const recent = extractValidRecentAttempts(engine2.getHistory('mouse'));
  assert.equal(recent.length, 3);
  assert.equal(recent[0].elapsedMs, 9975);
  assert.equal(recent[1].elapsedMs, 9950);
  assert.equal(recent[2].elapsedMs, 9900);
  assert.equal(detectPerfectSecondTrend(recent)?.kind, 'all-early');
  assert.equal(engine2.getSnapshot().best?.rawError, 25);
});

test('PS-CTRL-15: storage quota fallback keeps gameplay working and updates in-memory history', async () => {
  const fake = createFakeStorage({}, {
    onSetItem() {
      const err = new Error('QuotaExceededError');
      err.name = 'QuotaExceededError';
      throw err;
    },
  });
  const clock = createFakeClock(1000);
  const storage = new LocalStorageAdapter({ storage: fake });
  const { engine, controller } = createHarness({ clock, storage });

  await engine.prepare();
  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');
  clock.advance(10037);
  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');

  const snap = engine.getSnapshot();
  assert.equal(snap.session.state, 'COMPLETED');
  assert.equal(snap.session.result?.score, 99.63);
  assert.equal(snap.lastSaveOutcome?.persisted, false);
  assert.equal(snap.storageStatus.mode, 'memory');
  assert.equal(snap.storageStatus.reason, 'quota');
  assert.equal(engine.getHistory().length, 1);
});

test('PS-CTRL-16: storage conflict protects external V2 data while completing round in memory', async () => {
  const fake = createFakeStorage();
  const clock = createFakeClock(1000);
  const storage = new LocalStorageAdapter({ storage: fake });
  const { engine, controller } = createHarness({ clock, storage });

  await engine.prepare();
  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');
  clock.advance(10050);
  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');

  const externalDoc = JSON.stringify({ schemaVersion: 2, groups: [] });
  fake.setItem(STORAGE_KEY_V2, externalDoc);

  await engine.retry();
  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');
  clock.advance(10010);
  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');

  const snap = engine.getSnapshot();
  assert.equal(snap.session.state, 'COMPLETED');
  assert.equal(snap.lastSaveOutcome?.persisted, false);
  assert.equal(snap.storageStatus.mode, 'memory');
  assert.equal(snap.storageStatus.reason, 'conflict');
  assert.equal(fake.getItem(STORAGE_KEY_V2), externalDoc);
});

test('PS-CTRL-17: PERFECT_SECOND_DEFINITION.loadController resolves a working controller', async () => {
  assert.equal(typeof PERFECT_SECOND_DEFINITION.loadController, 'function');
  const factory = await PERFECT_SECOND_DEFINITION.loadController();
  const controller = factory();
  const clock = createFakeClock(100);
  const engine = new GameEngine({
    definition: PERFECT_SECOND_DEFINITION,
    clock,
    controller,
  });

  await engine.prepare();
  assert.equal(engine.getSnapshot().session.state, 'READY');
  assert.equal(controller.getActiveActionLabel(engine.getSnapshot()), 'Bắt đầu');
});

test('PS-CTRL-18: dispose clears state and ignores subsequent controller triggers', async () => {
  const clock = createFakeClock(1000);
  const { engine, controller } = createHarness({ clock });
  await engine.prepare();

  const ctx = engine.getRoundContext();
  engine.dispose();

  assert.equal(controller.handleInputTrigger(ctx, 'mouse'), false);
  assert.equal(engine.getSnapshot().disposed, true);
  assert.equal(engine.getHistory().length, 0);
});

test('PS-CTRL-19: onKeyDown ignores modifier chords and non-activation keys', async () => {
  const clock = createFakeClock(1000);
  const { engine } = createHarness({ clock });
  await engine.prepare();

  for (const ev of [
    { key: ' ', code: 'Space', repeat: false, shiftKey: false, altKey: false, ctrlKey: true, metaKey: false },
    { key: 'Enter', code: 'Enter', repeat: false, shiftKey: false, altKey: true, ctrlKey: false, metaKey: false },
    { key: ' ', code: 'Space', repeat: false, shiftKey: false, altKey: false, ctrlKey: false, metaKey: true },
    { key: 'Escape', code: 'Escape', repeat: false, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false },
    { key: 'a', code: 'KeyA', repeat: false, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false },
  ]) {
    engine.dispatchKeyDown(ev);
  }

  assert.equal(engine.getSnapshot().session.state, 'READY');
});

test('PS-CTRL-20: equal and worse results retain existing personal best without false improvement', async () => {
  const clock = createFakeClock(1000);
  const { engine, controller } = createHarness({ clock });

  await engine.prepare();
  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');
  clock.advance(10025);
  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');
  assert.equal(engine.getSnapshot().best?.rawError, 25);

  await engine.retry();
  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');
  clock.advance(9975);
  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');
  assert.equal(engine.getSnapshot().lastSaveOutcome?.decision.reason, 'equal');
  assert.equal(engine.getSnapshot().best?.rawError, 25);

  await engine.retry();
  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');
  clock.advance(10150);
  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');
  assert.equal(engine.getSnapshot().lastSaveOutcome?.decision.reason, 'worse');
  assert.equal(engine.getSnapshot().best?.rawError, 25);
});

test('PS-CTRL-21: preserves V1 storage untouched and never auto-runs V1 migration', async () => {
  const v1Raw = JSON.stringify([{ g: 2, n: 99.63 }]);
  const fake = createFakeStorage({ 'almost100.playful.v1': v1Raw });
  const clock = createFakeClock(1000);
  const storage = new LocalStorageAdapter({ storage: fake });
  const { engine, controller } = createHarness({ clock, storage });

  await engine.prepare();
  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');
  clock.advance(10050);
  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');

  assert.equal(fake.getItem('almost100.playful.v1'), v1Raw);
  assert.equal(storage.getMigrationStatus().status, 'not-migrated');
  assert.ok(fake.getItem(STORAGE_KEY_V2) !== null);
});

test('PS-CTRL-22: corrupted V2 document activates protected memory fallback without blocking play', async () => {
  const fake = createFakeStorage({ [STORAGE_KEY_V2]: '{corrupted json' });
  const clock = createFakeClock(1000);
  const storage = new LocalStorageAdapter({ storage: fake });
  const { engine, controller } = createHarness({ clock, storage });

  await engine.prepare();
  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');
  clock.advance(10000);
  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');

  const snap = engine.getSnapshot();
  assert.equal(snap.session.state, 'COMPLETED');
  assert.equal(snap.session.result?.isPerfect, true);
  assert.equal(snap.storageStatus.mode, 'memory');
  assert.equal(snap.storageStatus.reason, 'corrupted-data');
  assert.equal(fake.getItem(STORAGE_KEY_V2), '{corrupted json');
});

test('PS-CTRL-23: USER_CANCELLED and POINTER_CANCELLED never save results or pollute history', async () => {
  const clock = createFakeClock(1000);
  const { engine, controller } = createHarness({ clock });

  await engine.prepare();
  engine.cancel('USER_CANCELLED');
  assert.equal(engine.getSnapshot().session.state, 'CANCELLED');
  assert.equal(engine.getHistory().length, 0);

  await engine.retry();
  controller.handleInputTrigger(engine.getRoundContext(), 'touch');
  clock.advance(2500);
  engine.cancel('POINTER_CANCELLED');
  assert.equal(engine.getSnapshot().session.state, 'CANCELLED');
  assert.equal(engine.getSnapshot().session.cancelReason, 'POINTER_CANCELLED');
  assert.equal(engine.getHistory('touch').length, 0);
});

test('PS-CTRL-24: separates history and personal best across mouse, touch, and keyboard', async () => {
  const clock = createFakeClock(1000);
  const { engine, controller } = createHarness({ clock });

  await engine.prepare();
  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');
  clock.advance(10100);
  controller.handleInputTrigger(engine.getRoundContext(), 'mouse');

  await engine.retry();
  controller.handleInputTrigger(engine.getRoundContext(), 'touch');
  clock.advance(10050);
  controller.handleInputTrigger(engine.getRoundContext(), 'touch');

  await engine.retry();
  controller.handleInputTrigger(engine.getRoundContext(), 'keyboard');
  clock.advance(10010);
  controller.handleInputTrigger(engine.getRoundContext(), 'keyboard');

  assert.equal(engine.getHistory('mouse').length, 1);
  assert.equal(engine.getHistory('touch').length, 1);
  assert.equal(engine.getHistory('keyboard').length, 1);
  assert.equal(engine.getHistory('mouse')[0].rawError, 100);
  assert.equal(engine.getHistory('touch')[0].rawError, 50);
  assert.equal(engine.getHistory('keyboard')[0].rawError, 10);
});

test('PS-CTRL-25: onActiveAction fallback completes round cleanly using current inputType', async () => {
  const clock = createFakeClock(1000);
  const { engine } = createHarness({ clock });
  await engine.prepare();

  engine.triggerActiveAction();
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');

  clock.advance(10020);
  engine.triggerActiveAction();
  assert.equal(engine.getSnapshot().session.state, 'COMPLETED');
  assert.equal(engine.getSnapshot().session.result?.rawError, 20);
});
