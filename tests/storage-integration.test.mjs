import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateScore,
  formatPercentError,
  formatScore,
  formatScoreResult,
  formatTimeDeviation,
} from '../src/core/scoring/index.ts';
import {
  compareGameResults,
  createGameResult,
  getRecordGroup,
} from '../src/core/results/index.ts';
import {
  LocalStorageAdapter,
  STORAGE_KEY_V2,
} from '../src/core/storage/index.ts';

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

test('INT-01: full pipeline ScoreCalculator -> createGameResult -> LocalStorageAdapter -> reload', () => {
  const fake = createFakeStorage();
  const adapter = new LocalStorageAdapter({ storage: fake });

  const score = calculateScore({ rawError: 37, scale: 10000 });
  const result = createGameResult({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'keyboard',
    rawError: score.rawError,
    scale: score.scale,
    unit: 'ms',
    playedAt: '2026-12-20T10:00:00.000Z',
    seed: 'round-1',
    summaryText: formatTimeDeviation(37),
  });

  const saved = adapter.saveResult(result);
  assert.equal(saved.persisted, true);
  assert.equal(saved.decision.isNewRecord, true);

  const reloaded = new LocalStorageAdapter({ storage: fake });
  const best = reloaded.getBest(getRecordGroup(result));
  assert.deepEqual(best, result);
  assert.equal(best?.score, 99.63);
  assert.equal(best?.summaryText, 'Muộn 37 ms');
});

test('INT-02: ScoreFormatter formats persisted GameResult records accurately after reload', () => {
  const fake = createFakeStorage();
  const adapter = new LocalStorageAdapter({ storage: fake });

  const result = createGameResult({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 0.05,
    scale: 10000,
    unit: 'ms',
    playedAt: '2026-12-20T10:00:00.000Z',
    summaryText: formatTimeDeviation(-0.05),
  });

  adapter.saveResult(result);

  const reloaded = new LocalStorageAdapter({ storage: fake });
  const loaded = reloaded.getBest(getRecordGroup(result));
  assert.ok(loaded !== null);
  assert.equal(formatScoreResult(loaded), '99,99%');
  assert.equal(formatScore(loaded.score, loaded.rawError), '99,99%');
  assert.equal(formatPercentError(loaded.normalizedError * 100), '< 0,01%');
  assert.equal(loaded.summaryText, 'Sớm 0,05 ms');
});

test('INT-03: resolves two 99.99% scores by exact rawError across storage and reload', () => {
  const fake = createFakeStorage();
  const adapter1 = new LocalStorageAdapter({ storage: fake });

  const looser = createGameResult({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 0.8,
    scale: 10000,
    unit: 'ms',
    playedAt: '2026-12-20T10:00:00.000Z',
    summaryText: 'Muộn 0,8 ms',
  });
  const tighter = createGameResult({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 0.2,
    scale: 10000,
    unit: 'ms',
    playedAt: '2026-12-20T10:01:00.000Z',
    summaryText: 'Muộn 0,2 ms',
  });

  assert.equal(formatScoreResult(looser), '99,99%');
  assert.equal(formatScoreResult(tighter), '99,99%');
  assert.equal(compareGameResults(tighter, looser), 'better');

  adapter1.saveResult(looser);
  const secondOutcome = adapter1.saveResult(tighter);
  assert.equal(secondOutcome.decision.isNewRecord, true);
  assert.equal(secondOutcome.decision.reason, 'improved');

  const adapter2 = new LocalStorageAdapter({ storage: fake });
  const reloadedBest = adapter2.getBest(getRecordGroup(tighter));
  assert.equal(reloadedBest?.rawError, 0.2);
  assert.equal(formatScoreResult(reloadedBest), '99,99%');
});

test('INT-04: perfect score beats imperfect scores and persists protection across reload', () => {
  const fake = createFakeStorage();
  const adapter1 = new LocalStorageAdapter({ storage: fake });

  const imperfect = createGameResult({
    gameId: 'find-center',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 0.01,
    scale: 10000,
    unit: 'px',
    playedAt: '2026-12-20T10:00:00.000Z',
    summaryText: '0,01 px',
  });
  const perfect = createGameResult({
    gameId: 'find-center',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 0,
    scale: 250,
    unit: 'px',
    playedAt: '2026-12-20T10:01:00.000Z',
    summaryText: '0 px',
  });

  adapter1.saveResult(imperfect);
  const dPerfect = adapter1.saveResult(perfect);
  assert.equal(dPerfect.decision.isNewRecord, true);

  const adapter2 = new LocalStorageAdapter({ storage: fake });
  const dWorse = adapter2.saveResult(imperfect);
  assert.equal(dWorse.decision.isNewRecord, false);
  assert.equal(dWorse.decision.reason, 'worse');
  const best = adapter2.getBest(getRecordGroup(perfect));
  assert.equal(best?.isPerfect, true);
  assert.equal(formatScoreResult(best), '100,00%');
});

