import test from 'node:test';
import assert from 'node:assert/strict';
import { createGameResult, isGameResult, INPUT_TYPES } from '../src/core/results/index.ts';
import { calculateScore } from '../src/core/scoring/index.ts';

function makeValidInput(overrides = {}) {
  return {
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 37,
    scale: 10000,
    unit: 'ms',
    playedAt: '2026-12-18T10:00:00.000Z',
    seed: '4281',
    summaryText: 'Off by +37 ms',
    meta: { attempt: 1, tags: ['timing', 'mouse'] },
    ...overrides,
  };
}

test('RESULT-01: creates valid GameResult records for all three existing games', () => {
  const circle = createGameResult(
    makeValidInput({
      gameId: 'perfect-circle',
      rawError: 12,
      scale: 250,
      unit: 'px',
      inputType: 'touch',
      summaryText: 'Deviation 12 px on R=250',
    }),
  );
  const center = createGameResult(
    makeValidInput({
      gameId: 'find-center',
      rawError: 5,
      scale: 250,
      unit: 'px',
      inputType: 'keyboard',
      summaryText: '5 px from center',
    }),
  );
  const second = createGameResult(makeValidInput());

  assert.equal(circle.gameId, 'perfect-circle');
  assert.equal(circle.status, 'completed');
  assert.equal(center.gameId, 'find-center');
  assert.equal(center.status, 'completed');
  assert.equal(second.gameId, 'perfect-second');
  assert.equal(second.status, 'completed');
  assert.equal(isGameResult(circle), true);
  assert.equal(isGameResult(center), true);
  assert.equal(isGameResult(second), true);
});

test('RESULT-02: integrates directly with calculateScore() for derived fields', () => {
  const input = makeValidInput({ rawError: 12, scale: 250 });
  const expected = calculateScore({ rawError: input.rawError, scale: input.scale });
  const result = createGameResult(input);

  assert.equal(result.rawError, expected.rawError);
  assert.equal(result.scale, expected.scale);
  assert.equal(result.normalizedError, expected.normalizedError);
  assert.equal(result.score, expected.score);
  assert.equal(result.isPerfect, expected.isPerfect);
});

test('RESULT-03: exact perfect result produces score 100 and isPerfect true', () => {
  const result = createGameResult(makeValidInput({ rawError: 0, scale: 10000 }));
  assert.equal(result.rawError, 0);
  assert.equal(result.normalizedError, 0);
  assert.equal(result.score, 100);
  assert.equal(result.isPerfect, true);
  assert.equal(isGameResult(result), true);
});

test('RESULT-04: tiny positive error caps score at 99.99 and sets isPerfect false', () => {
  const result = createGameResult(makeValidInput({ rawError: 0.1, scale: 10000 }));
  assert.equal(result.rawError, 0.1);
  assert.equal(result.score, 99.99);
  assert.equal(result.isPerfect, false);
  assert.equal(isGameResult(result), true);
});

test('RESULT-05: normalizes -0 to +0 in rawError, seed, and meta', () => {
  const result = createGameResult(
    makeValidInput({
      rawError: -0,
      seed: -0,
      meta: { offset: -0, nested: [-0] },
    }),
  );

  assert.ok(Object.is(result.rawError, 0));
  assert.ok(Object.is(result.normalizedError, 0));
  assert.ok(Object.is(result.seed, 0));
  assert.ok(Object.is(result.meta.offset, 0));
  assert.ok(Object.is(result.meta.nested[0], 0));
  assert.equal(result.score, 100);
  assert.equal(result.isPerfect, true);
});

test('RESULT-06: preserves valid numeric underflow (rawError > 0, normalizedError === 0, score === 99.99)', () => {
  const result = createGameResult(
    makeValidInput({
      rawError: Number.MIN_VALUE,
      scale: Number.MAX_VALUE,
    }),
  );

  assert.ok(result.rawError > 0);
  assert.equal(result.normalizedError, 0);
  assert.equal(result.isPerfect, false);
  assert.equal(result.score, 99.99);
  assert.equal(isGameResult(result), true);
});

