import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CORE_GAME_DEFINITIONS,
  createGameRegistry,
  defaultGameRegistry,
  getGameById,
  getGameByLegacyIndex,
  getGameBySlug,
  listGames,
} from '../src/games/index.ts';

test('REG-01: registers all 10 playable games in deterministic order', () => {
  const games = listGames();
  assert.equal(games.length, 10);
  assert.deepEqual(
    games.map((g) => g.id),
    [
      'perfect-circle',
      'find-center',
      'perfect-second',
      'split-in-half',
      'perfect-line',
      'perfect-angle',
      'invisible-ball',
      'perfect-fill',
      'color-match',
      'same-size',
    ],
  );
  assert.deepEqual(
    games.map((g) => g.title),
    [
      'Vẽ vòng tròn',
      'Tìm tâm',
      'Đếm 10 giây',
      'Chia đôi hình',
      'Vẽ đường thẳng',
      'Ước lượng góc',
      'Quả bóng vô hình',
      'Đổ đầy chính xác',
      'Pha màu',
      'Ghi nhớ kích thước',
    ],
  );
  assert.deepEqual(
    games.slice(0, 3).map((g) => g.legacyIndex),
    [0, 1, 2],
  );
});

test('REG-02: initial states match G01 READY, G02 PLAYING, and G03 READY', () => {
  assert.equal(getGameById('perfect-circle')?.initialState, 'READY');
  assert.equal(getGameById('find-center')?.initialState, 'PLAYING');
  assert.equal(getGameById('perfect-second')?.initialState, 'READY');
});

test('REG-03: marks all ten games as migrated with 1000x1000 logical grids for G01, G02, and G10', () => {
  const prototypes = defaultGameRegistry.listByStatus('prototype');
  const migrated = defaultGameRegistry.listByStatus('migrated');

  assert.equal(prototypes.length, 0);
  assert.equal(migrated.length, 10);
  assert.deepEqual(
    migrated.map((g) => g.id),
    [
      'perfect-circle',
      'find-center',
      'perfect-second',
      'split-in-half',
      'perfect-line',
      'perfect-angle',
      'invisible-ball',
      'perfect-fill',
      'color-match',
      'same-size',
    ],
  );
  for (const game of migrated) {
    assert.equal(game.implementationStatus, 'migrated');
    assert.equal(typeof game.loadController, 'function');
  }
  assert.deepEqual(getGameById('perfect-circle')?.logicalSize, {
    width: 1000,
    height: 1000,
  });
  assert.equal(getGameById('perfect-circle')?.unit, 'grid-unit');
  assert.deepEqual(getGameById('find-center')?.logicalSize, {
    width: 1000,
    height: 1000,
  });
});

test('REG-04: safe lookup by ID, slug, and legacy index', () => {
  assert.equal(getGameById('find-center')?.legacyIndex, 1);
  assert.equal(getGameBySlug('perfect-second')?.id, 'perfect-second');
  assert.equal(getGameByLegacyIndex(0)?.id, 'perfect-circle');
});

test('REG-05: handles unknown entries and Object.prototype property names safely', () => {
  assert.equal(getGameById('non-existent'), undefined);
  assert.equal(getGameById('__proto__'), undefined);
  assert.equal(getGameById('toString'), undefined);
  assert.equal(getGameBySlug('constructor'), undefined);
  assert.equal(getGameByLegacyIndex(99), undefined);
  assert.equal(getGameByLegacyIndex(-1), undefined);
  assert.deepEqual(defaultGameRegistry.lookupById('unknown'), {
    found: false,
    query: 'unknown',
  });
});

test('REG-06: rejects duplicate IDs, duplicate slugs, and duplicate legacy indexes', () => {
  const base = CORE_GAME_DEFINITIONS[0];

  assert.throws(
    () =>
      createGameRegistry([
        base,
        { ...base, slug: 'other-slug', legacyIndex: 9 },
      ]),
    /Duplicate game id/,
  );

  assert.throws(
    () =>
      createGameRegistry([
        base,
        { ...base, id: 'other-id', legacyIndex: 9 },
      ]),
    /Duplicate game slug/,
  );

  assert.throws(
    () =>
      createGameRegistry([
        base,
        { ...base, id: 'other-id', slug: 'other-slug' },
      ]),
    /Duplicate game legacyIndex/,
  );
});

test('REG-07: metadata is deeply frozen and independent from source objects', () => {
  const games = listGames();
  assert.equal(Object.isFrozen(games), true);
  assert.equal(Object.isFrozen(games[0]), true);
  assert.equal(Object.isFrozen(games[0].supportedInputTypes), true);
  assert.equal(Object.isFrozen(games[0].logicalSize), true);
  assert.throws(() => {
    games[0].title = 'Mutated';
  }, TypeError);
});

test('REG-08: supports adding future games without modifying engine or core registry logic', () => {
  const extended = createGameRegistry([
    ...CORE_GAME_DEFINITIONS,
    {
      id: 'future-demo-game',
      slug: 'future-demo-game',
      title: 'Trò chơi tương lai',
      description: 'Nhấn khi bóng đi qua vạch đích.',
      rulesVersion: 1,
      scoringVersion: 1,
      difficulty: 'standard',
      unit: 'area-diff',
      initialState: 'PLAYING',
      accentColor: '#ffb5d7',
      supportedInputTypes: ['mouse', 'touch'],
      defaultInputType: 'mouse',
      logicalSize: { width: 1000, height: 1000 },
      implementationStatus: 'migrated',
    },
  ]);

  assert.equal(extended.size(), 11);
  assert.equal(extended.listByStatus('migrated').length, 11);
  assert.equal(extended.getById('future-demo-game')?.logicalSize.width, 1000);
});
