import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_LEGACY_HISTORY_PER_GAME,
  parseLegacyV1Entries,
  parseLegacyV1Json,
} from '../src/core/storage/index.ts';

test('PARSER-01: parses valid V1 input across all three game IDs', () => {
  const raw = JSON.stringify([
    { g: 0, n: 98.72 },
    { g: 1, n: 96.53 },
    { g: 2, n: 99.99 },
  ]);

  const parsed = parseLegacyV1Json(raw);
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.counters, {
    totalEntries: 3,
    validEntries: 3,
    skippedEntries: 0,
    retainedHistoryEntries: 3,
    importedGames: 3,
  });
  assert.deepEqual(parsed.games, [
    {
      gameId: 'perfect-circle',
      history: [{ gameId: 'perfect-circle', score: 98.72, sourceIndex: 0, source: 'legacy-v1' }],
      best: { gameId: 'perfect-circle', score: 98.72, sourceIndex: 0, source: 'legacy-v1' },
    },
    {
      gameId: 'find-center',
      history: [{ gameId: 'find-center', score: 96.53, sourceIndex: 1, source: 'legacy-v1' }],
      best: { gameId: 'find-center', score: 96.53, sourceIndex: 1, source: 'legacy-v1' },
    },
    {
      gameId: 'perfect-second',
      history: [{ gameId: 'perfect-second', score: 99.99, sourceIndex: 2, source: 'legacy-v1' }],
      best: { gameId: 'perfect-second', score: 99.99, sourceIndex: 2, source: 'legacy-v1' },
    },
  ]);
});

test('PARSER-02: handles empty array cleanly with zero valid entries', () => {
  const parsed = parseLegacyV1Json('[]');
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.records, []);
  assert.deepEqual(parsed.games, []);
  assert.deepEqual(parsed.counters, {
    totalEntries: 0,
    validEntries: 0,
    skippedEntries: 0,
    retainedHistoryEntries: 0,
    importedGames: 0,
  });
});

test('PARSER-03: rejects invalid JSON with invalid-source', () => {
  for (const badJson of ['{bad json', '[', '{"g":0', '']) {
    const parsed = parseLegacyV1Json(badJson);
    assert.equal(parsed.ok, false);
    assert.equal(parsed.reason, 'invalid-source');
  }
});

test('PARSER-04: rejects null root and non-string JSON inputs', () => {
  assert.equal(parseLegacyV1Json('null').ok, false);
  assert.equal(parseLegacyV1Entries(null).ok, false);
  assert.equal(parseLegacyV1Entries(undefined).ok, false);
  assert.equal(parseLegacyV1Json(null).ok, false);
});

test('PARSER-05: rejects object root and primitive roots', () => {
  for (const root of [{ g: 0, n: 95 }, 'hello', 123, true]) {
    const direct = parseLegacyV1Entries(root);
    assert.equal(direct.ok, false);
    assert.equal(direct.reason, 'invalid-source');

    const json = parseLegacyV1Json(JSON.stringify(root));
    assert.equal(json.ok, false);
    assert.equal(json.reason, 'invalid-source');
  }
});

test('PARSER-06: rejects invalid game IDs (non-integer, boolean, null, object)', () => {
  const parsed = parseLegacyV1Entries([
    { g: 0.5, n: 90 },
    { g: true, n: 90 },
    { g: null, n: 90 },
    { g: {}, n: 90 },
    { g: NaN, n: 90 },
    { n: 90 },
  ]);

  assert.equal(parsed.ok, true);
  assert.equal(parsed.counters.validEntries, 0);
  assert.equal(parsed.counters.skippedEntries, 6);
});

test('PARSER-07: rejects unknown integer game IDs outside 0..2', () => {
  const parsed = parseLegacyV1Json(
    JSON.stringify([
      { g: -1, n: 95 },
      { g: 3, n: 95 },
      { g: 99, n: 95 },
    ]),
  );

  assert.equal(parsed.ok, true);
  assert.equal(parsed.counters.validEntries, 0);
  assert.equal(parsed.counters.skippedEntries, 3);
});

test('PARSER-08: rejects string game IDs without implicit coercion', () => {
  const parsed = parseLegacyV1Json(
    JSON.stringify([
      { g: '0', n: 95 },
      { g: '1', n: 95 },
      { g: '2', n: 95 },
      { g: 'perfect-circle', n: 95 },
    ]),
  );

  assert.equal(parsed.ok, true);
  assert.equal(parsed.counters.validEntries, 0);
  assert.equal(parsed.counters.skippedEntries, 4);
});

