import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildResultAnimationKey,
  resolveResultAnimationTier,
} from '../src/components/game/resultAnimations.ts';
import {
  buildFindCenterChallengePath,
  buildFindCenterChallengeUrl,
  generateFindCenterChallenge,
  parseFindCenterChallengeQuery,
} from '../src/games/find-center/index.ts';
import {
  buildTimingChartModel,
  getPerfectSecondFeedback,
  selectTimingChartRangeMs,
} from '../src/games/perfect-second/index.ts';
import {
  RESULT_CARD_SIZE,
  computeResultCardLayout,
  wrapCardText,
} from '../src/lib/resultCardLayout.ts';
import {
  buildShareableGameUrl,
  buildSharedResultText,
  isLocalOrPrivateHostname,
  isShareablePublicOrigin,
} from '../src/lib/shareResult.ts';

test('S01-CHART-01: exact timing sits at center 0.5', () => {
  const model = buildTimingChartModel(0);
  assert.equal(model.direction, 'exact');
  assert.equal(model.isExact, true);
  assert.equal(model.normalizedPosition, 0.5);
  assert.equal(model.ticks.length, 5);
  assert.equal(model.ticks[2].label, '0');
});

test('S01-CHART-02: early timing sits left, late timing sits right', () => {
  const early = buildTimingChartModel(-37);
  const late = buildTimingChartModel(37);
  assert.equal(early.direction, 'early');
  assert.ok(early.normalizedPosition < 0.5);
  assert.equal(late.direction, 'late');
  assert.ok(late.normalizedPosition > 0.5);
  assert.equal(early.rangeMs, late.rangeMs);
  assert.equal(early.rangeMs, 50);
  // Symmetrical offset around center
  assert.ok(
    Math.abs(early.normalizedPosition + late.normalizedPosition - 1) < 1e-9,
  );
});

test('S01-CHART-03: handles extremely small and extremely large errors safely', () => {
  const tiny = buildTimingChartModel(0.005);
  assert.equal(tiny.isTinyError, true);
  assert.equal(tiny.rangeMs, 10);
  assert.ok(tiny.normalizedPosition > 0.5 && tiny.normalizedPosition < 0.51);
  assert.match(tiny.ariaLabel, /dưới 0,01 ms/);

  const huge = buildTimingChartModel(14200);
  assert.equal(huge.rangeMs, 15000);
  assert.ok(huge.normalizedPosition > 0.5 && huge.normalizedPosition <= 1);
  assert.equal(selectTimingChartRangeMs(14200), 15000);
});

test('S01-CHART-04: normalizes -0 deltaMs to exact 0', () => {
  const model = buildTimingChartModel(-0);
  assert.equal(Object.is(model.deltaMs, -0), false);
  assert.equal(model.isExact, true);
  assert.equal(model.normalizedPosition, 0.5);
});

test('S01-ANIM-01: resolveResultAnimationTier strictly enforces rawError === 0 for perfect', () => {
  assert.equal(
    resolveResultAnimationTier(
      { isPerfect: true, rawError: 0, score: 100 },
      '100,00%',
      { reason: 'improved' },
    ),
    'perfect',
  );
  // Even if isPerfect flag were mistakenly true, rawError > 0 must NOT trigger perfect
  assert.notEqual(
    resolveResultAnimationTier(
      { isPerfect: true, rawError: 0.01, score: 99.9999 },
      '99,99%',
      { reason: 'improved' },
    ),
    'perfect',
  );
  assert.equal(
    resolveResultAnimationTier(
      { isPerfect: false, rawError: 0.5, score: 99.995 },
      '99,99%',
      { reason: 'improved' },
    ),
    'near-perfect',
  );
  assert.equal(
    resolveResultAnimationTier(
      { isPerfect: false, rawError: 150, score: 98.5 },
      '98,50%',
      { reason: 'improved' },
    ),
    'personal-best',
  );
  assert.equal(
    resolveResultAnimationTier(
      { isPerfect: false, rawError: 80, score: 99.2 },
      '99,20%',
      { reason: 'not-improved' },
    ),
    'high-score',
  );
  assert.equal(
    resolveResultAnimationTier(
      { isPerfect: false, rawError: 500, score: 95 },
      '95,00%',
      { reason: 'not-improved' },
    ),
    'normal',
  );
});

