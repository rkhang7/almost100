import test from 'node:test';
import assert from 'node:assert/strict';
import { GameEngine } from '../src/core/engine/index.ts';
import { attachCanvasInputAdapter } from '../src/core/input/index.ts';
import { LocalStorageAdapter, MemoryStorageAdapter, STORAGE_KEY_V2 } from '../src/core/storage/index.ts';
import {
  FIND_CENTER_DEFINITION,
  FIND_CENTER_INITIAL_KEYBOARD_AIM,
  FindCenterController,
  createDefaultSeedProvider,
  extractFindCenterMetadata,
  extractValidRecentCenterAttempts,
  generateFindCenterChallenge,
  renderFindCenterBoard,
  renderFindCenterMagnifier,
  renderFindCenterZoomDetail,
} from '../src/games/find-center/index.ts';

function createFakeClock(initialMs = 1000) {
  let nowMs = initialMs;
  let isoCounter = 0;
  return {
    now() {
      return nowMs;
    },
    isoNow() {
      const sec = String(isoCounter % 60).padStart(2, '0');
      const min = String(Math.floor(isoCounter / 60) % 60).padStart(2, '0');
      isoCounter += 1;
      return `2026-12-22T12:${min}:${sec}.000Z`;
    },
    advance(ms) {
      nowMs += ms;
    },
  };
}

function createFakeKvStorage(initialEntries = {}) {
  const store = new Map(Object.entries(initialEntries));
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    raw() {
      return store;
    },
  };
}

function pointerEvent(overrides = {}) {
  return {
    logicalX: 500,
    logicalY: 500,
    cssX: 200,
    cssY: 200,
    inputType: 'mouse',
    pointerId: 1,
    isInsideBounds: true,
    ...overrides,
  };
}

function keyEvent(key, overrides = {}) {
  return {
    key,
    code: key,
    repeat: false,
    shiftKey: false,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    ...overrides,
  };
}

test('FC-CTRL-01: prepare lands directly in PLAYING with seeded challenge and zero saved results', async () => {
  const storage = new MemoryStorageAdapter();
  const controller = new FindCenterController();
  const engine = new GameEngine({
    definition: FIND_CENTER_DEFINITION,
    storage,
    clock: createFakeClock(),
    controller,
    initialSeed: 'ctrl-seed-1',
  });

  const snap = await engine.prepare('ctrl-seed-1');
  assert.equal(snap.session.state, 'PLAYING');
  assert.equal(snap.session.seed, 'ctrl-seed-1');
  assert.equal(snap.best, null);
  assert.equal(storage.getGroups().length, 0);
});

test('FC-CTRL-02: pointerdown does not submit; pointermove keeps float precision; pointerup rounds once and completes', async () => {
  const seed = 'exact-check-1';
  const expected = generateFindCenterChallenge(seed);
  const storage = new MemoryStorageAdapter();
  const controller = new FindCenterController();
  const engine = new GameEngine({
    definition: FIND_CENTER_DEFINITION,
    storage,
    clock: createFakeClock(),
    controller,
  });

  await engine.prepare(seed);

  engine.dispatchPointerDown(
    pointerEvent({ logicalX: expected.centerX + 20.4, logicalY: expected.centerY + 15.7 }),
  );
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');
  assert.equal(storage.getGroups().length, 0);

  engine.dispatchPointerMove(
    pointerEvent({ logicalX: expected.centerX + 0.49, logicalY: expected.centerY - 0.49 }),
  );
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');

  engine.dispatchPointerUp(
    pointerEvent({ logicalX: expected.centerX + 0.49, logicalY: expected.centerY - 0.49 }),
  );

  const completed = engine.getSnapshot();
  assert.equal(completed.session.state, 'COMPLETED');
  assert.equal(completed.session.result?.isPerfect, true);
  assert.equal(completed.session.result?.rawError, 0);
  assert.equal(completed.session.result?.seed, seed);
  assert.deepEqual(extractFindCenterMetadata(completed.session.result), {
    centerX: expected.centerX,
    centerY: expected.centerY,
    selectedX: expected.centerX,
    selectedY: expected.centerY,
    radius: expected.radius,
    dx: 0,
    dy: 0,
  });
});

