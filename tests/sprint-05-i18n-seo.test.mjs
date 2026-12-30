import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  detectLocaleFromPath,
  getDictionary,
  getLocalizedAboutPath,
  getLocalizedGamePath,
  getLocalizedHomePath,
  getLocalizedPath,
  getLocalizedRecordsPath,
  isSupportedLocale,
} from '../src/i18n/index.ts';
import {
  formatMilliseconds,
  formatPercentError,
  formatScore,
  formatSeconds,
  formatTimeDeviation,
} from '../src/core/scoring/ScoreFormatter.ts';
import { buildSharedResultText } from '../src/lib/shareResult.ts';
import { listGames } from '../src/games/registry.ts';
import { buildGameJsonLd, buildGameMetadata, buildRecordsMetadata } from '../src/lib/seo.ts';
import sitemap from '../src/app/sitemap.ts';
import robots from '../src/app/robots.ts';

test('I18N-01: all 10 games have complete VI and EN translations and SEO metadata', () => {
  const games = listGames();
  assert.equal(games.length, 10);
  const vi = getDictionary('vi');
  const en = getDictionary('en');

  assert.equal(DEFAULT_LOCALE, 'vi');
  assert.deepEqual(SUPPORTED_LOCALES, ['vi', 'en']);
  assert.equal(isSupportedLocale('vi'), true);
  assert.equal(isSupportedLocale('en'), true);
  assert.equal(isSupportedLocale('fr'), false);

  for (const game of games) {
    const viGame = vi.games[game.id];
    const enGame = en.games[game.id];
    assert.ok(viGame, `Missing VI translation for ${game.id}`);
    assert.ok(enGame, `Missing EN translation for ${game.id}`);
    assert.ok(viGame.title.length > 0);
    assert.ok(enGame.title.length > 0);
    assert.ok(viGame.seoTitle.length > 0);
    assert.ok(enGame.seoTitle.length > 0);
    assert.ok(viGame.seoDescription.length > 0);
    assert.ok(enGame.seoDescription.length > 0);
    assert.ok(viGame.instructions.length >= 2);
    assert.ok(enGame.instructions.length >= 2);
    assert.ok(viGame.scoringExamples.length >= 1);
    assert.ok(enGame.scoringExamples.length >= 1);
    assert.ok(viGame.deviceLimits.length >= 1);
    assert.ok(enGame.deviceLimits.length >= 1);
    assert.ok(viGame.relatedGameIds.length >= 2);
    assert.ok(enGame.relatedGameIds.length >= 2);
  }
});

test('I18N-02: route localization preserves canonical Vietnamese homepage and maps equivalents', () => {
  assert.equal(detectLocaleFromPath('/'), 'vi');
  assert.equal(detectLocaleFromPath('/vi/perfect-circle/'), 'vi');
  assert.equal(detectLocaleFromPath('/en/'), 'en');
  assert.equal(detectLocaleFromPath('/en/perfect-circle/'), 'en');

  assert.equal(getLocalizedHomePath('vi'), '/');
  assert.equal(getLocalizedHomePath('en'), '/en/');
  assert.equal(getLocalizedAboutPath('vi'), '/vi/about/');
  assert.equal(getLocalizedAboutPath('en'), '/en/about/');
  assert.equal(getLocalizedRecordsPath('vi'), '/vi/best/');
  assert.equal(getLocalizedRecordsPath('en'), '/en/best/');
  assert.equal(getLocalizedGamePath('find-center', 'vi'), '/vi/find-center/');
  assert.equal(getLocalizedGamePath('find-center', 'en'), '/en/find-center/');

  assert.equal(getLocalizedPath('/', 'en'), '/en/');
  assert.equal(getLocalizedPath('/en/', 'vi'), '/');
  assert.equal(getLocalizedPath('/vi/perfect-second/', 'en'), '/en/perfect-second/');
  assert.equal(getLocalizedPath('/en/perfect-second/', 'vi'), '/vi/perfect-second/');
  assert.equal(getLocalizedPath('/vi/best/', 'en'), '/en/best/');
  assert.equal(getLocalizedPath('/en/about/', 'vi'), '/vi/about/');
});

