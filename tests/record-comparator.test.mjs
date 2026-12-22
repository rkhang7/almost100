import test from 'node:test';
import assert from 'node:assert/strict';
import {
  areResultsComparable,
  compareGameResults,
  createGameResult,
  evaluateRecord,
  getRecordGroup,
} from '../src/core/results/index.ts';

function makeResult(overrides = {}) {
  return createGameResult({
    gameId: 'find-center',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 5,
    scale: 250,
    unit: 'px',
    playedAt: '2026-12-18T10:00:00.000Z',
    seed: 'seed-1',
    summaryText: 'Off by 5 px',
    ...overrides,
  });
}

test('RECORD-01: first record when currentBest is null returns first-record', () => {
  const candidate = makeResult();
  const decision = evaluateRecord(candidate, null);

  assert.equal(decision.isNewRecord, true);
  assert.equal(decision.reason, 'first-record');
  assert.equal(decision.best, candidate);
});

test('RECORD-02: improved candidate replaces currentBest', () => {
  const currentBest = makeResult({ rawError: 10, scale: 250 });
  const candidate = makeResult({ rawError: 5, scale: 250 });
  const decision = evaluateRecord(candidate, currentBest);

  assert.equal(compareGameResults(candidate, currentBest), 'better');
  assert.equal(decision.isNewRecord, true);
  assert.equal(decision.reason, 'improved');
  assert.equal(decision.best, candidate);
});

test('RECORD-03: equal candidate retains currentBest without setting new record', () => {
  const currentBest = makeResult({ rawError: 5, scale: 250, playedAt: '2026-12-18T09:00:00.000Z' });
  const candidate = makeResult({ rawError: 5, scale: 250, playedAt: '2026-12-18T10:00:00.000Z' });
  const decision = evaluateRecord(candidate, currentBest);

  assert.equal(compareGameResults(candidate, currentBest), 'equal');
  assert.equal(decision.isNewRecord, false);
  assert.equal(decision.reason, 'equal');
  assert.equal(decision.best, currentBest);
});

test('RECORD-04: worse candidate retains currentBest', () => {
  const currentBest = makeResult({ rawError: 5, scale: 250 });
  const candidate = makeResult({ rawError: 12, scale: 250 });
  const decision = evaluateRecord(candidate, currentBest);

  assert.equal(compareGameResults(candidate, currentBest), 'worse');
  assert.equal(decision.isNewRecord, false);
  assert.equal(decision.reason, 'worse');
  assert.equal(decision.best, currentBest);
});

test('RECORD-05: perfect record beats any imperfect record', () => {
  const currentBest = makeResult({ rawError: 0.0001, scale: 10000 });
  const perfect = makeResult({ rawError: 0, scale: 250 });

  assert.equal(compareGameResults(perfect, currentBest), 'better');
  assert.equal(compareGameResults(currentBest, perfect), 'worse');

  const decision = evaluateRecord(perfect, currentBest);
  assert.equal(decision.isNewRecord, true);
  assert.equal(decision.reason, 'improved');
  assert.equal(decision.best, perfect);
});

test('RECORD-06: equal perfect records across different scales tie and retain existing best', () => {
  const currentBest = makeResult({ rawError: 0, scale: 250 });
  const candidate = makeResult({ rawError: 0, scale: 1000 });
  const decision = evaluateRecord(candidate, currentBest);

  assert.equal(compareGameResults(candidate, currentBest), 'equal');
  assert.equal(decision.isNewRecord, false);
  assert.equal(decision.reason, 'equal');
  assert.equal(decision.best, currentBest);
});

test('RECORD-07: Example D — perfect result beats underflowed positive rawError', () => {
  const candidate = makeResult({ rawError: 0, scale: 10000 });
  const current = makeResult({ rawError: Number.MIN_VALUE, scale: Number.MAX_VALUE });

  assert.equal(current.normalizedError, 0);
  assert.equal(current.isPerfect, false);
  assert.equal(compareGameResults(candidate, current), 'better');
  assert.equal(compareGameResults(current, candidate), 'worse');
});

test('RECORD-08: Example A — same displayed score 99.99% resolves by raw error', () => {
  const candidate = makeResult({ gameId: 'perfect-second', unit: 'ms', rawError: 0.2, scale: 10000 });
  const current = makeResult({ gameId: 'perfect-second', unit: 'ms', rawError: 0.8, scale: 10000 });

  assert.equal(candidate.score, 99.99);
  assert.equal(current.score, 99.99);
  assert.equal(compareGameResults(candidate, current), 'better');
  assert.equal(compareGameResults(current, candidate), 'worse');
});