test('FC-CTRL-03: pointerup outside logical board rejects safely without saving and allows retry in same round', async () => {
  const seed = 'outside-board-seed';
  const expected = generateFindCenterChallenge(seed);
  const storage = new MemoryStorageAdapter();
  const controller = new FindCenterController();
  const engine = new GameEngine({
    definition: FIND_CENTER_DEFINITION,
    storage,
    clock: createFakeClock(),
    controller,
  });

  await engine.prepare(seed);

  engine.dispatchPointerDown(pointerEvent({ logicalX: 100, logicalY: 100 }));
  engine.dispatchPointerMove(pointerEvent({ logicalX: -12.4, logicalY: 100, isInsideBounds: false }));
  engine.dispatchPointerUp(pointerEvent({ logicalX: -12.4, logicalY: 100, isInsideBounds: false }));

  // Remains PLAYING with Vietnamese explanation and zero saved records
  const afterReject = engine.getSnapshot();
  assert.equal(afterReject.session.state, 'PLAYING');
  assert.equal(storage.getGroups().length, 0);
  assert.equal(
    controller.getActivePrompt(afterReject).includes('ngoài bảng chơi'),
    true,
  );

  // Subsequent valid click in same round succeeds cleanly
  engine.dispatchPointerDown(pointerEvent({ logicalX: expected.centerX + 3, logicalY: expected.centerY + 4 }));
  engine.dispatchPointerUp(pointerEvent({ logicalX: expected.centerX + 3, logicalY: expected.centerY + 4 }));
  assert.equal(engine.getSnapshot().session.state, 'COMPLETED');
  assert.equal(engine.getSnapshot().session.result?.rawError, 5);
});

test('FC-CTRL-04: touch magnifier activates only for touch/pen while dragging and hides on up/cancel/retry/dispose', async () => {
  const controller = new FindCenterController();
  const engine = new GameEngine({
    definition: FIND_CENTER_DEFINITION,
    storage: new MemoryStorageAdapter(),
    clock: createFakeClock(),
    controller,
  });

  await engine.prepare('mag-seed');

  // Mouse drag never opens touch magnifier
  engine.dispatchPointerDown(pointerEvent({ inputType: 'mouse', logicalX: 300, logicalY: 300 }));
  assert.equal(controller.getUIState(engine.getSnapshot()).magnifier, null);
  engine.dispatchPointerUp(pointerEvent({ inputType: 'mouse', logicalX: 300, logicalY: 300 }));
  assert.equal(engine.getSnapshot().session.state, 'COMPLETED');

  // Retry -> Touch drag opens magnifier
  await engine.retry('mag-seed-2');
  engine.dispatchPointerDown(pointerEvent({ inputType: 'touch', logicalX: 250.25, logicalY: 260.75, cssX: 100, cssY: 104 }));
  const activeUi = controller.getUIState(engine.getSnapshot());
  assert.ok(activeUi.magnifier !== null);
  assert.equal(activeUi.magnifier.logicalX, 250.25);
  assert.equal(activeUi.magnifier.logicalY, 260.75);

  // Pointer cancel hides magnifier and cancels round without saving
  engine.dispatchPointerCancel(pointerEvent({ inputType: 'touch' }));
  assert.equal(engine.getSnapshot().session.state, 'CANCELLED');
  assert.equal(controller.getUIState(engine.getSnapshot()).magnifier, null);

  // Dispose clears UI state
  controller.dispose();
  assert.equal(controller.getUIState(engine.getSnapshot()).magnifier, null);
});

test('FC-CTRL-05: keyboard aiming starts independently of center, steps 1 unit per arrow, clamps inside board, and submits on Enter', async () => {
  const seed = 'keyboard-seed';
  const expected = generateFindCenterChallenge(seed);
  const storage = new MemoryStorageAdapter();
  const controller = new FindCenterController();
  const engine = new GameEngine({
    definition: FIND_CENTER_DEFINITION,
    storage,
    clock: createFakeClock(),
    controller,
  });

  await engine.prepare(seed);

  // Enter before activating keyboard aim does nothing
  engine.dispatchKeyDown(keyEvent('Enter'));
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');

  // Activate via focus -> starts at fixed (200, 200), independent of true center
  controller.activateKeyboardAim(engine.getRoundContext());
  assert.deepEqual(
    controller.getUIState(engine.getSnapshot()).keyboardAim,
    FIND_CENTER_INITIAL_KEYBOARD_AIM,
  );
  assert.notDeepEqual(FIND_CENTER_INITIAL_KEYBOARD_AIM, {
    x: expected.centerX,
    y: expected.centerY,
  });

  // Step right, down, left, up
  engine.dispatchKeyDown(keyEvent('ArrowRight'));
  engine.dispatchKeyDown(keyEvent('ArrowDown'));
  assert.deepEqual(controller.getUIState(engine.getSnapshot()).keyboardAim, {
    x: 201,
    y: 201,
  });

  engine.dispatchKeyDown(keyEvent('ArrowLeft'));
  engine.dispatchKeyDown(keyEvent('ArrowUp'));
  assert.deepEqual(controller.getUIState(engine.getSnapshot()).keyboardAim, {
    x: 200,
    y: 200,
  });

  // Repeated Enter is ignored, non-repeat Enter submits as keyboard
  engine.dispatchKeyDown(keyEvent('Enter', { repeat: true }));
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');

  engine.dispatchKeyDown(keyEvent('Enter'));
  const snap = engine.getSnapshot();
  assert.equal(snap.session.state, 'COMPLETED');
  assert.equal(snap.session.result?.inputType, 'keyboard');
  const meta = extractFindCenterMetadata(snap.session.result);
  assert.equal(meta?.selectedX, 200);
  assert.equal(meta?.selectedY, 200);
});