test('I18N-03: ScoreFormatter supports vi-VN and en-US while keeping exact 0 invariant', () => {
  assert.equal(formatScore(100, 0, { locale: 'vi' }), '100,00%');
  assert.equal(formatScore(100, 0, { locale: 'en' }), '100.00%');
  assert.equal(formatScore(99.999, 0.1, { locale: 'vi' }), '99,99%');
  assert.equal(formatScore(99.999, 0.1, { locale: 'en' }), '99.99%');
  assert.equal(formatPercentError(0.001, 'vi'), '< 0,01%');
  assert.equal(formatPercentError(0.001, 'en'), '< 0.01%');
  assert.equal(formatMilliseconds(12.34, 'vi'), '12,34 ms');
  assert.equal(formatMilliseconds(12.34, 'en'), '12.34 ms');
  assert.equal(formatSeconds(10.0, 0.1, 'vi'), '≈ 10,000 s');
  assert.equal(formatSeconds(10.0, 0.1, 'en'), '≈ 10.000 s');
  assert.equal(formatTimeDeviation(-37, 'vi'), 'Sớm 37 ms');
  assert.equal(formatTimeDeviation(-37, 'en'), 'Early 37 ms');
  assert.equal(formatTimeDeviation(0, 'vi'), 'Chính xác 10 giây.');
  assert.equal(formatTimeDeviation(0, 'en'), 'Exactly 10 seconds.');
});

test('I18N-04: share text is localized and blocks localhost URLs', () => {
  const viText = buildSharedResultText({
    gameTitle: 'Đếm 10 giây',
    formattedScore: '99,63%',
    deviationLine: 'Muộn 37 ms',
    shareUrl: 'http://localhost:3000/vi/perfect-second/',
    locale: 'vi',
  });
  assert.match(viText, /Tôi đạt 99,63%!/);
  assert.doesNotMatch(viText, /localhost/);

  const enText = buildSharedResultText({
    gameTitle: '10-Second Timer',
    formattedScore: '99.63%',
    deviationLine: 'Late 37 ms',
    shareUrl: 'https://almost100.example.test/en/perfect-second/',
    locale: 'en',
  });
  assert.match(enText, /I scored 99\.63%!/);
  assert.match(enText, /Can you be more accurate than me\?/);
  assert.match(enText, /https:\/\/almost100\.example\.test\/en\/perfect-second\//);
});

test('SEO-01: metadata, sitemap, and robots respect configured origin and exclude records', () => {
  const prevPublic = process.env.NEXT_PUBLIC_SITE_ORIGIN;
  const prevSite = process.env.SITE_ORIGIN;
  try {
    delete process.env.NEXT_PUBLIC_SITE_ORIGIN;
    delete process.env.SITE_ORIGIN;
    assert.equal(sitemap().length, 0);
    assert.equal(robots().sitemap, undefined);

    process.env.NEXT_PUBLIC_SITE_ORIGIN = 'http://localhost:4173';
    assert.equal(sitemap().length, 0);
    assert.equal(robots().sitemap, undefined);

    process.env.NEXT_PUBLIC_SITE_ORIGIN = 'https://almost100.example.test';
    const entries = sitemap();
    // 2 homes + 2 abouts + 20 game pages = 24 indexable URLs
    assert.equal(entries.length, 24);
    assert.ok(!entries.some((e) => e.url.includes('/best/')));
    assert.ok(!entries.some((e) => e.url.includes('localhost')));
    assert.equal(robots().sitemap, 'https://almost100.example.test/sitemap.xml');

    const meta = buildGameMetadata('perfect-circle', 'en');
    assert.equal(
      meta.alternates?.canonical,
      'https://almost100.example.test/en/perfect-circle/',
    );
    const langs = meta.alternates?.languages;
    assert.equal(langs.vi, 'https://almost100.example.test/vi/perfect-circle/');
    assert.equal(langs.en, 'https://almost100.example.test/en/perfect-circle/');

    const recordsMeta = buildRecordsMetadata('en');
    assert.deepEqual(recordsMeta.robots, { index: false, follow: false });

    const jsonLd = buildGameJsonLd('perfect-circle', 'en');
    assert.ok(Array.isArray(jsonLd) && jsonLd.length === 2);
  } finally {
    if (prevPublic === undefined) delete process.env.NEXT_PUBLIC_SITE_ORIGIN;
    else process.env.NEXT_PUBLIC_SITE_ORIGIN = prevPublic;
    if (prevSite === undefined) delete process.env.SITE_ORIGIN;
    else process.env.SITE_ORIGIN = prevSite;
  }
});