test('RECORD-09: both scores capped at 99.99 across differing scales still order accurately', () => {
  const tighter = makeResult({ rawError: 0.01, scale: 1000 });
  const looser = makeResult({ rawError: 0.05, scale: 1000 });

  assert.equal(tighter.score, 99.99);
  assert.equal(looser.score, 99.99);
  assert.equal(compareGameResults(tighter, looser), 'better');
});

test('RECORD-10: both scores floored at 0 still compare by error rather than clamped score', () => {
  const betterZero = makeResult({ rawError: 300, scale: 250 });
  const worseZero = makeResult({ rawError: 500, scale: 250 });

  assert.equal(betterZero.score, 0);
  assert.equal(worseZero.score, 0);
  assert.equal(compareGameResults(betterZero, worseZero), 'better');
  assert.equal(compareGameResults(worseZero, betterZero), 'worse');
});

test('RECORD-11: Example B — different scales with exact equivalent ratios are equal', () => {
  const candidate = makeResult({ rawError: 5, scale: 250 });
  const current = makeResult({ rawError: 6, scale: 300 });

  assert.equal(compareGameResults(candidate, current), 'equal');
  const decision = evaluateRecord(candidate, current);
  assert.equal(decision.isNewRecord, false);
  assert.equal(decision.reason, 'equal');
  assert.equal(decision.best, current);
});

test('RECORD-12: Example C — different scales compare normalized error', () => {
  const candidate = makeResult({ rawError: 5, scale: 250 });
  const current = makeResult({ rawError: 6, scale: 400 });

  assert.equal(compareGameResults(candidate, current), 'worse');
  assert.equal(compareGameResults(current, candidate), 'better');
});

test('RECORD-13: extremely large numbers compare accurately without overflow', () => {
  const better = makeResult({ rawError: 1e307, scale: Number.MAX_VALUE });
  const worse = makeResult({ rawError: 2e307, scale: Number.MAX_VALUE });
  const scaledEqual = makeResult({ rawError: 0.5e307, scale: Number.MAX_VALUE / 2 });

  assert.equal(compareGameResults(better, worse), 'better');
  assert.equal(compareGameResults(worse, better), 'worse');
  assert.equal(compareGameResults(better, scaledEqual), 'equal');
});

test('RECORD-14: extremely small numbers and underflowed ratios compare accurately', () => {
  const smallerUnderflow = makeResult({ rawError: Number.MIN_VALUE, scale: 100 });
  const largerUnderflow = makeResult({ rawError: Number.MIN_VALUE * 2, scale: 100 });
  const diffScaleSmaller = makeResult({ rawError: Number.MIN_VALUE, scale: Number.MAX_VALUE });
  const diffScaleLarger = makeResult({ rawError: Number.MIN_VALUE, scale: Number.MAX_VALUE / 2 });

  assert.equal(smallerUnderflow.normalizedError, 0);
  assert.equal(largerUnderflow.normalizedError, 0);
  assert.equal(compareGameResults(smallerUnderflow, largerUnderflow), 'better');

  assert.equal(diffScaleSmaller.normalizedError, 0);
  assert.equal(diffScaleLarger.normalizedError, 0);
  assert.equal(compareGameResults(diffScaleSmaller, diffScaleLarger), 'better');
  assert.equal(compareGameResults(diffScaleLarger, diffScaleSmaller), 'worse');
});

test('RECORD-15: floating-point ratio collisions resolve via exact ratio fallback', () => {
  // Both ratios round to the exact same IEEE-754 binary64 value (0.3333333333333333),
  // yet 3000000000000000 / 9000000000000001 < 1 / 3 mathematically.
  const slightlyBetter = makeResult({
    rawError: 3000000000000000,
    scale: 9000000000000001,
  });
  const oneThird = makeResult({
    rawError: 1,
    scale: 3,
  });

  assert.equal(slightlyBetter.normalizedError, oneThird.normalizedError);
  assert.equal(compareGameResults(slightlyBetter, oneThird), 'better');
  assert.equal(compareGameResults(oneThird, slightlyBetter), 'worse');
});

test('RECORD-16: incompatible gameIds return incompatible and retain currentBest', () => {
  const a = makeResult({ gameId: 'find-center' });
  const b = makeResult({ gameId: 'perfect-circle' });

  assert.equal(areResultsComparable(a, b), false);
  assert.equal(compareGameResults(a, b), 'incompatible');
  const decision = evaluateRecord(a, b);
  assert.equal(decision.isNewRecord, false);
  assert.equal(decision.reason, 'incompatible');
  assert.equal(decision.best, b);
});