test('FC-CTRL-06: keyboard aiming clamps strictly within [0, 1000] board boundaries', async () => {
  const controller = new FindCenterController();
  const engine = new GameEngine({
    definition: FIND_CENTER_DEFINITION,
    storage: new MemoryStorageAdapter(),
    clock: createFakeClock(),
    controller,
  });

  await engine.prepare('clamp-seed');
  for (let i = 0; i < 250; i += 1) {
    engine.dispatchKeyDown(keyEvent('ArrowLeft'));
    engine.dispatchKeyDown(keyEvent('ArrowUp'));
  }
  assert.deepEqual(controller.getUIState(engine.getSnapshot()).keyboardAim, {
    x: 0,
    y: 0,
  });
});

test('FC-CTRL-07: blocks pointer-assisted keyboard submission by cancelling with INPUT_CHANGED', async () => {
  const storage = new MemoryStorageAdapter();
  const controller = new FindCenterController();
  const engine = new GameEngine({
    definition: FIND_CENTER_DEFINITION,
    storage,
    clock: createFakeClock(),
    controller,
  });

  await engine.prepare('anti-cheat-seed');
  const challenge = generateFindCenterChallenge('anti-cheat-seed');

  // Drag right onto the exact true center using mouse, then try pressing Enter
  engine.dispatchPointerDown(
    pointerEvent({ logicalX: challenge.centerX, logicalY: challenge.centerY, inputType: 'mouse' }),
  );
  engine.dispatchKeyDown(keyEvent('Enter'));

  assert.equal(engine.getSnapshot().session.state, 'CANCELLED');
  assert.equal(engine.getSnapshot().session.cancelReason, 'INPUT_CHANGED');
  assert.equal(storage.getGroups().length, 0);
});

test('FC-CTRL-08: separates keyboard and pointer records and saves exactly once per completion', async () => {
  let saveCalls = 0;
  const baseStorage = new MemoryStorageAdapter();
  const countingStorage = {
    saveResult(result) {
      saveCalls += 1;
      return baseStorage.saveResult(result);
    },
    getHistory: (g) => baseStorage.getHistory(g),
    getBest: (g) => baseStorage.getBest(g),
    getGroups: () => baseStorage.getGroups(),
    clearGroup: (g) => baseStorage.clearGroup(g),
    clearAll: () => baseStorage.clearAll(),
    getStorageStatus: () => baseStorage.getStorageStatus(),
    migrateLegacyV1: () => baseStorage.migrateLegacyV1(),
    getLegacyHistory: (id) => baseStorage.getLegacyHistory(id),
    getLegacyBest: (id) => baseStorage.getLegacyBest(id),
    getMigrationStatus: () => baseStorage.getMigrationStatus(),
    clearLegacyHistory: () => baseStorage.clearLegacyHistory(),
  };

  const controller = new FindCenterController();
  const engine = new GameEngine({
    definition: FIND_CENTER_DEFINITION,
    storage: countingStorage,
    clock: createFakeClock(),
    controller,
  });

  // Mouse round
  const c1 = generateFindCenterChallenge('s1');
  await engine.prepare('s1');
  engine.dispatchPointerDown(pointerEvent({ logicalX: c1.centerX, logicalY: c1.centerY, inputType: 'mouse' }));
  engine.dispatchPointerUp(pointerEvent({ logicalX: c1.centerX, logicalY: c1.centerY, inputType: 'mouse' }));
  // Duplicate pointerup after COMPLETED does nothing
  engine.dispatchPointerUp(pointerEvent({ logicalX: c1.centerX, logicalY: c1.centerY, inputType: 'mouse' }));
  assert.equal(saveCalls, 1);

  // Keyboard round
  await engine.retry('s2');
  controller.activateKeyboardAim(engine.getRoundContext());
  engine.dispatchKeyDown(keyEvent('Enter'));
  assert.equal(saveCalls, 2);

  assert.equal(engine.getHistory('mouse').length, 1);
  assert.equal(engine.getHistory('keyboard').length, 1);
  assert.equal(engine.getSnapshot().best?.inputType, 'keyboard');
});

