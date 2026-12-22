import test from 'node:test';
import assert from 'node:assert/strict';
import { createGameResult, INPUT_TYPES } from '../src/core/results/index.ts';
import {
  MAX_HISTORY_PER_GROUP,
  MemoryStorageAdapter,
} from '../src/core/storage/index.ts';

function makeResult(overrides = {}) {
  return createGameResult({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 37,
    scale: 10000,
    unit: 'ms',
    playedAt: '2026-12-20T10:00:00.000Z',
    seed: 'seed-1',
    summaryText: 'Muộn 37 ms',
    meta: { attempt: 1, tags: ['timing'] },
    ...overrides,
  });
}

function makeGroup(overrides = {}) {
  return {
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    unit: 'ms',
    ...overrides,
  };
}

test('MEM-01: empty storage returns empty groups, empty history, null best, and memory status', () => {
  const adapter = new MemoryStorageAdapter();
  const group = makeGroup();

  assert.deepEqual(adapter.getGroups(), []);
  assert.deepEqual(adapter.getHistory(group), []);
  assert.equal(adapter.getBest(group), null);
  assert.deepEqual(adapter.getStorageStatus(), {
    mode: 'memory',
    isPersistent: false,
    reason: 'unavailable',
  });
});

test('MEM-02: first completed result becomes personal best and first history entry', () => {
  const adapter = new MemoryStorageAdapter();
  const r1 = makeResult({ rawError: 40 });
  const outcome = adapter.saveResult(r1);

  assert.equal(outcome.persisted, false);
  assert.equal(outcome.decision.isNewRecord, true);
  assert.equal(outcome.decision.reason, 'first-record');
  assert.deepEqual(outcome.decision.best, r1);
  assert.deepEqual(adapter.getBest(outcome.group), r1);
  assert.deepEqual(adapter.getHistory(outcome.group), [r1]);
  assert.deepEqual(adapter.getGroups(), [makeGroup()]);
});

test('MEM-03: better result updates personal best and prepends history', () => {
  const adapter = new MemoryStorageAdapter();
  const r1 = makeResult({ rawError: 40, playedAt: '2026-12-20T10:00:00.000Z' });
  const r2 = makeResult({ rawError: 15, playedAt: '2026-12-20T10:01:00.000Z' });

  adapter.saveResult(r1);
  const outcome = adapter.saveResult(r2);

  assert.equal(outcome.decision.isNewRecord, true);
  assert.equal(outcome.decision.reason, 'improved');
  assert.deepEqual(outcome.decision.best, r2);
  assert.deepEqual(adapter.getBest(makeGroup()), r2);
  assert.deepEqual(adapter.getHistory(makeGroup()), [r2, r1]);
});

test('MEM-04: equal performance retains existing personal best and keeps both attempts in history', () => {
  const adapter = new MemoryStorageAdapter();
  const r1 = makeResult({ rawError: 25, scale: 10000, playedAt: '2026-12-20T10:00:00.000Z' });
  const r2 = makeResult({ rawError: 25, scale: 10000, playedAt: '2026-12-20T10:05:00.000Z' });

  adapter.saveResult(r1);
  const outcome = adapter.saveResult(r2);

  assert.equal(outcome.decision.isNewRecord, false);
  assert.equal(outcome.decision.reason, 'equal');
  assert.deepEqual(outcome.decision.best, r1);
  assert.deepEqual(adapter.getBest(makeGroup()), r1);
  assert.equal(adapter.getHistory(makeGroup()).length, 2);
});

test('MEM-05: worse result retains existing personal best and records attempt in history', () => {
  const adapter = new MemoryStorageAdapter();
  const r1 = makeResult({ rawError: 10, playedAt: '2026-12-20T10:00:00.000Z' });
  const r2 = makeResult({ rawError: 80, playedAt: '2026-12-20T10:01:00.000Z' });

  adapter.saveResult(r1);
  const outcome = adapter.saveResult(r2);

  assert.equal(outcome.decision.isNewRecord, false);
  assert.equal(outcome.decision.reason, 'worse');
  assert.deepEqual(outcome.decision.best, r1);
  assert.deepEqual(adapter.getBest(makeGroup()), r1);
  assert.deepEqual(adapter.getHistory(makeGroup()), [r2, r1]);
});