test('RECORD-17: Example G — incompatible rulesVersion returns incompatible', () => {
  const a = makeResult({ rulesVersion: 1 });
  const b = makeResult({ rulesVersion: 2 });

  assert.equal(areResultsComparable(a, b), false);
  assert.equal(compareGameResults(a, b), 'incompatible');
});

test('RECORD-18: Example F — incompatible difficulty returns incompatible', () => {
  const a = makeResult({ difficulty: 'standard' });
  const b = makeResult({ difficulty: 'hard' });

  assert.equal(areResultsComparable(a, b), false);
  assert.equal(compareGameResults(a, b), 'incompatible');
});

test('RECORD-19: Example E — incompatible inputType returns incompatible', () => {
  const a = makeResult({ inputType: 'mouse' });
  const b = makeResult({ inputType: 'touch' });

  assert.equal(areResultsComparable(a, b), false);
  assert.equal(compareGameResults(a, b), 'incompatible');
});

test('RECORD-20: incompatible unit returns incompatible', () => {
  const a = makeResult({ unit: 'px' });
  const b = makeResult({ unit: 'ms' });

  assert.equal(areResultsComparable(a, b), false);
  assert.equal(compareGameResults(a, b), 'incompatible');
});

test('RECORD-21: Example H — different playedAt timestamps remain comparable and do not break ties', () => {
  const earlier = makeResult({ rawError: 5, scale: 250, playedAt: '2026-12-18T08:00:00.000Z' });
  const later = makeResult({ rawError: 5, scale: 250, playedAt: '2026-12-18T12:00:00.000Z' });

  assert.equal(areResultsComparable(later, earlier), true);
  assert.equal(compareGameResults(later, earlier), 'equal');
  const decision = evaluateRecord(later, earlier);
  assert.equal(decision.isNewRecord, false);
  assert.equal(decision.reason, 'equal');
  assert.equal(decision.best, earlier);
});

test('RECORD-22: different seeds remain comparable', () => {
  const a = makeResult({ rawError: 3, scale: 250, seed: 'alpha' });
  const b = makeResult({ rawError: 5, scale: 250, seed: 9999 });

  assert.equal(areResultsComparable(a, b), true);
  assert.equal(compareGameResults(a, b), 'better');
});

test('RECORD-23: getRecordGroup extracts exact 6-field compatibility key', () => {
  const result = makeResult({
    gameId: 'perfect-circle',
    rulesVersion: 2,
    scoringVersion: 1,
    difficulty: 'hard',
    inputType: 'pen',
    unit: 'px',
  });

  assert.deepEqual(getRecordGroup(result), {
    gameId: 'perfect-circle',
    rulesVersion: 2,
    scoringVersion: 1,
    difficulty: 'hard',
    inputType: 'pen',
    unit: 'px',
  });
});

test('RECORD-24: rejects invalid candidate in compareGameResults, evaluateRecord, and getRecordGroup', () => {
  const valid = makeResult();
  const forged = { ...valid, score: 100, isPerfect: true };

  assert.throws(() => getRecordGroup(forged), TypeError);
  assert.throws(() => areResultsComparable(forged, valid), TypeError);
  assert.throws(() => compareGameResults(forged, valid), TypeError);
  assert.throws(() => evaluateRecord(forged, valid), TypeError);
  assert.throws(() => evaluateRecord(forged, null), TypeError);
});

test('RECORD-25: rejects invalid existing currentBest in compareGameResults and evaluateRecord', () => {
  const valid = makeResult();
  const cancelled = { ...valid, status: 'cancelled' };

  assert.throws(() => areResultsComparable(valid, cancelled), TypeError);
  assert.throws(() => compareGameResults(valid, cancelled), TypeError);
  assert.throws(() => evaluateRecord(valid, cancelled), TypeError);
});

test('RECORD-26: preserves comparison symmetry across all outcomes', () => {
  const better = makeResult({ rawError: 2, scale: 200 });
  const worse = makeResult({ rawError: 4, scale: 200 });
  const equal = makeResult({ rawError: 3, scale: 300 });
  const other = makeResult({ inputType: 'keyboard' });

  assert.equal(compareGameResults(better, worse), 'better');
  assert.equal(compareGameResults(worse, better), 'worse');

  assert.equal(compareGameResults(better, equal), 'equal');
  assert.equal(compareGameResults(equal, better), 'equal');

  assert.equal(compareGameResults(better, other), 'incompatible');
  assert.equal(compareGameResults(other, better), 'incompatible');
});

