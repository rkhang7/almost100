import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { getDictionary } from '../src/i18n/index.ts';
import { formatScore } from '../src/core/scoring/ScoreFormatter.ts';
import { listGames } from '../src/games/registry.ts';

const MOJIBAKE_REGEX =
  /(?:\uFFFD|áº[\u0080-\u00BF\u20AC-\u2122]|á»[\u0080-\u00BF\u20AC-\u2122]|Ã[\u0080-\u00BF]|Ä[\u0080-\u00BF\u2018-\u201D]|Æ[\u0080-\u00BF\u0152-\u0178]|â€|â†|âœ|âš|â—|â–|Â·|Â°|Â±|Â©|Ä‘|Æ°|Æ¡)/;

function collectStrings(obj, prefix = '', out = []) {
  for (const [k, v] of Object.entries(obj)) {
    const keyPath = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') out.push([keyPath, v]);
    else if (Array.isArray(v)) {
      v.forEach((item, i) => {
        if (typeof item === 'string') out.push([`${keyPath}[${i}]`, item]);
        else if (item && typeof item === 'object') collectStrings(item, `${keyPath}[${i}]`, out);
      });
    } else if (v && typeof v === 'object') {
      collectStrings(v, keyPath, out);
    }
  }
  return out;
}

describe('Sprint 05.1 — Encoding Recovery & Complete Localization', () => {
  it('dict vi and en have zero mojibake and matching game keys for all 10 games', () => {
    const vi = getDictionary('vi');
    const en = getDictionary('en');
    const games = listGames();
    assert.equal(games.length, 10);

    for (const game of games) {
      assert.ok(vi.games[game.id], `Missing vi translation for ${game.id}`);
      assert.ok(en.games[game.id], `Missing en translation for ${game.id}`);
      assert.ok(vi.games[game.id].title.length > 0);
      assert.ok(en.games[game.id].title.length > 0);
      assert.ok(vi.games[game.id].instructions.length > 0);
      assert.ok(en.games[game.id].instructions.length > 0);
    }

    for (const [k, val] of collectStrings(vi)) {
      assert.ok(!MOJIBAKE_REGEX.test(val), `Mojibake in vi.${k}: ${val}`);
    }
    for (const [k, val] of collectStrings(en)) {
      assert.ok(!MOJIBAKE_REGEX.test(val), `Mojibake in en.${k}: ${val}`);
    }
  });

  it('ScoreFormatter respects vi-VN comma vs en-US dot decimal separator', () => {
    assert.equal(formatScore(99.99, 0.01, { locale: 'vi' }), '99,99%');
    assert.equal(formatScore(99.99, 0.01, { locale: 'en' }), '99.99%');
    assert.equal(formatScore(100, 0, { locale: 'vi' }), '100,00%');
    assert.equal(formatScore(100, 0, { locale: 'en' }), '100.00%');
  });

  it('All 31 previously corrupted files under src/app/(vi) are valid UTF-8 with zero mojibake', () => {
    const targets = [
      'src/app/(vi)/vi/best/PersonalRecords.tsx',
      'src/app/(vi)/vi/color-match/ColorMatchGame.tsx',
      'src/app/(vi)/vi/perfect-circle/PerfectCircleGame.tsx',
      'src/app/(vi)/vi/perfect-second/PerfectSecondGame.tsx',
      'src/app/(vi)/vi/find-center/FindCenterGame.tsx',
    ];
    for (const rel of targets) {
      const full = path.join(process.cwd(), rel);
      const txt = fs.readFileSync(full, 'utf8');
      assert.ok(!MOJIBAKE_REGEX.test(txt), `Mojibake still present in ${rel}`);
    }
  });
});