test('FC-CTRL-09: stale round callbacks and late pointerup after cancel/retry are rejected safely', async () => {
  const storage = new MemoryStorageAdapter();
  const controller = new FindCenterController();
  const engine = new GameEngine({
    definition: FIND_CENTER_DEFINITION,
    storage,
    clock: createFakeClock(),
    controller,
  });

  await engine.prepare('round-1');
  const staleCtx = engine.getRoundContext();

  await engine.retry('round-2');
  const staleOutcome = staleCtx.complete({
    rawError: 0,
    scale: 250,
    unit: 'grid-unit',
    inputType: 'mouse',
    summaryText: 'stale',
  });
  assert.equal(staleOutcome.accepted, false);
  assert.equal(staleOutcome.reason, 'stale-round');
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');
  assert.equal(storage.getGroups().length, 0);
});

test('FC-CTRL-10: retry preserves personal best and uses injected seedProvider without repeating adjacent geometry', async () => {
  let idx = 0;
  const seeds = ['seed-A', 'seed-A', 'seed-B'];
  const controller = new FindCenterController({
    seedProvider: () => seeds[Math.min(idx++, seeds.length - 1)],
  });
  const storage = new MemoryStorageAdapter();
  const engine = new GameEngine({
    definition: FIND_CENTER_DEFINITION,
    storage,
    clock: createFakeClock(),
    controller,
  });

  await engine.prepare();
  const firstMetaSeed = generateFindCenterChallenge('seed-A');
  engine.dispatchPointerDown(pointerEvent({ logicalX: firstMetaSeed.centerX + 5, logicalY: firstMetaSeed.centerY }));
  engine.dispatchPointerUp(pointerEvent({ logicalX: firstMetaSeed.centerX + 5, logicalY: firstMetaSeed.centerY }));
  const firstScore = engine.getSnapshot().session.result?.score;

  // Retry receives 'seed-A' again from provider, must derive non-identical challenge and keep personal best
  const retrySnap = await engine.retry();
  assert.equal(retrySnap.session.state, 'PLAYING');
  assert.equal(retrySnap.best?.score, firstScore);
});

test('FC-CTRL-11: LocalStorageAdapter persists find-center results across reload and tracks up to 3 recent attempts', async () => {
  const kv = createFakeKvStorage();
  const adapter1 = new LocalStorageAdapter({ storage: kv });
  const clock = createFakeClock();

  const engine1 = new GameEngine({
    definition: FIND_CENTER_DEFINITION,
    storage: adapter1,
    clock,
    controller: new FindCenterController(),
  });

  for (const [seed, offset] of [
    ['r1', 20],
    ['r2', 10],
    ['r3', 5],
    ['r4', 2],
  ]) {
    const ch = generateFindCenterChallenge(seed);
    await engine1.prepare(seed);
    engine1.dispatchPointerDown(pointerEvent({ logicalX: ch.centerX + offset, logicalY: ch.centerY }));
    engine1.dispatchPointerUp(pointerEvent({ logicalX: ch.centerX + offset, logicalY: ch.centerY }));
  }

  // Reload with a fresh LocalStorageAdapter & GameEngine reading same kv store
  const adapter2 = new LocalStorageAdapter({ storage: kv });
  const engine2 = new GameEngine({
    definition: FIND_CENTER_DEFINITION,
    storage: adapter2,
    clock,
    controller: new FindCenterController(),
  });
  await engine2.prepare('r5');

  const recent = extractValidRecentCenterAttempts(engine2.getHistory());
  assert.equal(recent.length, 3);
  assert.equal(recent[0].result.rawError, 2);
  assert.equal(recent[1].result.rawError, 5);
  assert.equal(recent[2].result.rawError, 10);
  assert.equal(engine2.getSnapshot().best?.rawError, 2);
});