test('S01-ANIM-02: buildResultAnimationKey is stable for same result', () => {
  const r = { gameId: 'perfect-second', playedAt: 1700000000000, rawError: 12, score: 99.88 };
  assert.equal(buildResultAnimationKey(r), buildResultAnimationKey({ ...r }));
});

test('S01-FB-01: G03 feedback below 90% is directional and encouraging', () => {
  const early = getPerfectSecondFeedback(1500, -1500);
  const late = getPerfectSecondFeedback(1500, 1500);
  assert.match(early, /sớm/);
  assert.match(late, /muộn/);
  assert.notEqual(early, late);
});

test('S01-SHARE-01: rejects localhost, private LAN, credentials, and file URLs', () => {
  assert.equal(isLocalOrPrivateHostname('localhost'), true);
  assert.equal(isLocalOrPrivateHostname('127.0.0.1'), true);
  assert.equal(isLocalOrPrivateHostname('192.168.1.10'), true);
  assert.equal(isLocalOrPrivateHostname('10.0.0.5'), true);
  assert.equal(isLocalOrPrivateHostname('172.16.0.1'), true);
  assert.equal(isLocalOrPrivateHostname('::1'), true);
  assert.equal(isLocalOrPrivateHostname('example.com'), false);

  assert.equal(isShareablePublicOrigin('http://localhost:3000'), false);
  assert.equal(isShareablePublicOrigin('http://127.0.0.1:4173'), false);
  assert.equal(isShareablePublicOrigin('https://user:pass@example.com'), false);
  assert.equal(isShareablePublicOrigin('file:///Users/test/index.html'), false);
  assert.equal(isShareablePublicOrigin('https://example.com'), true);

  assert.equal(
    buildShareableGameUrl('http://localhost:3000', '/vi/perfect-second/'),
    null,
  );
  assert.equal(
    buildShareableGameUrl('https://example.com', '/vi/perfect-second/'),
    'https://example.com/vi/perfect-second/',
  );
});

