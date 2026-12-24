import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeJsStringEscapes,
  detectEagerGameLoading,
} from '../scripts/audit-static-lib.mjs';

test('AUDIT-01: decodeJsStringEscapes decodes hex and unicode escapes produced by SWC/Terser', () => {
  const minifiedFindCenter =
    'return"Ch\\u1ec9 l\\u1ec7ch 1 \\u0111\\u01a1n v\\u1ecb l\\xean tr\\xean!";';
  const decoded = decodeJsStringEscapes(minifiedFindCenter);
  assert.equal(decoded, 'return"Chỉ lệch 1 đơn vị lên trên!";');

  const latin1Escaped = 'return"B\\u1ea1n \\u0111\\xe3 t\\xecm \\u0111\\xfang t\\xe2m tuy\\u1ec7t \\u0111\\u1ed1i!";';
  assert.equal(
    decodeJsStringEscapes(latin1Escaped),
    'return"Bạn đã tìm đúng tâm tuyệt đối!";',
  );
});

test('AUDIT-02: detectEagerGameLoading catches Terser-escaped game payloads even in non-/vi/ shared chunks', () => {
  const chunkTexts = new Map([
    ['/_next/static/chunks/main.js', 'console.log("Almost100 home");'],
    [
      '/_next/static/chunks/138-abc.js',
      'function f(){return"B\\u1ea1n \\u0111\\xe3 t\\xecm \\u0111\\xfang t\\xe2m tuy\\u1ec7t \\u0111\\u1ed1i!"}',
    ],
  ]);

  const result = detectEagerGameLoading({
    homeJsPaths: [
      '/_next/static/chunks/main.js',
      '/_next/static/chunks/138-abc.js',
    ],
    gameRouteJsPaths: ['/_next/static/chunks/app/vi/find-center/page-123.js'],
    readChunkText: (p) => chunkTexts.get(p) ?? null,
  });

  assert.equal(result.pass, false);
  assert.equal(result.eagerControllerHits.length, 1);
  assert.equal(result.eagerControllerHits[0].gameId, 'find-center');
  assert.equal(result.eagerControllerHits[0].script, '_next/static/chunks/138-abc.js');
});

test('AUDIT-03: detectEagerGameLoading catches eager game route scripts and passes when home is clean', () => {
  const cleanResult = detectEagerGameLoading({
    homeJsPaths: ['/_next/static/chunks/app/page-123.js'],
    gameRouteJsPaths: ['/_next/static/chunks/app/vi/perfect-circle/page-456.js'],
    readChunkText: () => 'console.log("clean home shell");',
  });
  assert.equal(cleanResult.pass, true);
  assert.equal(cleanResult.eagerGameChunksOnHome.length, 0);
  assert.equal(cleanResult.eagerControllerHits.length, 0);

  const routeLeakResult = detectEagerGameLoading({
    homeJsPaths: [
      '/_next/static/chunks/app/page-123.js',
      '/_next/static/chunks/app/vi/perfect-circle/page-456.js',
    ],
    gameRouteJsPaths: ['/_next/static/chunks/app/vi/perfect-circle/page-456.js'],
    readChunkText: () => '',
  });
  assert.equal(routeLeakResult.pass, false);
  assert.deepEqual(routeLeakResult.eagerGameChunksOnHome, [
    '/_next/static/chunks/app/vi/perfect-circle/page-456.js',
  ]);
});