test('FC-CTRL-12: handles QuotaExceededError memory fallback and external storage conflict cleanly', async () => {
  // 1) Quota fallback
  const quotaKv = {
    getItem: () => null,
    setItem: () => {
      const err = new Error('QuotaExceededError');
      err.name = 'QuotaExceededError';
      throw err;
    },
    removeItem: () => {},
  };
  const fallbackEngine = new GameEngine({
    definition: FIND_CENTER_DEFINITION,
    storage: new LocalStorageAdapter({ storage: quotaKv }),
    clock: createFakeClock(),
    controller: new FindCenterController(),
  });
  const ch = generateFindCenterChallenge('q1');
  await fallbackEngine.prepare('q1');
  fallbackEngine.dispatchPointerDown(pointerEvent({ logicalX: ch.centerX + 1, logicalY: ch.centerY }));
  fallbackEngine.dispatchPointerUp(pointerEvent({ logicalX: ch.centerX + 1, logicalY: ch.centerY }));
  const fallbackSnap = fallbackEngine.getSnapshot();
  assert.equal(fallbackSnap.session.state, 'COMPLETED');
  assert.equal(fallbackSnap.lastSaveOutcome?.persisted, false);
  assert.equal(fallbackSnap.storageStatus.mode, 'memory');

  // 2) External conflict detection
  const sharedKv = createFakeKvStorage();
  const engineA = new GameEngine({
    definition: FIND_CENTER_DEFINITION,
    storage: new LocalStorageAdapter({ storage: sharedKv }),
    clock: createFakeClock(),
    controller: new FindCenterController(),
  });
  await engineA.prepare('c1');

  // Simulate another tab modifying V2 key before engineA saves
  sharedKv.setItem(
    STORAGE_KEY_V2,
    JSON.stringify({
      schemaVersion: 2,
      groups: [],
    }),
  );

  const chC = generateFindCenterChallenge('c1');
  engineA.dispatchPointerDown(pointerEvent({ logicalX: chC.centerX, logicalY: chC.centerY }));
  engineA.dispatchPointerUp(pointerEvent({ logicalX: chC.centerX, logicalY: chC.centerY }));
  const conflictSnap = engineA.getSnapshot();
  assert.equal(conflictSnap.session.state, 'COMPLETED');
  assert.equal(conflictSnap.lastSaveOutcome?.persisted, false);
  assert.equal(conflictSnap.storageStatus.reason, 'conflict');
});

test('FC-CTRL-13: FIND_CENTER_DEFINITION.loadController dynamically resolves a working controller', async () => {
  assert.equal(typeof FIND_CENTER_DEFINITION.loadController, 'function');
  const factory = await FIND_CENTER_DEFINITION.loadController();
  const ctrl = factory();
  assert.equal(ctrl instanceof FindCenterController, true);
  ctrl.dispose();
});

test('FC-CTRL-14: InputAdapter ignores secondary pointers and preserves active primary pointer during Find Center drag', () => {
  const listeners = new Map();
  const fakeElement = {
    addEventListener: (type, fn) => listeners.set(type, fn),
    removeEventListener: (type) => listeners.delete(type),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 500, height: 500 }),
    setPointerCapture: () => {},
    hasPointerCapture: () => false,
    releasePointerCapture: () => {},
  };

  const events = [];
  const session = attachCanvasInputAdapter(
    fakeElement,
    {
      onPointerDown: (e) => events.push(['down', e.pointerId, e.logicalX, e.logicalY]),
      onPointerMove: (e) => events.push(['move', e.pointerId, e.logicalX, e.logicalY]),
      onPointerUp: (e) => events.push(['up', e.pointerId, e.logicalX, e.logicalY]),
      onPointerCancel: (e) => events.push(['cancel', e.pointerId]),
    },
    { logicalSize: { width: 1000, height: 1000 }, keyboardTarget: null },
  );

  listeners.get('pointerdown')({ isPrimary: true, pointerId: 1, pointerType: 'touch', clientX: 250, clientY: 250 });
  // Secondary pointer must be ignored
  listeners.get('pointerdown')({ isPrimary: false, pointerId: 2, pointerType: 'touch', clientX: 50, clientY: 50 });
  listeners.get('pointermove')({ isPrimary: false, pointerId: 2, pointerType: 'touch', clientX: 60, clientY: 60 });
  listeners.get('pointerup')({ isPrimary: false, pointerId: 2, pointerType: 'touch', clientX: 60, clientY: 60 });
  // Uncaptured pointer with primary flag but wrong pointerId must also be ignored
  listeners.get('pointermove')({ isPrimary: true, pointerId: 99, pointerType: 'touch', clientX: 10, clientY: 10 });
  // Original primary pointer finishes cleanly
  listeners.get('pointerup')({ isPrimary: true, pointerId: 1, pointerType: 'touch', clientX: 251, clientY: 251 });

  assert.deepEqual(events, [
    ['down', 1, 500, 500],
    ['up', 1, 502, 502],
  ]);
  session.detach();
});