test('RECORD-27: preserves transitivity across scales, underflow, and collisions', () => {
  // Ordered strictly from best to worst:
  // 0 (perfect) < MIN_VALUE/MAX_VALUE < 2*MIN_VALUE/MAX_VALUE < 3e15/9000000000000001 < 1/3 < 5/10 < 2
  const chain = [
    makeResult({ rawError: 0, scale: 100 }),
    makeResult({ rawError: Number.MIN_VALUE, scale: Number.MAX_VALUE }),
    makeResult({ rawError: Number.MIN_VALUE * 2, scale: Number.MAX_VALUE }),
    makeResult({ rawError: 3000000000000000, scale: 9000000000000001 }),
    makeResult({ rawError: 1, scale: 3 }),
    makeResult({ rawError: 5, scale: 10 }),
    makeResult({ rawError: 400, scale: 200 }),
  ];

  for (let i = 0; i < chain.length; i += 1) {
    assert.equal(compareGameResults(chain[i], chain[i]), 'equal');
    for (let j = i + 1; j < chain.length; j += 1) {
      assert.equal(
        compareGameResults(chain[i], chain[j]),
        'better',
        `Expected chain[${i}] to beat chain[${j}]`,
      );
      assert.equal(
        compareGameResults(chain[j], chain[i]),
        'worse',
        `Expected chain[${j}] to lose to chain[${i}]`,
      );
    }
  }
});

test('RECORD-28: does not mutate input objects during comparison or evaluation', () => {
  const best = Object.freeze(makeResult({ rawError: 5, scale: 250, meta: Object.freeze({ run: 1 }) }));
  const candidate = Object.freeze(
    makeResult({ rawError: 4, scale: 250, meta: Object.freeze({ run: 2 }) }),
  );

  const bestSnapshot = JSON.stringify(best);
  const candidateSnapshot = JSON.stringify(candidate);

  const cmp = compareGameResults(candidate, best);
  const decision = evaluateRecord(candidate, best);

  assert.equal(cmp, 'better');
  assert.equal(decision.best, candidate);
  assert.equal(JSON.stringify(best), bestSnapshot);
  assert.equal(JSON.stringify(candidate), candidateSnapshot);
});

test('RECORD-29: retains original best reference on ties across repeated evaluations', () => {
  const first = makeResult({ rawError: 10, scale: 200, playedAt: '2026-12-18T09:00:00.000Z' });
  const tieSameScale = makeResult({
    rawError: 10,
    scale: 200,
    playedAt: '2026-12-18T09:05:00.000Z',
  });
  const tieDiffScale = makeResult({
    rawError: 20,
    scale: 400,
    playedAt: '2026-12-18T09:10:00.000Z',
  });

  let best = evaluateRecord(first, null).best;
  const d1 = evaluateRecord(tieSameScale, best);
  assert.equal(d1.isNewRecord, false);
  assert.equal(d1.best, first);
  best = d1.best;

  const d2 = evaluateRecord(tieDiffScale, best);
  assert.equal(d2.isNewRecord, false);
  assert.equal(d2.best, first);
});

test('RECORD-30: deterministic comparison matrix verifies pairwise ordering across representative results', () => {
  const entries = [
    { label: 'perfect', result: makeResult({ rawError: 0, scale: 250 }) },
    {
      label: 'underflow-small',
      result: makeResult({ rawError: Number.MIN_VALUE, scale: Number.MAX_VALUE }),
    },
    { label: 'tiny-0.2/10000', result: makeResult({ rawError: 0.2, scale: 10000 }) },
    { label: 'tiny-0.8/10000', result: makeResult({ rawError: 0.8, scale: 10000 }) },
    { label: 'two-percent-a', result: makeResult({ rawError: 5, scale: 250 }) },
    { label: 'two-percent-b', result: makeResult({ rawError: 6, scale: 300 }) },
    { label: 'floored-a', result: makeResult({ rawError: 300, scale: 250 }) },
    { label: 'floored-b', result: makeResult({ rawError: 500, scale: 250 }) },
  ];

  // Ranks: equal items share the same rank index.
  const ranks = [0, 1, 2, 3, 4, 4, 5, 6];

  for (let i = 0; i < entries.length; i += 1) {
    for (let j = 0; j < entries.length; j += 1) {
      const expected =
        ranks[i] < ranks[j] ? 'better' : ranks[i] > ranks[j] ? 'worse' : 'equal';
      assert.equal(
        compareGameResults(entries[i].result, entries[j].result),
        expected,
        `Matrix mismatch for ${entries[i].label} vs ${entries[j].label}`,
      );
    }
  }
});