test('INT-05: numeric underflow survives JSON persistence and still loses to exact perfect score', () => {
  const fake = createFakeStorage();
  const adapter1 = new LocalStorageAdapter({ storage: fake });

  const underflow = createGameResult({
    gameId: 'perfect-circle',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'pen',
    rawError: Number.MIN_VALUE,
    scale: Number.MAX_VALUE,
    unit: 'px',
    playedAt: '2026-12-20T10:00:00.000Z',
    summaryText: 'Tiny deviation',
  });
  adapter1.saveResult(underflow);

  const adapter2 = new LocalStorageAdapter({ storage: fake });
  const reloadedUnderflow = adapter2.getBest(getRecordGroup(underflow));
  assert.ok(reloadedUnderflow !== null);
  assert.equal(reloadedUnderflow.normalizedError, 0);
  assert.equal(reloadedUnderflow.isPerfect, false);
  assert.equal(formatScoreResult(reloadedUnderflow), '99,99%');

  const perfect = createGameResult({
    gameId: 'perfect-circle',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'pen',
    rawError: 0,
    scale: 250,
    unit: 'px',
    playedAt: '2026-12-20T10:05:00.000Z',
    summaryText: 'Exact circle',
  });
  const decision = adapter2.saveResult(perfect);
  assert.equal(decision.decision.isNewRecord, true);
  assert.equal(decision.decision.reason, 'improved');
});

test('INT-06: reload after history truncation retains newest 20 and preserves earlier personal best', () => {
  const fake = createFakeStorage();
  const adapter1 = new LocalStorageAdapter({ storage: fake });

  const best = createGameResult({
    gameId: 'perfect-circle',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'touch',
    rawError: 2,
    scale: 250,
    unit: 'px',
    playedAt: '2026-12-20T09:00:00.000Z',
    summaryText: '2 px',
  });
  adapter1.saveResult(best);

  for (let i = 1; i <= 24; i += 1) {
    const sec = String(i).padStart(2, '0');
    adapter1.saveResult(
      createGameResult({
        gameId: 'perfect-circle',
        rulesVersion: 1,
        scoringVersion: 1,
        difficulty: 'standard',
        inputType: 'touch',
        rawError: 10 + i,
        scale: 250,
        unit: 'px',
        playedAt: `2026-12-20T10:00:${sec}.000Z`,
        summaryText: `${10 + i} px`,
      }),
    );
  }

  const adapter2 = new LocalStorageAdapter({ storage: fake });
  const group = getRecordGroup(best);
  const history = adapter2.getHistory(group);
  assert.equal(history.length, 20);
  assert.equal(history[0].rawError, 34);
  assert.equal(history[19].rawError, 15);
  assert.deepEqual(adapter2.getBest(group), best);
});

test('INT-07: maintains separate personal records per inputType while ignoring seed differences', () => {
  const fake = createFakeStorage();
  const adapter1 = new LocalStorageAdapter({ storage: fake });

  const mouseSeed1 = createGameResult({
    gameId: 'find-center',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 8,
    scale: 250,
    unit: 'px',
    playedAt: '2026-12-20T10:00:00.000Z',
    seed: '4281',
    summaryText: '8 px',
  });
  const mouseSeed2 = createGameResult({
    gameId: 'find-center',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 3,
    scale: 250,
    unit: 'px',
    playedAt: '2026-12-20T10:01:00.000Z',
    seed: '9912',
    summaryText: '3 px',
  });
  const keyboardBest = createGameResult({
    gameId: 'find-center',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'keyboard',
    rawError: 1,
    scale: 250,
    unit: 'px',
    playedAt: '2026-12-20T10:02:00.000Z',
    seed: '4281',
    summaryText: '1 px',
  });

  adapter1.saveResult(mouseSeed1);
  adapter1.saveResult(mouseSeed2);
  adapter1.saveResult(keyboardBest);

  const adapter2 = new LocalStorageAdapter({ storage: fake });
  assert.equal(adapter2.getGroups().length, 2);
  assert.equal(adapter2.getHistory(getRecordGroup(mouseSeed1)).length, 2);
  assert.deepEqual(adapter2.getBest(getRecordGroup(mouseSeed1)), mouseSeed2);
  assert.deepEqual(adapter2.getBest(getRecordGroup(keyboardBest)), keyboardBest);
});