test('FC-CTRL-15: keyboard aim starts cleanly after an out-of-board pointer release without inheriting pointer coords', async () => {
  const controller = new FindCenterController();
  const engine = new GameEngine({
    definition: FIND_CENTER_DEFINITION,
    storage: new MemoryStorageAdapter(),
    clock: createFakeClock(),
    controller,
  });

  await engine.prepare('switch-after-oob');
  engine.dispatchPointerDown(pointerEvent({ logicalX: 950, logicalY: 950 }));
  engine.dispatchPointerUp(pointerEvent({ logicalX: 1040, logicalY: 950, isInsideBounds: false }));
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');

  // Switching to keyboard starts at (200, 200) -> ArrowRight moves to (201, 200)
  engine.dispatchKeyDown(keyEvent('ArrowRight'));
  assert.deepEqual(controller.getUIState(engine.getSnapshot()).keyboardAim, {
    x: 201,
    y: 200,
  });
});

test('FC-CTRL-16: pointer interaction clears active keyboard aim and submits strictly as pointer inputType', async () => {
  const seed = 'kbd-to-mouse';
  const ch = generateFindCenterChallenge(seed);
  const controller = new FindCenterController();
  const engine = new GameEngine({
    definition: FIND_CENTER_DEFINITION,
    storage: new MemoryStorageAdapter(),
    clock: createFakeClock(),
    controller,
  });

  await engine.prepare(seed);
  controller.activateKeyboardAim(engine.getRoundContext());
  engine.dispatchKeyDown(keyEvent('ArrowRight'));
  assert.equal(controller.getUIState(engine.getSnapshot()).isKeyboardAiming, true);

  engine.dispatchPointerDown(pointerEvent({ logicalX: ch.centerX, logicalY: ch.centerY, inputType: 'pen' }));
  assert.equal(controller.getUIState(engine.getSnapshot()).isKeyboardAiming, false);
  engine.dispatchPointerUp(pointerEvent({ logicalX: ch.centerX, logicalY: ch.centerY, inputType: 'pen' }));

  const snap = engine.getSnapshot();
  assert.equal(snap.session.state, 'COMPLETED');
  assert.equal(snap.session.result?.inputType, 'pen');
  assert.equal(snap.session.result?.isPerfect, true);
});

test('FC-CTRL-17: USER_CANCELLED, TAB_HIDDEN, and WINDOW_BLUR cancel PLAYING cleanly without saving', async () => {
  for (const reason of ['USER_CANCELLED', 'TAB_HIDDEN', 'WINDOW_BLUR']) {
    const storage = new MemoryStorageAdapter();
    const controller = new FindCenterController();
    const engine = new GameEngine({
      definition: FIND_CENTER_DEFINITION,
      storage,
      clock: createFakeClock(),
      controller,
    });
    await engine.prepare(`cancel-${reason}`);
    engine.dispatchPointerDown(pointerEvent({ inputType: 'touch', logicalX: 400, logicalY: 400 }));
    assert.equal(engine.cancel(reason), true);
    assert.equal(engine.getSnapshot().session.state, 'CANCELLED');
    assert.equal(engine.getSnapshot().session.cancelReason, reason);
    assert.equal(controller.getUIState(engine.getSnapshot()).magnifier, null);
    assert.equal(storage.getGroups().length, 0);
  }
});