test('MEM-06: perfect result beats near-perfect result and remains protected from non-perfect results', () => {
  const adapter = new MemoryStorageAdapter();
  const nearPerfect = makeResult({ rawError: 0.1, playedAt: '2026-12-20T10:00:00.000Z' });
  const perfect = makeResult({ rawError: 0, playedAt: '2026-12-20T10:01:00.000Z' });
  const underflow = makeResult({
    rawError: Number.MIN_VALUE,
    scale: Number.MAX_VALUE,
    playedAt: '2026-12-20T10:02:00.000Z',
  });

  adapter.saveResult(nearPerfect);
  const dPerfect = adapter.saveResult(perfect);
  assert.equal(dPerfect.decision.isNewRecord, true);
  assert.equal(dPerfect.decision.best.isPerfect, true);

  const dUnderflow = adapter.saveResult(underflow);
  assert.equal(dUnderflow.decision.isNewRecord, false);
  assert.equal(dUnderflow.decision.reason, 'worse');
  assert.deepEqual(adapter.getBest(makeGroup()), perfect);
});

test('MEM-07: retains exact capacity of 20 newest results per group', () => {
  const adapter = new MemoryStorageAdapter();
  for (let i = 0; i < MAX_HISTORY_PER_GROUP; i += 1) {
    const sec = String(i).padStart(2, '0');
    adapter.saveResult(
      makeResult({
        rawError: 100 + i,
        playedAt: `2026-12-20T10:00:${sec}.000Z`,
      }),
    );
  }

  const history = adapter.getHistory(makeGroup());
  assert.equal(history.length, 20);
  assert.equal(history[0].playedAt, '2026-12-20T10:00:19.000Z');
  assert.equal(history[19].playedAt, '2026-12-20T10:00:00.000Z');
});

test('MEM-08: 21st result evicts only the oldest result from history', () => {
  const adapter = new MemoryStorageAdapter();
  for (let i = 0; i < 21; i += 1) {
    const sec = String(i).padStart(2, '0');
    adapter.saveResult(
      makeResult({
        rawError: 50 + i,
        playedAt: `2026-12-20T10:00:${sec}.000Z`,
      }),
    );
  }

  const history = adapter.getHistory(makeGroup());
  assert.equal(history.length, 20);
  assert.equal(history[0].playedAt, '2026-12-20T10:00:20.000Z');
  assert.equal(history[19].playedAt, '2026-12-20T10:00:01.000Z');
  assert.equal(
    history.some((item) => item.playedAt === '2026-12-20T10:00:00.000Z'),
    false,
  );
});

test('MEM-09: personal best is preserved independently even after falling out of 20-item history', () => {
  const adapter = new MemoryStorageAdapter();
  const champion = makeResult({
    rawError: 1,
    playedAt: '2026-12-20T09:00:00.000Z',
  });
  adapter.saveResult(champion);

  for (let i = 1; i <= 25; i += 1) {
    const sec = String(i).padStart(2, '0');
    adapter.saveResult(
      makeResult({
        rawError: 100 + i,
        playedAt: `2026-12-20T10:00:${sec}.000Z`,
      }),
    );
  }

  const history = adapter.getHistory(makeGroup());
  assert.equal(history.length, 20);
  assert.equal(history.some((r) => r.rawError === 1), false);
  assert.deepEqual(adapter.getBest(makeGroup()), champion);
});

test('MEM-10: isolates records across multiple games', () => {
  const adapter = new MemoryStorageAdapter();
  const g1 = makeResult({ gameId: 'perfect-circle', unit: 'px', scale: 250, rawError: 10 });
  const g2 = makeResult({ gameId: 'find-center', unit: 'px', scale: 250, rawError: 5 });
  const g3 = makeResult({ gameId: 'perfect-second', unit: 'ms', scale: 10000, rawError: 20 });

  adapter.saveResult(g1);
  adapter.saveResult(g2);
  adapter.saveResult(g3);

  assert.equal(adapter.getGroups().length, 3);
  assert.deepEqual(adapter.getBest(makeGroup({ gameId: 'perfect-circle', unit: 'px' })), g1);
  assert.deepEqual(adapter.getBest(makeGroup({ gameId: 'find-center', unit: 'px' })), g2);
  assert.deepEqual(adapter.getBest(makeGroup({ gameId: 'perfect-second', unit: 'ms' })), g3);
});