test('INT-08: clearing one group or all data preserves legacy V1 and unrelated keys across reload', () => {
  const fake = createFakeStorage({
    'almost100.playful.v1': '[{"g":2,"n":99.63}]',
    'other.key': 'keep-me',
  });
  const adapter1 = new LocalStorageAdapter({ storage: fake });

  const mouse = createGameResult({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 37,
    scale: 10000,
    unit: 'ms',
    playedAt: '2026-12-20T10:00:00.000Z',
    summaryText: 'Muộn 37 ms',
  });
  const touch = createGameResult({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'touch',
    rawError: 50,
    scale: 10000,
    unit: 'ms',
    playedAt: '2026-12-20T10:01:00.000Z',
    summaryText: 'Muộn 50 ms',
  });

  adapter1.saveResult(mouse);
  adapter1.saveResult(touch);
  adapter1.clearGroup(getRecordGroup(mouse));

  const adapter2 = new LocalStorageAdapter({ storage: fake });
  assert.deepEqual(adapter2.getHistory(getRecordGroup(mouse)), []);
  assert.deepEqual(adapter2.getBest(getRecordGroup(touch)), touch);

  adapter2.clearAll();
  assert.equal(fake.getItem(STORAGE_KEY_V2), null);
  assert.equal(fake.getItem('almost100.playful.v1'), '[{"g":2,"n":99.63}]');
  assert.equal(fake.getItem('other.key'), 'keep-me');
});

test('INT-09: complete persistent-to-memory fallback preserves prior and new results without crashing', () => {
  let quotaHit = false;
  const fake = createFakeStorage({}, {
    onSetItem() {
      if (quotaHit) {
        const err = new Error('Storage full');
        err.name = 'QuotaExceededError';
        throw err;
      }
    },
  });

  const adapter = new LocalStorageAdapter({ storage: fake });
  const r1 = createGameResult({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 40,
    scale: 10000,
    unit: 'ms',
    playedAt: '2026-12-20T10:00:00.000Z',
    summaryText: 'Muộn 40 ms',
  });
  assert.equal(adapter.saveResult(r1).persisted, true);

  quotaHit = true;
  const r2 = createGameResult({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 10,
    scale: 10000,
    unit: 'ms',
    playedAt: '2026-12-20T10:01:00.000Z',
    summaryText: 'Muộn 10 ms',
  });
  const outcome2 = adapter.saveResult(r2);
  assert.equal(outcome2.persisted, false);
  assert.equal(outcome2.status.mode, 'memory');
  assert.equal(outcome2.status.reason, 'quota');

  const r3 = createGameResult({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 25,
    scale: 10000,
    unit: 'ms',
    playedAt: '2026-12-20T10:02:00.000Z',
    summaryText: 'Muộn 25 ms',
  });
  const outcome3 = adapter.saveResult(r3);
  assert.equal(outcome3.persisted, false);
  assert.equal(outcome3.status.mode, 'memory');

  const group = getRecordGroup(r1);
  assert.deepEqual(adapter.getHistory(group), [r3, r2, r1]);
  assert.deepEqual(adapter.getBest(group), r2);
  assert.equal(formatScoreResult(adapter.getBest(group)), '99,90%');
});

test('INT-10: differing scales compare via normalizedError/exact ratio and persist winner across reload', () => {
  const fake = createFakeStorage();
  const adapter1 = new LocalStorageAdapter({ storage: fake });

  const fiveOf250 = createGameResult({
    gameId: 'find-center',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 5,
    scale: 250,
    unit: 'px',
    playedAt: '2026-12-20T10:00:00.000Z',
    summaryText: '5 px on R=250',
  });
  const sixOf400 = createGameResult({
    gameId: 'find-center',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 6,
    scale: 400,
    unit: 'px',
    playedAt: '2026-12-20T10:01:00.000Z',
    summaryText: '6 px on R=400',
  });

  adapter1.saveResult(fiveOf250);
  const d2 = adapter1.saveResult(sixOf400);
  assert.equal(d2.decision.isNewRecord, true);
  assert.equal(d2.decision.reason, 'improved');

  const adapter2 = new LocalStorageAdapter({ storage: fake });
  assert.deepEqual(adapter2.getBest(getRecordGroup(sixOf400)), sixOf400);
});