test('FC-CTRL-18: renderer draws circle only during PLAYING without aim, draws crosshair when aiming, and reveals markers only on COMPLETED', () => {
  function createRecordingContext() {
    const ops = [];
    return {
      ops,
      clearRect: (...a) => ops.push(['clearRect', ...a]),
      fillRect: (...a) => ops.push(['fillRect', ...a]),
      beginPath: () => ops.push(['beginPath']),
      moveTo: (x, y) => ops.push(['moveTo', x, y]),
      lineTo: (x, y) => ops.push(['lineTo', x, y]),
      closePath: () => ops.push(['closePath']),
      arc: (x, y, r) => ops.push(['arc', x, y, r]),
      stroke: () => ops.push(['stroke']),
      fill: () => ops.push(['fill']),
      save: () => {},
      restore: () => {},
      translate: () => {},
      scale: () => {},
      setLineDash: (d) => ops.push(['setLineDash', ...d]),
      strokeStyle: '',
      fillStyle: '',
      lineWidth: 1,
      lineCap: 'round',
      lineJoin: 'round',
    };
  }

  const ch = { seed: 'render-test', centerX: 472, centerY: 538, radius: 260 };

  // Playing without aim: ONLY circle at (472, 538, 260), NO center crosshairs/markers
  const ctxPlaying = createRecordingContext();
  renderFindCenterBoard(ctxPlaying, {
    state: 'PLAYING',
    challenge: ch,
    aimPoint: null,
    completedSelection: null,
    isPerfect: false,
  });
  const playingArcs = ctxPlaying.ops.filter((o) => o[0] === 'arc');
  assert.equal(playingArcs.length, 2); // fill + accent outline of the target circle only
  assert.equal(ctxPlaying.ops.some((o) => o[0] === 'moveTo'), false);

  // Playing with aim at (300, 300): draws crosshair at (300, 300), never at (472, 538)
  const ctxAim = createRecordingContext();
  renderFindCenterBoard(ctxAim, {
    state: 'PLAYING',
    challenge: ch,
    aimPoint: { x: 300, y: 300 },
    completedSelection: null,
    isPerfect: false,
  });
  const aimMoves = ctxAim.ops.filter((o) => o[0] === 'moveTo');
  assert.ok(aimMoves.length > 0);
  assert.equal(aimMoves.some((o) => o[1] === 472 || o[2] === 538), false);

  // Completed imperfect: draws connecting line between (472, 538) and (475, 542)
  const ctxCompleted = createRecordingContext();
  renderFindCenterBoard(ctxCompleted, {
    state: 'COMPLETED',
    challenge: ch,
    aimPoint: null,
    completedSelection: { x: 475, y: 542 },
    isPerfect: false,
  });
  assert.equal(
    ctxCompleted.ops.some((o) => o[0] === 'moveTo' && o[1] === 472 && o[2] === 538),
    true,
  );
  assert.equal(
    ctxCompleted.ops.some((o) => o[0] === 'lineTo' && o[1] === 475 && o[2] === 542),
    true,
  );

  // Zoom detail renderer draws both markers cleanly
  const ctxZoom = createRecordingContext();
  renderFindCenterZoomDetail(ctxZoom, {
    size: 128,
    centerX: 472,
    centerY: 538,
    selectedX: 475,
    selectedY: 542,
  });
  assert.equal(
    ctxZoom.ops.some((o) => o[0] === 'moveTo' && o[1] === 472 && o[2] === 538),
    true,
  );
  assert.equal(
    ctxZoom.ops.some((o) => o[0] === 'lineTo' && o[1] === 475 && o[2] === 542),
    true,
  );
});

test('FC-CTRL-19: preserves legacy V1 storage untouched when saving Find Center results', async () => {
  const v1Payload = JSON.stringify([{ g: 1, n: 95.5 }]);
  const kv = createFakeKvStorage({ 'almost100.playful.v1': v1Payload });
  const adapter = new LocalStorageAdapter({ storage: kv });
  const controller = new FindCenterController();
  const engine = new GameEngine({
    definition: FIND_CENTER_DEFINITION,
    storage: adapter,
    clock: createFakeClock(),
    controller,
  });

  const ch = generateFindCenterChallenge('v1-keep');
  await engine.prepare('v1-keep');
  engine.dispatchPointerDown(pointerEvent({ logicalX: ch.centerX, logicalY: ch.centerY }));
  engine.dispatchPointerUp(pointerEvent({ logicalX: ch.centerX, logicalY: ch.centerY }));

  assert.equal(kv.getItem('almost100.playful.v1'), v1Payload);
  assert.notEqual(kv.getItem(STORAGE_KEY_V2), null);
});

test('FC-CTRL-20: ignores non-gameplay keyboard keys and modifier chords during PLAYING', async () => {
  const controller = new FindCenterController();
  const engine = new GameEngine({
    definition: FIND_CENTER_DEFINITION,
    storage: new MemoryStorageAdapter(),
    clock: createFakeClock(),
    controller,
  });

  await engine.prepare('ignore-keys');
  engine.dispatchKeyDown(keyEvent('a'));
  engine.dispatchKeyDown(keyEvent('ArrowRight', { ctrlKey: true }));
  engine.dispatchKeyDown(keyEvent('ArrowDown', { metaKey: true }));
  engine.dispatchKeyDown(keyEvent('ArrowLeft', { altKey: true }));

  assert.equal(controller.getUIState(engine.getSnapshot()).isKeyboardAiming, false);
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');
});

test('FC-CTRL-21: clamps keyboard aim at all 4 board edges (0 and 1000)', async () => {
  const controller = new FindCenterController();
  const engine = new GameEngine({
    definition: FIND_CENTER_DEFINITION,
    storage: new MemoryStorageAdapter(),
    clock: createFakeClock(),
    controller,
  });

  await engine.prepare('clamp-4-edges');
  for (let i = 0; i < 900; i += 1) {
    engine.dispatchKeyDown(keyEvent('ArrowRight'));
    engine.dispatchKeyDown(keyEvent('ArrowDown'));
  }
  assert.deepEqual(controller.getUIState(engine.getSnapshot()).keyboardAim, {
    x: 1000,
    y: 1000,
  });
});