test('RESULT-07: rejects NaN in rawError and scale', () => {
  assert.throws(() => createGameResult(makeValidInput({ rawError: Number.NaN })), RangeError);
  assert.throws(() => createGameResult(makeValidInput({ scale: Number.NaN })), RangeError);
});

test('RESULT-08: rejects Infinity and -Infinity in rawError and scale', () => {
  assert.throws(() => createGameResult(makeValidInput({ rawError: Infinity })), RangeError);
  assert.throws(() => createGameResult(makeValidInput({ rawError: -Infinity })), RangeError);
  assert.throws(() => createGameResult(makeValidInput({ scale: Infinity })), RangeError);
  assert.throws(() => createGameResult(makeValidInput({ scale: -Infinity })), RangeError);
});

test('RESULT-09: rejects invalid scale values', () => {
  assert.throws(() => createGameResult(makeValidInput({ scale: 0 })), RangeError);
  assert.throws(() => createGameResult(makeValidInput({ scale: -10 })), RangeError);
  assert.throws(() => createGameResult(makeValidInput({ scale: '100' })), TypeError);
});

test('RESULT-10: rejects invalid rawError values and overflow division', () => {
  assert.throws(() => createGameResult(makeValidInput({ rawError: -1 })), RangeError);
  assert.throws(() => createGameResult(makeValidInput({ rawError: '0' })), TypeError);
  assert.throws(
    () => createGameResult(makeValidInput({ rawError: Number.MAX_VALUE, scale: Number.MIN_VALUE })),
    RangeError,
  );
});

test('RESULT-11: rejects invalid gameId values', () => {
  assert.throws(() => createGameResult(makeValidInput({ gameId: '' })), RangeError);
  assert.throws(() => createGameResult(makeValidInput({ gameId: ' perfect-circle' })), RangeError);
  assert.throws(() => createGameResult(makeValidInput({ gameId: 'perfect-circle ' })), RangeError);
  assert.throws(() => createGameResult(makeValidInput({ gameId: 123 })), TypeError);
});

test('RESULT-12: rejects invalid rulesVersion values', () => {
  assert.throws(() => createGameResult(makeValidInput({ rulesVersion: 0 })), RangeError);
  assert.throws(() => createGameResult(makeValidInput({ rulesVersion: -1 })), RangeError);
  assert.throws(() => createGameResult(makeValidInput({ rulesVersion: 1.5 })), RangeError);
  assert.throws(
    () => createGameResult(makeValidInput({ rulesVersion: Number.MAX_SAFE_INTEGER + 1 })),
    RangeError,
  );
  assert.throws(() => createGameResult(makeValidInput({ rulesVersion: '1' })), TypeError);
});

test('RESULT-13: rejects unsupported or invalid scoringVersion explicitly', () => {
  assert.throws(() => createGameResult(makeValidInput({ scoringVersion: 2 })), RangeError);
  assert.throws(() => createGameResult(makeValidInput({ scoringVersion: 0 })), RangeError);
  assert.throws(() => createGameResult(makeValidInput({ scoringVersion: '1' })), TypeError);

  const forgedVersion = {
    ...createGameResult(makeValidInput()),
    scoringVersion: 2,
  };
  assert.equal(isGameResult(forgedVersion), false);
});

test('RESULT-14: rejects invalid playedAt timestamps and accepts canonical UTC ISO strings', () => {
  assert.throws(() => createGameResult(makeValidInput({ playedAt: '' })), RangeError);
  assert.throws(
    () => createGameResult(makeValidInput({ playedAt: '2026-12-18T10:00:00Z' })),
    RangeError,
  );
  assert.throws(
    () => createGameResult(makeValidInput({ playedAt: '2026-12-18T10:00:00.000+07:00' })),
    RangeError,
  );
  assert.throws(
    () => createGameResult(makeValidInput({ playedAt: '2026-02-30T10:00:00.000Z' })),
    RangeError,
  );
  assert.throws(() => createGameResult(makeValidInput({ playedAt: 1766052000000 })), TypeError);
});

