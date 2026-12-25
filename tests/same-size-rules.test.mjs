import assert from 'node:assert/strict';
import test from 'node:test';
import { GameEngine } from '../src/core/engine/index.ts';
import { comparePreviousAttempt, createGameResult } from '../src/core/results/index.ts';
import { formatScore } from '../src/core/scoring/index.ts';
import { MemoryStorageAdapter } from '../src/core/storage/index.ts';
import {
  SAME_SIZE_DEFINITION,
  SAME_SIZE_MAX_RADIUS,
  SAME_SIZE_MEMORIZE_DURATION_MS,
  SAME_SIZE_MIN_RADIUS,
  createSameSizeController,
  evaluateSameSize,
  generateSameSizeChallenge,
  isMemorizePhaseElapsed,
} from '../src/games/same-size/index.ts';

function createFakeClock(initialNow = 1000) {
  let nowMs = initialNow;
  let seq = 0;
  return {
    now: () => nowMs,
    isoNow: () => new Date(1_700_000_000_000 + Math.round(nowMs) + seq++).toISOString(),
    set(v) { nowMs = v; },
    advance(d) { nowMs += d; },
  };
}

test('G10: PRD reference scoring examples and safe clamping', () => {
  const exact = evaluateSameSize(200, 200);
  assert.equal(exact.rawError, 0);
  assert.equal(exact.score, 100);
  assert.equal(exact.isPerfect, true);
  assert.equal(formatScore(exact.score), '100,00%');

  const diff10 = evaluateSameSize(200, 210);
  assert.equal(diff10.rawError, 10);
  assert.equal(diff10.score, 95);
  assert.equal(formatScore(diff10.score), '95,00%');

  const diff1 = evaluateSameSize(200, 201);
  assert.equal(diff1.rawError, 1);
  assert.equal(diff1.score, 99.5);
  assert.equal(formatScore(diff1.score), '99,50%');
  assert.equal(diff1.isPerfect, false);

  const clamped = evaluateSameSize(80, 400);
  assert.equal(clamped.rawError, 320);
  assert.equal(clamped.score, 0);
  assert.equal(formatScore(clamped.score), '0,00%');

  assert.throws(() => evaluateSameSize(79, 200));
  assert.throws(() => evaluateSameSize(200, 401));
  assert.throws(() => evaluateSameSize(200.5, 200));
});

test('G10: deterministic seeded generation guarantees bounds and initial !== target', () => {
  const a = generateSameSizeChallenge('same-size-42');
  const b = generateSameSizeChallenge('same-size-42');
  assert.deepEqual(a, b);
  for (let i = 0; i < 60; i += 1) {
    const ch = generateSameSizeChallenge(`s-${i}`);
    assert.ok(ch.targetRadius >= SAME_SIZE_MIN_RADIUS && ch.targetRadius <= SAME_SIZE_MAX_RADIUS);
    assert.ok(ch.initialRadius >= SAME_SIZE_MIN_RADIUS && ch.initialRadius <= SAME_SIZE_MAX_RADIUS);
    assert.notEqual(ch.targetRadius, ch.initialRadius);
  }
});