test('S01-SHARE-02: buildSharedResultText omits unsafe URL and formats Vietnamese text', () => {
  const localText = buildSharedResultText({
    gameTitle: 'Đếm 10 giây',
    formattedScore: '99,97%',
    deviationLine: 'Chỉ chậm 3 ms.',
    shareUrl: 'http://localhost:3000/vi/perfect-second/',
  });
  assert.match(localText, /Almost100 — Đếm 10 giây/);
  assert.match(localText, /99,97%/);
  assert.match(localText, /Chỉ chậm 3 ms\./);
  assert.doesNotMatch(localText, /localhost/);

  const publicText = buildSharedResultText({
    gameTitle: 'Đếm 10 giây',
    formattedScore: '99,97%',
    deviationLine: 'Chỉ chậm 3 ms.',
    shareUrl: 'https://example.com/vi/perfect-second/',
  });
  assert.match(publicText, /https:\/\/example\.com\/vi\/perfect-second\//);
});

test('S01-CARD-01: card layout is 1080x1080 and wraps overflowing Vietnamese text', () => {
  const layout = computeResultCardLayout();
  assert.equal(layout.width, RESULT_CARD_SIZE);
  assert.equal(layout.height, 1080);
  assert.ok(layout.cardWidth > 0 && layout.maxTextWidth > 0);

  const measure = (s) => s.length * 10;
  const wrapped = wrapCardText(
    'Bạn dừng hơi muộn một chút ở lượt thử thách này hãy thử lại nhé',
    160,
    measure,
    2,
  );
  assert.equal(wrapped.length, 2);
  assert.ok(wrapped[1].endsWith('…'));
});

test('S01-CHALLENGE-01: parses valid challenge link and rejects malformed/unsupported ones', () => {
  assert.deepEqual(parseFindCenterChallengeQuery(''), { status: 'none' });
  assert.deepEqual(parseFindCenterChallengeQuery('?foo=bar'), { status: 'none' });
  assert.deepEqual(parseFindCenterChallengeQuery('?v=1&seed=4281'), {
    status: 'valid',
    version: '1',
    seed: '4281',
  });
  assert.equal(parseFindCenterChallengeQuery('?v=2&seed=4281').status, 'invalid');
  assert.equal(parseFindCenterChallengeQuery('?v=1&v=1&seed=4281').status, 'invalid');
  assert.equal(parseFindCenterChallengeQuery('?v=1&seed=a&seed=b').status, 'invalid');
  assert.equal(parseFindCenterChallengeQuery('?v=1&seed=').status, 'invalid');
  assert.equal(
    parseFindCenterChallengeQuery(`?v=1&seed=${'a'.repeat(33)}`).status,
    'invalid',
  );
  assert.equal(parseFindCenterChallengeQuery('?v=1&seed=bad!seed').status, 'invalid');
});

test('S01-CHALLENGE-02: deterministic generation and safe URL building without coordinates', () => {
  const c1 = generateFindCenterChallenge('4281');
  const c2 = generateFindCenterChallenge('4281');
  assert.deepEqual(c1, c2);
  assert.equal(Number.isInteger(c1.centerX), true);
  assert.equal(Number.isInteger(c1.centerY), true);
  assert.equal(Number.isInteger(c1.radius), true);

  const path = buildFindCenterChallengePath('4281');
  assert.equal(path, '/vi/find-center/?v=1&seed=4281');
  assert.doesNotMatch(path, /centerX|centerY|radius/);

  assert.equal(buildFindCenterChallengeUrl('http://localhost:3000', '4281'), null);
  assert.equal(
    buildFindCenterChallengeUrl('https://example.com', '4281'),
    'https://example.com/vi/find-center/?v=1&seed=4281',
  );
});

test('S01-03: hardened hostname validation rejects trailing dots, IPv6 mapped, local TLDs, single-label', () => {
  assert.equal(isLocalOrPrivateHostname('localhost.'), true);
  assert.equal(isLocalOrPrivateHostname('sub.localhost.'), true);
  assert.equal(isLocalOrPrivateHostname('myhost.local'), true);
  assert.equal(isLocalOrPrivateHostname('app.internal'), true);
  assert.equal(isLocalOrPrivateHostname('router.lan'), true);
  assert.equal(isLocalOrPrivateHostname('nas.home.arpa'), true);
  assert.equal(isLocalOrPrivateHostname('intranet'), true);
  assert.equal(isLocalOrPrivateHostname('169.254.1.1'), true);
  assert.equal(isLocalOrPrivateHostname('100.64.0.1'), true);
  assert.equal(isLocalOrPrivateHostname('[::1]'), true);
  assert.equal(isLocalOrPrivateHostname('::'), true);
  assert.equal(isLocalOrPrivateHostname('[fe80::1]'), true);
  assert.equal(isLocalOrPrivateHostname('[fd12:3456::1]'), true);
  assert.equal(isLocalOrPrivateHostname('::ffff:127.0.0.1'), true);
  assert.equal(isLocalOrPrivateHostname('::ffff:192.168.1.5'), true);
  assert.equal(isLocalOrPrivateHostname('::ffff:10.0.0.1'), true);
  assert.equal(isLocalOrPrivateHostname('::ffff:7f00:1'), true);
  assert.equal(isLocalOrPrivateHostname('::ffff:8.8.8.8'), false);
  assert.equal(isLocalOrPrivateHostname('almost100.example.com'), false);
  assert.equal(isShareablePublicOrigin('http://localhost.:3000'), false);
  assert.equal(isShareablePublicOrigin('http://[::1]:3000'), false);
  assert.equal(isShareablePublicOrigin('https://user:pass@almost100.example.com'), false);
  assert.equal(isShareablePublicOrigin('javascript:alert(1)'), false);
  assert.equal(isShareablePublicOrigin('data:text/html,hi'), false);
});