test('RESULT-15: accepts all supported inputTypes and rejects invalid inputType values', () => {
  for (const inputType of INPUT_TYPES) {
    const result = createGameResult(makeValidInput({ inputType }));
    assert.equal(result.inputType, inputType);
  }
  assert.throws(() => createGameResult(makeValidInput({ inputType: 'gamepad' })), RangeError);
  assert.throws(() => createGameResult(makeValidInput({ inputType: 42 })), TypeError);
});

test('RESULT-16: rejects invalid difficulty and unit identifiers', () => {
  assert.throws(() => createGameResult(makeValidInput({ difficulty: '' })), RangeError);
  assert.throws(() => createGameResult(makeValidInput({ difficulty: ' normal' })), RangeError);
  assert.throws(() => createGameResult(makeValidInput({ difficulty: null })), TypeError);

  assert.throws(() => createGameResult(makeValidInput({ unit: '' })), RangeError);
  assert.throws(() => createGameResult(makeValidInput({ unit: 'ms ' })), RangeError);
  assert.throws(() => createGameResult(makeValidInput({ unit: 10 })), TypeError);
});

test('RESULT-17: validates optional seed when supplied and allows omission', () => {
  const withoutSeed = createGameResult(makeValidInput({ seed: undefined }));
  assert.equal('seed' in withoutSeed, false);
  assert.equal(isGameResult(withoutSeed), true);

  const numericSeed = createGameResult(makeValidInput({ seed: 4281 }));
  assert.equal(numericSeed.seed, 4281);
  assert.equal(isGameResult(numericSeed), true);

  assert.throws(() => createGameResult(makeValidInput({ seed: '' })), RangeError);
  assert.throws(() => createGameResult(makeValidInput({ seed: ' 4281' })), RangeError);
  assert.throws(() => createGameResult(makeValidInput({ seed: Number.NaN })), RangeError);
  assert.throws(() => createGameResult(makeValidInput({ seed: Infinity })), RangeError);
  assert.throws(() => createGameResult(makeValidInput({ seed: true })), TypeError);
});

test('RESULT-18: rejects unsupported metadata types and non-plain objects', () => {
  assert.throws(() => createGameResult(makeValidInput({ meta: [] })), TypeError);
  assert.throws(() => createGameResult(makeValidInput({ meta: new Date() })), TypeError);
  assert.throws(() => createGameResult(makeValidInput({ meta: new Map() })), TypeError);
  assert.throws(() => createGameResult(makeValidInput({ meta: { fn: () => 1 } })), TypeError);
  assert.throws(() => createGameResult(makeValidInput({ meta: { missing: undefined } })), TypeError);
  assert.throws(() => createGameResult(makeValidInput({ meta: { big: 10n } })), TypeError);
  assert.throws(() => createGameResult(makeValidInput({ meta: { list: [undefined] } })), TypeError);
  assert.throws(() => createGameResult(makeValidInput({ meta: { bad: Number.NaN } })), RangeError);
  assert.throws(() => createGameResult(makeValidInput({ meta: { bad: Infinity } })), RangeError);

  const sparse = [];
  sparse[1] = 'x';
  assert.throws(() => createGameResult(makeValidInput({ meta: { sparse } })), TypeError);
});

test('RESULT-19: rejects cyclic metadata graphs', () => {
  const cyclicObj = { label: 'loop' };
  cyclicObj.self = cyclicObj;
  assert.throws(() => createGameResult(makeValidInput({ meta: cyclicObj })), TypeError);

  const cyclicArr = [];
  cyclicArr.push(cyclicArr);
  assert.throws(() => createGameResult(makeValidInput({ meta: { arr: cyclicArr } })), TypeError);
});

test('RESULT-20: rejects missing required properties in createGameResult and isGameResult', () => {
  assert.throws(() => createGameResult(null), TypeError);
  assert.throws(() => createGameResult([]), TypeError);

  const requiredKeys = [
    'gameId',
    'rulesVersion',
    'scoringVersion',
    'difficulty',
    'inputType',
    'rawError',
    'scale',
    'unit',
    'playedAt',
    'summaryText',
  ];

  const valid = createGameResult(makeValidInput());
  for (const key of requiredKeys) {
    const partialInput = makeValidInput();
    delete partialInput[key];
    assert.throws(() => createGameResult(partialInput));

    const partialResult = { ...valid };
    delete partialResult[key];
    assert.equal(isGameResult(partialResult), false);
  }
});