test('PARSER-09: rejects missing score property', () => {
  const parsed = parseLegacyV1Json(JSON.stringify([{ g: 0 }, { g: 1, score: 90 }]));
  assert.equal(parsed.ok, true);
  assert.equal(parsed.counters.validEntries, 0);
  assert.equal(parsed.counters.skippedEntries, 2);
});

test('PARSER-10: rejects string scores without implicit coercion', () => {
  const parsed = parseLegacyV1Json(
    JSON.stringify([
      { g: 0, n: '98.5' },
      { g: 1, n: '100' },
      { g: 2, n: '0' },
    ]),
  );

  assert.equal(parsed.ok, true);
  assert.equal(parsed.counters.validEntries, 0);
  assert.equal(parsed.counters.skippedEntries, 3);
});

test('PARSER-11: rejects negative scores', () => {
  const parsed = parseLegacyV1Entries([
    { g: 0, n: -0.0001 },
    { g: 1, n: -1 },
    { g: 2, n: -100 },
  ]);

  assert.equal(parsed.ok, true);
  assert.equal(parsed.counters.validEntries, 0);
  assert.equal(parsed.counters.skippedEntries, 3);
});

test('PARSER-12: rejects scores above 100', () => {
  const parsed = parseLegacyV1Entries([
    { g: 0, n: 100.0001 },
    { g: 1, n: 101 },
    { g: 2, n: 1000 },
  ]);

  assert.equal(parsed.ok, true);
  assert.equal(parsed.counters.validEntries, 0);
  assert.equal(parsed.counters.skippedEntries, 3);
});

test('PARSER-13: rejects non-finite values through direct parser input', () => {
  const parsed = parseLegacyV1Entries([
    { g: 0, n: Number.NaN },
    { g: 1, n: Number.POSITIVE_INFINITY },
    { g: 2, n: Number.NEGATIVE_INFINITY },
    { g: Number.POSITIVE_INFINITY, n: 50 },
  ]);

  assert.equal(parsed.ok, true);
  assert.equal(parsed.counters.validEntries, 0);
  assert.equal(parsed.counters.skippedEntries, 4);
});

test('PARSER-14: normalizes negative zero to +0', () => {
  const direct = parseLegacyV1Entries([{ g: -0, n: -0 }]);
  assert.equal(direct.ok, true);
  assert.equal(direct.counters.validEntries, 1);
  const record = direct.games[0].history[0];
  assert.equal(record.gameId, 'perfect-circle');
  assert.equal(record.score, 0);
  assert.equal(Object.is(record.score, -0), false);
  assert.equal(Object.is(record.score, 0), true);
});

test('PARSER-15: preserves exact score 100 as an unverified legacy record', () => {
  const parsed = parseLegacyV1Json(JSON.stringify([{ g: 2, n: 100 }]));
  assert.equal(parsed.ok, true);
  assert.equal(parsed.counters.validEntries, 1);
  const record = parsed.games[0].best;
  assert.deepEqual(record, {
    gameId: 'perfect-second',
    score: 100,
    sourceIndex: 0,
    source: 'legacy-v1',
  });
  assert.equal('isPerfect' in record, false);
});

test('PARSER-16: preserves boundary score 99.99 accurately', () => {
  const parsed = parseLegacyV1Json(JSON.stringify([{ g: 0, n: 99.99 }]));
  assert.equal(parsed.ok, true);
  assert.equal(parsed.games[0].best?.score, 99.99);
});

test('PARSER-17: preserves legitimate duplicate attempts with distinct sourceIndex values', () => {
  const parsed = parseLegacyV1Json(
    JSON.stringify([
      { g: 1, n: 95.5 },
      { g: 1, n: 95.5 },
      { g: 1, n: 95.5 },
    ]),
  );

  assert.equal(parsed.ok, true);
  assert.equal(parsed.counters.validEntries, 3);
  assert.deepEqual(
    parsed.games[0].history.map((r) => ({ score: r.score, sourceIndex: r.sourceIndex })),
    [
      { score: 95.5, sourceIndex: 2 },
      { score: 95.5, sourceIndex: 1 },
      { score: 95.5, sourceIndex: 0 },
    ],
  );
});

