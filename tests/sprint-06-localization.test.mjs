import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getDictionary } from '../src/i18n/index.ts';
import { listGames } from '../src/games/registry.ts';
import { formatScore } from '../src/core/scoring/ScoreFormatter.ts';

const EXPECTED_GAME_TITLES = Object.freeze({
  'perfect-circle': { vi: 'Vẽ vòng tròn', en: 'Perfect Circle' },
  'find-center': { vi: 'Tìm tâm', en: 'Find the Center' },
  'perfect-second': { vi: 'Đếm 10 giây', en: '10-Second Timer' },
  'split-in-half': { vi: 'Chia đôi hình', en: 'Split in Half' },
  'perfect-line': { vi: 'Vẽ đường thẳng', en: 'Perfect Line' },
  'perfect-angle': { vi: 'Ước lượng góc', en: 'Perfect Angle' },
  'invisible-ball': { vi: 'Quả bóng vô hình', en: 'Invisible Ball' },
  'perfect-fill': { vi: 'Đổ đầy chính xác', en: 'Perfect Fill' },
  'color-match': { vi: 'Pha màu', en: 'Color Match' },
  'same-size': { vi: 'Ghi nhớ kích thước', en: 'Same Size' },
});

test('Sprint 06 localization: all 10 games have expected VI and EN titles and distinct SEO copy', () => {
  const vi = getDictionary('vi');
  const en = getDictionary('en');
  const games = listGames();

  assert.equal(games.length, 10, 'Expected 10 registered games');

  for (const game of games) {
    const expected = EXPECTED_GAME_TITLES[game.slug];
    assert.ok(expected, `Missing expected title mapping for ${game.slug}`);

    const viGame = vi.games[game.slug];
    const enGame = en.games[game.slug];
    assert.ok(viGame, `Missing VI translation for ${game.slug}`);
    assert.ok(enGame, `Missing EN translation for ${game.slug}`);

    assert.equal(viGame.title, expected.vi);
    assert.equal(enGame.title, expected.en);
    assert.notEqual(viGame.seoTitle, enGame.seoTitle, `seoTitle should differ for ${game.slug}`);
    assert.notEqual(
      viGame.seoDescription,
      enGame.seoDescription,
      `seoDescription should differ for ${game.slug}`,
    );
    assert.ok(viGame.instructions.length > 0, `VI instructions missing for ${game.slug}`);
    assert.ok(enGame.instructions.length > 0, `EN instructions missing for ${game.slug}`);
  }
});

test('Sprint 06 localization: navigation, shell, records, and share strings match expected VI/EN translations', () => {
  const vi = getDictionary('vi');
  const en = getDictionary('en');

  assert.equal(vi.nav.home, 'Trang chủ');
  assert.equal(en.nav.home, 'Home');
  assert.equal(vi.nav.records, 'Kỷ lục');
  assert.equal(en.nav.records, 'Records');
  assert.equal(vi.nav.about, 'Giới thiệu');
  assert.equal(en.nav.about, 'About');

  assert.equal(vi.gameShell.cancelRound, 'Hủy lượt');
  assert.equal(en.gameShell.cancelRound, 'Cancel round');
  assert.equal(vi.gameShell.playAgain, 'Chơi lại');
  assert.equal(en.gameShell.playAgain, 'Play again');
  assert.equal(vi.gameShell.newRecord, 'Kỷ lục mới!');
  assert.equal(en.gameShell.newRecord, 'New personal best!');

  assert.equal(vi.records.title, 'Kỷ lục cá nhân');
  assert.equal(en.records.title, 'Personal records');
  assert.equal(vi.records.attemptsCount(3), '3 lượt gần nhất');
  assert.equal(en.records.attemptsCount(3), '3 recent attempts');

  assert.equal(vi.share.achieved('99,50%'), 'Tôi đạt 99,50%!');
  assert.equal(en.share.achieved('99.50%'), 'I scored 99.50%!');

  // Score formatting uses comma for vi and dot for en
  assert.equal(formatScore(99.5, 0.5, { locale: 'vi' }), '99,50%');
  assert.equal(formatScore(99.5, 0.5, { locale: 'en' }), '99.50%');
});

test('Sprint 06 localization: ColorMatchGame and FindCenterGame localize activeStatusLabel', () => {
  const colorMatchSrc = fs.readFileSync(
    path.resolve('src/app/(vi)/vi/color-match/ColorMatchGame.tsx'),
    'utf8',
  );
  assert.ok(
    colorMatchSrc.includes("isEn ? 'Mixing RGB' : 'Pha RGB'"),
    'ColorMatchGame activeStatusLabel must be localized',
  );

  const findCenterSrc = fs.readFileSync(
    path.resolve('src/app/(vi)/vi/find-center/FindCenterGame.tsx'),
    'utf8',
  );
  assert.ok(
    findCenterSrc.includes("? '1 tap'") && findCenterSrc.includes(": '1 chạm'"),
    'FindCenterGame activeStatusLabel must be localized',
  );
});