test('MEM-11: maintains separate personal records for each inputType', () => {
  const adapter = new MemoryStorageAdapter();
  INPUT_TYPES.forEach((inputType, idx) => {
    adapter.saveResult(makeResult({ inputType, rawError: 10 + idx }));
  });

  assert.equal(adapter.getGroups().length, INPUT_TYPES.length);
  INPUT_TYPES.forEach((inputType, idx) => {
    const best = adapter.getBest(makeGroup({ inputType }));
    assert.equal(best?.inputType, inputType);
    assert.equal(best?.rawError, 10 + idx);
  });
});

test('MEM-12: maintains separate groups for different difficulties', () => {
  const adapter = new MemoryStorageAdapter();
  const std = makeResult({ difficulty: 'standard', rawError: 30 });
  const hard = makeResult({ difficulty: 'hard', rawError: 12 });

  adapter.saveResult(std);
  adapter.saveResult(hard);

  assert.deepEqual(adapter.getBest(makeGroup({ difficulty: 'standard' })), std);
  assert.deepEqual(adapter.getBest(makeGroup({ difficulty: 'hard' })), hard);
});

test('MEM-13: maintains separate groups for different rulesVersion values', () => {
  const adapter = new MemoryStorageAdapter();
  const v1 = makeResult({ rulesVersion: 1, rawError: 30 });
  const v2 = makeResult({ rulesVersion: 2, rawError: 5 });

  adapter.saveResult(v1);
  adapter.saveResult(v2);

  assert.deepEqual(adapter.getBest(makeGroup({ rulesVersion: 1 })), v1);
  assert.deepEqual(adapter.getBest(makeGroup({ rulesVersion: 2 })), v2);
});

test('MEM-14: maintains separate groups for different units without delimiter collision', () => {
  const adapter = new MemoryStorageAdapter();
  const ms = makeResult({ gameId: 'a:b', difficulty: 'c', unit: 'ms', rawError: 20 });
  const px = makeResult({ gameId: 'a', difficulty: 'b:c', unit: 'px', rawError: 4 });
  const deg = makeResult({ gameId: 'a:b', difficulty: 'c', unit: 'deg', rawError: 1 });

  adapter.saveResult(ms);
  adapter.saveResult(px);
  adapter.saveResult(deg);

  assert.equal(adapter.getGroups().length, 3);
  assert.deepEqual(adapter.getBest(makeGroup({ gameId: 'a:b', difficulty: 'c', unit: 'ms' })), ms);
  assert.deepEqual(adapter.getBest(makeGroup({ gameId: 'a', difficulty: 'b:c', unit: 'px' })), px);
  assert.deepEqual(adapter.getBest(makeGroup({ gameId: 'a:b', difficulty: 'c', unit: 'deg' })), deg);
});

test('MEM-15: out-of-order insertion orders history newest-first by canonical playedAt', () => {
  const adapter = new MemoryStorageAdapter();
  const oldest = makeResult({ rawError: 30, playedAt: '2026-12-20T08:00:00.000Z' });
  const newest = makeResult({ rawError: 10, playedAt: '2026-12-20T12:00:00.000Z' });
  const middle = makeResult({ rawError: 20, playedAt: '2026-12-20T10:00:00.000Z' });

  adapter.saveResult(middle);
  adapter.saveResult(oldest);
  adapter.saveResult(newest);

  const history = adapter.getHistory(makeGroup());
  assert.deepEqual(history, [newest, middle, oldest]);
});

test('MEM-16: identical timestamps preserve independent repeated attempts in deterministic newest-saved-first order', () => {
  const adapter = new MemoryStorageAdapter();
  const sameTime = '2026-12-20T10:00:00.000Z';
  const saved = [];

  for (let i = 1; i <= 21; i += 1) {
    const entry = makeResult({
      rawError: 25,
      playedAt: sameTime,
      meta: { seq: i },
    });
    saved.push(entry);
    adapter.saveResult(entry);
  }

  const history = adapter.getHistory(makeGroup());
  assert.equal(history.length, 20);
  assert.equal(history[0].meta.seq, 21);
  assert.equal(history[19].meta.seq, 2);
  assert.equal(history.some((r) => r.meta.seq === 1), false);
});

test('MEM-17: different seeds do not fragment a RecordGroup', () => {
  const adapter = new MemoryStorageAdapter();
  const r1 = makeResult({ seed: 'seed-A', rawError: 30, playedAt: '2026-12-20T10:00:00.000Z' });
  const r2 = makeResult({ seed: 9999, rawError: 10, playedAt: '2026-12-20T10:01:00.000Z' });

  adapter.saveResult(r1);
  adapter.saveResult(r2);

  assert.equal(adapter.getGroups().length, 1);
  assert.equal(adapter.getHistory(makeGroup()).length, 2);
  assert.deepEqual(adapter.getBest(makeGroup()), r2);
});