test('G10: memorize phase boundary is strictly 2000ms monotonic (1999ms vs 2000ms) and blocks early edits', () => {
  assert.equal(SAME_SIZE_MEMORIZE_DURATION_MS, 2000);
  assert.equal(isMemorizePhaseElapsed(1999), false);
  assert.equal(isMemorizePhaseElapsed(2000), true);

  const clock = createFakeClock(5000);
  const storage = new MemoryStorageAdapter();
  const ctrl = createSameSizeController({ clock });
  const engine = new GameEngine({
    definition: SAME_SIZE_DEFINITION,
    storage,
    clock,
    controller: ctrl,
  });

  ctrl.prepare(engine.getRoundContext(), 'seed-mem-test');
  const challenge = generateSameSizeChallenge('seed-mem-test');
  ctrl.startRound(engine.getRoundContext(), 'mouse');
  assert.equal(ctrl.getUIState(engine.getSnapshot()).phase, 'MEMORIZING');

  // At 1999ms: still MEMORIZING; edits and confirm ignored
  clock.set(6999);
  ctrl.setSelectedRadius(engine.getRoundContext(), 250);
  ctrl.confirm(engine.getRoundContext());
  assert.equal(ctrl.getUIState(engine.getSnapshot()).phase, 'MEMORIZING');
  assert.equal(ctrl.getUIState(engine.getSnapshot()).selectedRadius, challenge.initialRadius);
  assert.equal(engine.getSnapshot().session.state, 'PLAYING');

  // At 2000ms (even with delayed rAF): transitions directly to ADJUSTING
  clock.set(7000);
  ctrl.setSelectedRadius(engine.getRoundContext(), challenge.targetRadius, 'keyboard');
  assert.equal(ctrl.getUIState(engine.getSnapshot()).phase, 'ADJUSTING');
  assert.equal(ctrl.getUIState(engine.getSnapshot()).selectedRadius, challenge.targetRadius);

  ctrl.confirm(engine.getRoundContext(), 'keyboard');
  assert.equal(engine.getSnapshot().session.state, 'COMPLETED');
  assert.equal(engine.getSnapshot().session.result?.score, 100);
  assert.equal(engine.getHistory().length, 1);

  // Retry resets cleanly
  engine.retry('seed-mem-test-2');
  ctrl.prepare(engine.getRoundContext(), 'seed-mem-test-2');
  assert.equal(ctrl.getUIState(engine.getSnapshot()).phase, 'READY');
  ctrl.dispose();
  engine.dispose();
});

test('G10: resize cancellation and hidden tab cancellation do not persist history', () => {
  const clock = createFakeClock(1000);
  const storage = new MemoryStorageAdapter();
  const ctrl = createSameSizeController({ clock });
  const engine = new GameEngine({
    definition: SAME_SIZE_DEFINITION,
    storage,
    clock,
    controller: ctrl,
  });

  // Resize cancellation during MEMORIZING
  ctrl.prepare(engine.getRoundContext(), 'seed-resize');
  ctrl.startRound(engine.getRoundContext(), 'mouse');
  ctrl.cancelForResize(engine.getRoundContext());
  assert.equal(engine.getSnapshot().session.state, 'CANCELLED');
  assert.equal(ctrl.getUIState(engine.getSnapshot()).phase, 'CANCELLED');
  assert.equal(engine.getHistory().length, 0);

  // Duplicate resize cancel is a no-op
  ctrl.cancelForResize(engine.getRoundContext());
  assert.equal(engine.getHistory().length, 0);

  // Hidden tab cancellation during ADJUSTING
  engine.retry('seed-hidden');
  ctrl.prepare(engine.getRoundContext(), 'seed-hidden');
  ctrl.startRound(engine.getRoundContext(), 'mouse');
  clock.advance(2500);
  engine.cancel('TAB_HIDDEN');
  assert.equal(engine.getSnapshot().session.state, 'CANCELLED');
  assert.equal(ctrl.getUIState(engine.getSnapshot()).phase, 'CANCELLED');
  assert.equal(engine.getHistory().length, 0);

  ctrl.dispose();
  engine.dispose();
});

test('G10: record comparison across attempts works cleanly', () => {
  const prev = createGameResult({
    gameId: SAME_SIZE_DEFINITION.id,
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: SAME_SIZE_DEFINITION.difficulty,
    inputType: 'mouse',
    rawError: 20,
    scale: 200,
    unit: SAME_SIZE_DEFINITION.unit,
    playedAt: '2026-12-25T00:00:00.000Z',
    summaryText: 'Test 1',
  });
  const curr = createGameResult({
    gameId: SAME_SIZE_DEFINITION.id,
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: SAME_SIZE_DEFINITION.difficulty,
    inputType: 'mouse',
    rawError: 5,
    scale: 200,
    unit: SAME_SIZE_DEFINITION.unit,
    playedAt: '2026-12-25T00:01:00.000Z',
    summaryText: 'Test 2',
  });
  const cmp = comparePreviousAttempt(curr, prev);
  assert.equal(cmp.state, 'IMPROVED');
  assert.equal(cmp.rawErrorDelta, 15);
});