test('RESULT-21: rejects cancelled and unfinished round statuses', () => {
  assert.throws(
    () => createGameResult(makeValidInput({ status: 'cancelled' })),
    RangeError,
  );
  assert.throws(
    () => createGameResult(makeValidInput({ status: 'playing' })),
    RangeError,
  );
  assert.throws(
    () => createGameResult(makeValidInput({ status: 123 })),
    TypeError,
  );

  const valid = createGameResult(makeValidInput());
  assert.equal(isGameResult({ ...valid, status: 'cancelled' }), false);
  assert.equal(isGameResult({ ...valid, status: 'ready' }), false);
  assert.equal(isGameResult({ ...valid, status: undefined }), false);
});

test('RESULT-22: createGameResult ignores externally supplied score fields and isGameResult rejects forged scores', () => {
  const inputWithForged = makeValidInput({
    rawError: 10,
    scale: 100,
    score: 100,
    normalizedError: 0,
    isPerfect: true,
    extraField: 'should-not-leak',
  });
  const created = createGameResult(inputWithForged);
  assert.equal(created.score, 90);
  assert.equal(created.normalizedError, 0.1);
  assert.equal(created.isPerfect, false);
  assert.equal('extraField' in created, false);

  assert.equal(
    isGameResult({
      ...created,
      score: 100,
      isPerfect: true,
    }),
    false,
  );
  assert.equal(
    isGameResult({
      ...created,
      score: 95,
    }),
    false,
  );
});

test('RESULT-23: isGameResult rejects forged normalizedError (including perfect with nonzero normalizedError)', () => {
  const perfect = createGameResult(makeValidInput({ rawError: 0, scale: 100 }));
  assert.equal(
    isGameResult({
      ...perfect,
      normalizedError: 0.1,
    }),
    false,
  );
  assert.equal(
    isGameResult({
      ...perfect,
      normalizedError: Number.MIN_VALUE,
    }),
    false,
  );

  const imperfect = createGameResult(makeValidInput({ rawError: 10, scale: 100 }));
  assert.equal(
    isGameResult({
      ...imperfect,
      normalizedError: 0.2,
    }),
    false,
  );
});

test('RESULT-24: isGameResult rejects forged isPerfect flags', () => {
  const perfect = createGameResult(makeValidInput({ rawError: 0, scale: 100 }));
  assert.equal(isGameResult({ ...perfect, isPerfect: false }), false);

  const imperfect = createGameResult(makeValidInput({ rawError: 1, scale: 100 }));
  assert.equal(isGameResult({ ...imperfect, isPerfect: true }), false);
});

test('RESULT-25: handles deeply frozen inputs without throwing', () => {
  const nestedMeta = Object.freeze({
    tags: Object.freeze(['a', 'b']),
    nested: Object.freeze({ flag: true }),
  });
  const frozenInput = Object.freeze(makeValidInput({ meta: nestedMeta }));
  const result = createGameResult(frozenInput);

  assert.equal(isGameResult(result), true);
  assert.deepEqual(result.meta, { tags: ['a', 'b'], nested: { flag: true } });
});

test('RESULT-26: isolates returned GameResult from caller metadata mutations', () => {
  const callerMeta = {
    tags: ['initial'],
    nested: { count: 1 },
  };
  const result = createGameResult(makeValidInput({ meta: callerMeta }));

  callerMeta.tags.push('mutated');
  callerMeta.nested.count = 999;
  callerMeta.added = true;

  assert.deepEqual(result.meta, {
    tags: ['initial'],
    nested: { count: 1 },
  });

  result.meta.tags.push('from-result');
  assert.deepEqual(callerMeta.tags, ['initial', 'mutated']);
});