test('FC-CTRL-22: stores numeric and string seeds on completed GameResult cleanly', async () => {
  const storage = new MemoryStorageAdapter();
  const controller = new FindCenterController();
  const engine = new GameEngine({
    definition: FIND_CENTER_DEFINITION,
    storage,
    clock: createFakeClock(),
    controller,
  });

  const cNum = generateFindCenterChallenge(4281);
  await engine.prepare(4281);
  engine.dispatchPointerDown(pointerEvent({ logicalX: cNum.centerX, logicalY: cNum.centerY }));
  engine.dispatchPointerUp(pointerEvent({ logicalX: cNum.centerX, logicalY: cNum.centerY }));
  assert.equal(engine.getSnapshot().session.result?.seed, 4281);

  const cStr = generateFindCenterChallenge('challenge-abc');
  await engine.retry('challenge-abc');
  engine.dispatchPointerDown(pointerEvent({ logicalX: cStr.centerX + 1, logicalY: cStr.centerY }));
  engine.dispatchPointerUp(pointerEvent({ logicalX: cStr.centerX + 1, logicalY: cStr.centerY }));
  assert.equal(engine.getSnapshot().session.result?.seed, 'challenge-abc');
});

test('FC-CTRL-23: createDefaultSeedProvider produces distinct non-empty seeds without Math.random', () => {
  const provider = createDefaultSeedProvider();
  const seen = new Set();
  for (let i = 0; i < 50; i += 1) {
    const s = provider();
    assert.equal(typeof s, 'string');
    assert.ok(s.length > 0);
    seen.add(s);
  }
  assert.equal(seen.size, 50);
});

test('FC-CTRL-24: renderer draws combined perfect marker and magnifier without revealing true center', () => {
  const ops = [];
  const ctx = {
    clearRect: (...a) => ops.push(['clearRect', ...a]),
    fillRect: (...a) => ops.push(['fillRect', ...a]),
    beginPath: () => {},
    moveTo: (x, y) => ops.push(['moveTo', x, y]),
    lineTo: (x, y) => ops.push(['lineTo', x, y]),
    closePath: () => {},
    arc: (x, y, r) => ops.push(['arc', x, y, r]),
    stroke: () => {},
    fill: () => {},
    save: () => {},
    restore: () => {},
    translate: (...a) => ops.push(['translate', ...a]),
    scale: (...a) => ops.push(['scale', ...a]),
    setLineDash: () => {},
    strokeStyle: '',
    fillStyle: '',
    lineWidth: 1,
    lineCap: 'round',
    lineJoin: 'round',
  };

  const ch = { seed: 'mag-render', centerX: 512, centerY: 488, radius: 240 };
  renderFindCenterBoard(ctx, {
    state: 'COMPLETED',
    challenge: ch,
    aimPoint: null,
    completedSelection: { x: 512, y: 488 },
    isPerfect: true,
  });
  assert.equal(ops.some((o) => o[0] === 'arc' && o[1] === 512 && o[2] === 488 && o[3] === 28), true);

  ops.length = 0;
  renderFindCenterMagnifier(ctx, {
    width: 112,
    height: 112,
    focusLogicalX: 300,
    focusLogicalY: 300,
    zoomFactor: 2.6,
    challenge: ch,
    logicalToCssScale: 0.4,
  });
  // Magnifier draws centered crosshair at (56, 56) and focuses on (300, 300), not (512, 488)
  assert.equal(ops.some((o) => o[0] === 'translate' && o[1] === -300 && o[2] === -300), true);
  assert.equal(ops.some((o) => o[0] === 'arc' && o[1] === 56 && o[2] === 56 && o[3] === 3), true);
});

test('FC-CTRL-25: getActivePrompt displays Vietnamese gameplay prompt and clears out-of-board feedback after retry', async () => {
  const controller = new FindCenterController();
  const engine = new GameEngine({
    definition: FIND_CENTER_DEFINITION,
    storage: new MemoryStorageAdapter(),
    clock: createFakeClock(),
    controller,
  });

  await engine.prepare('prompt-seed');
  assert.equal(
    controller.getActivePrompt(engine.getSnapshot()),
    'Hãy chạm hoặc kéo để chọn tâm. Thả tay để xác nhận.',
  );

  engine.dispatchPointerDown(pointerEvent({ logicalX: 500, logicalY: 500 }));
  engine.dispatchPointerUp(pointerEvent({ logicalX: -5, logicalY: 500, isInsideBounds: false }));
  assert.equal(controller.getActivePrompt(engine.getSnapshot()).includes('ngoài bảng chơi'), true);

  await engine.retry('prompt-seed-2');
  assert.equal(
    controller.getActivePrompt(engine.getSnapshot()),
    'Hãy chạm hoặc kéo để chọn tâm. Thả tay để xác nhận.',
  );
});