test('MEM-18: clearGroup removes only target group history and best while preserving others', () => {
  const adapter = new MemoryStorageAdapter();
  const mouse = makeResult({ inputType: 'mouse', rawError: 10 });
  const touch = makeResult({ inputType: 'touch', rawError: 20 });

  adapter.saveResult(mouse);
  adapter.saveResult(touch);

  const cleared = adapter.clearGroup(makeGroup({ inputType: 'mouse' }));
  assert.equal(cleared.cleared, true);
  assert.equal(cleared.persisted, false);

  assert.deepEqual(adapter.getHistory(makeGroup({ inputType: 'mouse' })), []);
  assert.equal(adapter.getBest(makeGroup({ inputType: 'mouse' })), null);
  assert.deepEqual(adapter.getHistory(makeGroup({ inputType: 'touch' })), [touch]);
  assert.deepEqual(adapter.getBest(makeGroup({ inputType: 'touch' })), touch);
  assert.deepEqual(adapter.getGroups(), [makeGroup({ inputType: 'touch' })]);
});

test('MEM-19: clearAll resets all groups, history, and bests', () => {
  const adapter = new MemoryStorageAdapter();
  adapter.saveResult(makeResult({ gameId: 'perfect-circle', unit: 'px', scale: 250 }));
  adapter.saveResult(makeResult({ gameId: 'perfect-second', unit: 'ms', scale: 10000 }));

  const cleared = adapter.clearAll();
  assert.equal(cleared.cleared, true);
  assert.equal(cleared.persisted, false);
  assert.deepEqual(adapter.getGroups(), []);
  assert.deepEqual(adapter.getHistory(makeGroup()), []);
  assert.equal(adapter.getBest(makeGroup()), null);
});

test('MEM-20: defensive copies prevent caller mutations from affecting stored history or best', () => {
  const adapter = new MemoryStorageAdapter();
  const input = makeResult({ meta: { attempt: 1, tags: ['initial'] } });
  const outcome = adapter.saveResult(input);

  input.meta.tags.push('caller-input-mutated');
  outcome.result.meta.tags.push('outcome-mutated');
  outcome.decision.best.meta.tags.push('decision-mutated');

  const history = adapter.getHistory(makeGroup());
  history[0].meta.tags.push('history-mutated');
  const best = adapter.getBest(makeGroup());
  best.meta.tags.push('best-mutated');

  assert.deepEqual(adapter.getHistory(makeGroup())[0].meta.tags, ['initial']);
  assert.deepEqual(adapter.getBest(makeGroup())?.meta.tags, ['initial']);
});

test('MEM-21: rejects invalid, forged, or cancelled results and invalid RecordGroup queries', () => {
  const adapter = new MemoryStorageAdapter();
  const valid = makeResult();

  assert.throws(() => adapter.saveResult({ ...valid, status: 'cancelled' }), TypeError);
  assert.throws(() => adapter.saveResult({ ...valid, score: 100, isPerfect: true }), TypeError);
  assert.throws(() => adapter.saveResult({ ...valid, normalizedError: 0 }), TypeError);
  assert.throws(() => adapter.saveResult({ ...valid, playedAt: 'bad-date' }), TypeError);
  assert.throws(() => adapter.saveResult(null), TypeError);

  assert.throws(() => adapter.getHistory(null), TypeError);
  assert.throws(() => adapter.getBest(makeGroup({ inputType: 'gamepad' })), RangeError);
  assert.throws(() => adapter.clearGroup(makeGroup({ scoringVersion: 2 })), RangeError);

  assert.deepEqual(adapter.getGroups(), []);
});

test('MEM-22: separate MemoryStorageAdapter instances maintain completely isolated state', () => {
  const adapterA = new MemoryStorageAdapter();
  const adapterB = new MemoryStorageAdapter();

  adapterA.saveResult(makeResult({ rawError: 12 }));

  assert.equal(adapterA.getHistory(makeGroup()).length, 1);
  assert.equal(adapterB.getHistory(makeGroup()).length, 0);
  assert.equal(adapterB.getBest(makeGroup()), null);
});