test('RESULT-27: supports clean JSON serialization round-trip', () => {
  const original = createGameResult(makeValidInput());
  const roundTripped = JSON.parse(JSON.stringify(original));

  assert.equal(isGameResult(roundTripped), true);
  assert.deepEqual(roundTripped, original);

  const withoutOptionals = createGameResult(
    makeValidInput({ seed: undefined, meta: undefined }),
  );
  const roundTrippedMinimal = JSON.parse(JSON.stringify(withoutOptionals));
  assert.equal(isGameResult(roundTrippedMinimal), true);
  assert.deepEqual(roundTrippedMinimal, withoutOptionals);
});

test('RESULT-28: isGameResult returns false without throwing on arbitrary malformed primitives and objects', () => {
  const malformed = [
    undefined,
    null,
    42,
    'completed',
    true,
    [],
    new Date(),
    () => {},
    Symbol('x'),
    { status: 'completed', rawError: 0, scale: 0, normalizedError: 0, score: 100, isPerfect: true },
  ];
  for (const item of malformed) {
    assert.equal(isGameResult(item), false);
  }
});

test('RESULT-29: BUG-P3-02 — accepts omitted status property and explicit completed status', () => {
  const omitted = makeValidInput();
  assert.equal(Object.hasOwn(omitted, 'status'), false);
  const fromOmitted = createGameResult(omitted);
  assert.equal(fromOmitted.status, 'completed');
  assert.equal(isGameResult(fromOmitted), true);

  const explicit = createGameResult(makeValidInput({ status: 'completed' }));
  assert.equal(explicit.status, 'completed');
  assert.equal(isGameResult(explicit), true);
});

test('RESULT-30: BUG-P3-02 — rejects explicitly supplied status: undefined and status: null', () => {
  const withUndefined = makeValidInput({ status: undefined });
  assert.equal(Object.hasOwn(withUndefined, 'status'), true);
  assert.throws(() => createGameResult(withUndefined), TypeError);

  const withNull = makeValidInput({ status: null });
  assert.equal(Object.hasOwn(withNull, 'status'), true);
  assert.throws(() => createGameResult(withNull), TypeError);
});

test('RESULT-31: BUG-P3-02 — rejects invalid status strings and non-own status properties', () => {
  for (const badStatus of ['', 'COMPLETED', 'done', 'pending', 'cancelled', 'playing']) {
    assert.throws(() => createGameResult(makeValidInput({ status: badStatus })), RangeError);
  }

  const valid = createGameResult(makeValidInput());
  assert.equal(isGameResult({ ...valid, status: null }), false);
  assert.equal(isGameResult({ ...valid, status: 'playing' }), false);

  const inheritedStatusProto = { status: 'completed' };
  const inheritedStatusObj = Object.assign(Object.create(inheritedStatusProto), valid);
  delete inheritedStatusObj.status;
  assert.equal(isGameResult(inheritedStatusObj), false);
});

test('RESULT-32: BUG-P3-03 — preserves __proto__ own property in meta without prototype pollution', () => {
  const parsedMeta = JSON.parse('{"__proto__":{"polluted":true},"normal":"ok"}');
  const result = createGameResult(makeValidInput({ meta: parsedMeta }));

  assert.equal(Object.getPrototypeOf(result.meta), Object.prototype);
  assert.equal(Object.hasOwn(result.meta, '__proto__'), true);
  assert.deepEqual(Object.getOwnPropertyDescriptor(result.meta, '__proto__')?.value, {
    polluted: true,
  });
  assert.equal(result.meta.polluted, undefined);
  assert.equal(({}).polluted, undefined);
  assert.equal(result.meta.normal, 'ok');
  assert.equal(isGameResult(result), true);

  const roundTripped = JSON.parse(JSON.stringify(result));
  assert.deepEqual(roundTripped, result);
  assert.equal(Object.hasOwn(roundTripped.meta, '__proto__'), true);
});