test('PARSER-18: skips malformed entries in mixed input while preserving original sourceIndex', () => {
  const parsed = parseLegacyV1Entries([
    null,
    { g: 0, n: 80 },
    'bad',
    { g: 0, n: 105 },
    { g: 0, n: 92 },
    { g: 5, n: 99 },
    { g: 0, n: '90' },
    { g: 0, n: 88 },
  ]);

  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.counters, {
    totalEntries: 8,
    validEntries: 3,
    skippedEntries: 5,
    retainedHistoryEntries: 3,
    importedGames: 1,
  });
  assert.deepEqual(
    parsed.games[0].history.map((r) => ({ score: r.score, sourceIndex: r.sourceIndex })),
    [
      { score: 88, sourceIndex: 7 },
      { score: 92, sourceIndex: 4 },
      { score: 80, sourceIndex: 1 },
    ],
  );
  assert.deepEqual(parsed.games[0].best, {
    gameId: 'perfect-circle',
    score: 92,
    sourceIndex: 4,
    source: 'legacy-v1',
  });
});

test('PARSER-19: returns history newest-first based on append order', () => {
  const parsed = parseLegacyV1Json(
    JSON.stringify([
      { g: 2, n: 70 },
      { g: 2, n: 85 },
      { g: 2, n: 60 },
      { g: 2, n: 90 },
    ]),
  );

  assert.equal(parsed.ok, true);
  assert.deepEqual(
    parsed.games[0].history.map((r) => r.score),
    [90, 60, 85, 70],
  );
  assert.deepEqual(
    parsed.games[0].history.map((r) => r.sourceIndex),
    [3, 2, 1, 0],
  );
});

test('PARSER-20: retains only the latest 20 valid entries per game newest-first', () => {
  const entries = [];
  for (let i = 0; i < 25; i += 1) {
    entries.push({ g: 0, n: 50 + i });
  }

  const parsed = parseLegacyV1Entries(entries);
  assert.equal(parsed.ok, true);
  assert.equal(MAX_LEGACY_HISTORY_PER_GAME, 20);
  assert.equal(parsed.counters.validEntries, 25);
  assert.equal(parsed.counters.retainedHistoryEntries, 20);
  assert.equal(parsed.games[0].history.length, 20);
  assert.equal(parsed.games[0].history[0].sourceIndex, 24);
  assert.equal(parsed.games[0].history[19].sourceIndex, 5);
  assert.equal(
    parsed.games[0].history.some((r) => r.sourceIndex < 5),
    false,
  );
});

test('PARSER-21: calculates personal best across all valid entries even when outside latest 20', () => {
  const entries = [{ g: 1, n: 99.85 }];
  for (let i = 1; i <= 25; i += 1) {
    entries.push({ g: 1, n: 70 + (i % 10) });
  }

  const parsed = parseLegacyV1Entries(entries);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.games[0].history.length, 20);
  assert.equal(
    parsed.games[0].history.some((r) => r.sourceIndex === 0),
    false,
  );
  assert.deepEqual(parsed.games[0].best, {
    gameId: 'find-center',
    score: 99.85,
    sourceIndex: 0,
    source: 'legacy-v1',
  });
});

test('PARSER-22: retains the earliest occurrence on equal best scores', () => {
  const parsed = parseLegacyV1Entries([
    { g: 2, n: 91 },
    { g: 2, n: 97.5 },
    { g: 2, n: 95 },
    { g: 2, n: 97.5 },
    { g: 2, n: 97.5 },
  ]);

  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.games[0].best, {
    gameId: 'perfect-second',
    score: 97.5,
    sourceIndex: 1,
    source: 'legacy-v1',
  });
});

test('PARSER-23: never fabricates modern GameResult fields on parsed legacy records', () => {
  const parsed = parseLegacyV1Json(
    JSON.stringify([{ g: 0, n: 99.12, extraField: 'ignored', rawError: 999 }]),
  );

  assert.equal(parsed.ok, true);
  const record = parsed.games[0].history[0];
  assert.deepEqual(Object.keys(record).sort(), [
    'gameId',
    'score',
    'source',
    'sourceIndex',
  ]);
  const forbiddenFields = [
    'rawError',
    'normalizedError',
    'scale',
    'inputType',
    'difficulty',
    'rulesVersion',
    'scoringVersion',
    'playedAt',
    'seed',
    'isPerfect',
    'extraField',
  ];
  for (const field of forbiddenFields) {
    assert.equal(field in record, false);
  }
});

test('PARSER-24: rejects prototype-inherited g or n fields and sparse array holes', () => {
  const proto = { g: 0, n: 95 };
  const inheritedEntry = Object.create(proto);
  const sparse = [];
  sparse[2] = { g: 1, n: 88 };

  const parsed = parseLegacyV1Entries([inheritedEntry, sparse[0], sparse[2]]);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.counters.validEntries, 1);
  assert.equal(parsed.counters.skippedEntries, 2);
  assert.deepEqual(parsed.games[0].best, {
    gameId: 'find-center',
    score: 88,
    sourceIndex: 2,
    source: 'legacy-v1',
  });
});