test('RESULT-33: BUG-P3-03 — preserves special own property names across nested objects and arrays', () => {
  const specialMeta = JSON.parse(
    '{"constructor":{"name":"custom"},"toString":"safe","valueOf":42,"hasOwnProperty":false,"items":[{"__proto__":{"nested":1}}]}',
  );
  const result = createGameResult(makeValidInput({ meta: specialMeta }));

  assert.equal(Object.hasOwn(result.meta, 'constructor'), true);
  assert.equal(Object.hasOwn(result.meta, 'toString'), true);
  assert.equal(Object.hasOwn(result.meta, 'valueOf'), true);
  assert.equal(Object.hasOwn(result.meta, 'hasOwnProperty'), true);
  assert.equal(Object.hasOwn(result.meta.items[0], '__proto__'), true);
  assert.deepEqual(
    Object.getOwnPropertyDescriptor(result.meta.items[0], '__proto__')?.value,
    { nested: 1 },
  );

  const roundTripped = JSON.parse(JSON.stringify(result));
  assert.deepEqual(roundTripped, result);
  assert.equal(isGameResult(roundTripped), true);
});

test('RESULT-34: BUG-P3-03 — prevents shared mutable references and caller mutation under special keys', () => {
  const innerProtoValue = { tags: ['alpha'], count: 1 };
  const callerMeta = {};
  Object.defineProperty(callerMeta, '__proto__', {
    value: innerProtoValue,
    writable: true,
    enumerable: true,
    configurable: true,
  });

  const result = createGameResult(makeValidInput({ meta: callerMeta }));
  innerProtoValue.tags.push('caller-mutated');
  innerProtoValue.count = 99;

  const clonedProtoValue = Object.getOwnPropertyDescriptor(result.meta, '__proto__')?.value;
  assert.deepEqual(clonedProtoValue, { tags: ['alpha'], count: 1 });

  clonedProtoValue.tags.push('result-mutated');
  assert.deepEqual(innerProtoValue.tags, ['alpha', 'caller-mutated']);
});

test('RESULT-35: BUG-P3-03 — clones null-prototype metadata into standard plain objects', () => {
  const nullProtoMeta = Object.create(null);
  nullProtoMeta.attempt = 2;
  Object.defineProperty(nullProtoMeta, '__proto__', {
    value: null,
    writable: true,
    enumerable: true,
    configurable: true,
  });

  const result = createGameResult(makeValidInput({ meta: nullProtoMeta }));
  assert.equal(Object.getPrototypeOf(result.meta), Object.prototype);
  assert.equal(Object.hasOwn(result.meta, '__proto__'), true);
  assert.equal(Object.getOwnPropertyDescriptor(result.meta, '__proto__')?.value, null);
  assert.equal(result.meta.attempt, 2);
  assert.equal(typeof result.meta.hasOwnProperty, 'function');
  assert.deepEqual(JSON.parse(JSON.stringify(result)), result);
});

test('RESULT-36: BUG-P3-03 — rejects cyclic references and unsupported values under special keys', () => {
  const cyclic = {};
  Object.defineProperty(cyclic, '__proto__', {
    value: cyclic,
    writable: true,
    enumerable: true,
    configurable: true,
  });
  assert.throws(() => createGameResult(makeValidInput({ meta: cyclic })), TypeError);

  const unsupported = {};
  Object.defineProperty(unsupported, '__proto__', {
    value: { badFn: () => 1 },
    writable: true,
    enumerable: true,
    configurable: true,
  });
  assert.throws(() => createGameResult(makeValidInput({ meta: unsupported })), TypeError);

  const badNum = {};
  Object.defineProperty(badNum, 'constructor', {
    value: { bad: Number.NaN },
    writable: true,
    enumerable: true,
    configurable: true,
  });
  assert.throws(() => createGameResult(makeValidInput({ meta: badNum })), RangeError);
});

test('RESULT-37: BUG-P3-03 — isGameResult validates JSON-parsed metadata containing __proto__', () => {
  const base = createGameResult(
    makeValidInput({
      meta: JSON.parse('{"__proto__":{"tier":"gold"},"scores":[1,2,3]}'),
    }),
  );
  const serialized = JSON.stringify(base);
  const parsed = JSON.parse(serialized);

  assert.equal(isGameResult(parsed), true);
  assert.equal(Object.hasOwn(parsed.meta, '__proto__'), true);
});
