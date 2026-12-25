import test from 'node:test';
import assert from 'node:assert/strict';
import { createGameResult } from '../src/core/results/index.ts';
import {
  LEGACY_STORAGE_KEY_V1,
  LocalStorageAdapter,
  MemoryStorageAdapter,
  STORAGE_KEY_V2,
} from '../src/core/storage/index.ts';
import { listGames } from '../src/games/registry.ts';
import {
  buildGroupDisplayLabel,
  buildHomepageGameSummaries,
  describeStorageStatus,
  formatDifficultyLabel,
  formatInputTypeLabel,
  getFeaturedGame,
  getGamePath,
  getNextGame,
} from '../src/lib/gameNavigation.ts';
import {
  buildPersonalRecordsViewModel,
  extractRecordDisplayDetails,
  formatPlayedAtLocal,
} from '../src/lib/records.ts';

function createFakeStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      data.set(key, String(value));
    },
    removeItem(key) {
      data.delete(key);
    },
  };
}

test('WEB-01: registry-driven links and featured game resolve from registry order', () => {
  const games = listGames();
  assert.deepEqual(
    games.map((g) => getGamePath(g.slug)),
    [
      '/vi/perfect-circle/',
      '/vi/find-center/',
      '/vi/perfect-second/',
      '/vi/split-in-half/',
      '/vi/perfect-line/',
      '/vi/perfect-angle/',
      '/vi/invisible-ball/',
      '/vi/perfect-fill/',
      '/vi/color-match/',
      '/vi/same-size/',
    ],
  );
  assert.equal(getFeaturedGame().id, 'perfect-circle');
  assert.equal(getGamePath(getFeaturedGame().slug), '/vi/perfect-circle/');
});

test('WEB-02: cross-game navigation order cycles through registry games cleanly', () => {
  assert.equal(getNextGame('perfect-circle')?.id, 'find-center');
  assert.equal(getNextGame('find-center')?.id, 'perfect-second');
  assert.equal(getNextGame('perfect-second')?.id, 'split-in-half');
  assert.equal(getNextGame('perfect-angle')?.id, 'invisible-ball');
  assert.equal(getNextGame('invisible-ball')?.id, 'perfect-fill');
  assert.equal(getNextGame('perfect-fill')?.id, 'color-match');
  assert.equal(getNextGame('color-match')?.id, 'same-size');
  assert.equal(getNextGame('same-size')?.id, 'perfect-circle');
  assert.equal(getNextGame('non-existent'), null);
});

test('WEB-03: Vietnamese input method labels cover all supported input types', () => {
  assert.equal(formatInputTypeLabel('mouse'), 'Chuột');
  assert.equal(formatInputTypeLabel('touch'), 'Cảm ứng');
  assert.equal(formatInputTypeLabel('pen'), 'Bút cảm ứng');
  assert.equal(formatInputTypeLabel('keyboard'), 'Bàn phím');
  assert.equal(formatInputTypeLabel('unknown'), 'Không xác định');
  assert.equal(formatDifficultyLabel('standard'), 'Tiêu chuẩn');
});

test('WEB-04: record group display labels stay separate and disambiguate differing rules or difficulties', () => {
  const mouseStd = {
    gameId: 'find-center',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    unit: 'grid-unit',
  };
  const touchStd = { ...mouseStd, inputType: 'touch' };
  const mouseHard = { ...mouseStd, difficulty: 'hard' };
  const mouseV2 = { ...mouseStd, rulesVersion: 2 };

  assert.equal(buildGroupDisplayLabel(mouseStd, [mouseStd, touchStd]), 'Chuột');
  assert.equal(buildGroupDisplayLabel(touchStd, [mouseStd, touchStd]), 'Cảm ứng');
  assert.equal(
    buildGroupDisplayLabel(mouseHard, [mouseStd, mouseHard]),
    'Chuột (hard)',
  );
  assert.equal(
    buildGroupDisplayLabel(mouseV2, [mouseStd, mouseV2]),
    'Chuột (Luật v2)',
  );
});

test('WEB-05: homepage summaries keep input categories and legacy records strictly separate', () => {
  const fake = createFakeStorage({
    [LEGACY_STORAGE_KEY_V1]: JSON.stringify([
      { g: 0, n: 95.5 },
      { g: 2, n: 100 },
    ]),
  });
  const adapter = new LocalStorageAdapter({ storage: fake });
  adapter.migrateLegacyV1();

  adapter.saveResult(
    createGameResult({
      gameId: 'find-center',
      rulesVersion: 1,
      scoringVersion: 1,
      difficulty: 'standard',
      inputType: 'mouse',
      rawError: 5,
      scale: 250,
      unit: 'grid-unit',
      playedAt: '2026-12-23T01:00:00.000Z',
      summaryText: 'Độ lệch 5 đơn vị',
    }),
  );
  adapter.saveResult(
    createGameResult({
      gameId: 'find-center',
      rulesVersion: 1,
      scoringVersion: 1,
      difficulty: 'standard',
      inputType: 'keyboard',
      rawError: 2,
      scale: 250,
      unit: 'grid-unit',
      playedAt: '2026-12-23T01:05:00.000Z',
      summaryText: 'Độ lệch 2 đơn vị',
    }),
  );

  const summaries = buildHomepageGameSummaries(adapter);
  assert.equal(summaries['perfect-circle'].length, 1);
  assert.equal(summaries['perfect-circle'][0].kind, 'legacy');
  assert.equal(summaries['perfect-circle'][0].label, 'Bản cũ (chưa xác minh)');
  assert.equal(summaries['perfect-circle'][0].formattedScore, '95,50%');

  assert.equal(summaries['find-center'].length, 2);
  assert.equal(summaries['find-center'][0].label, 'Kỷ lục chuột');
  assert.equal(summaries['find-center'][0].formattedScore, '98,00%');
  assert.equal(summaries['find-center'][1].label, 'Kỷ lục bàn phím');
  assert.equal(summaries['find-center'][1].formattedScore, '99,20%');

  assert.equal(summaries['perfect-second'].length, 1);
  assert.equal(summaries['perfect-second'][0].kind, 'legacy');
  assert.equal(summaries['perfect-second'][0].formattedScore, '100,00%');
});

test('WEB-06: empty personal records view model returns hasAnyRecords false and lists all 10 unplayed games', () => {
  const adapter = new MemoryStorageAdapter();
  const vm = buildPersonalRecordsViewModel(adapter);
  assert.equal(vm.hasAnyRecords, false);
  assert.equal(vm.modernGames.length, 0);
  assert.equal(vm.legacyGames.length, 0);
  assert.equal(vm.unplayedGames.length, 10);
});

test('WEB-07: extractRecordDisplayDetails extracts valid Perfect Circle metadata accurately', () => {
  const res = createGameResult({
    gameId: 'perfect-circle',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 12, // 0.8*10 + 0.2*20 = 12
    scale: 250,
    unit: 'grid-unit',
    playedAt: '2026-12-23T02:00:00.000Z',
    summaryText: 'Test circle',
    meta: {
      radius: 250,
      rmsError: 10,
      closureGap: 20,
      maxDeviation: 14,
      signedMaxDeviation: -14,
      occupiedBins: 300,
      sampleCount: 120,
      netAngleDegrees: 360,
      totalAngularMovementDegrees: 360,
    },
  });

  const details = extractRecordDisplayDetails(res);
  assert.equal(details.hasVerifiedMetadata, true);
  assert.equal(details.formattedScore, '95,20%');
  assert.equal(details.primaryErrorLabel, 'Sai số tổng hợp');
  assert.equal(details.primaryErrorValue, '12 đơn vị');
  assert.equal(details.details[0].value, '10 đơn vị');
  assert.equal(details.details[1].value, '20 đơn vị');
  assert.equal(details.details[2].value, '250 đơn vị');
  assert.match(details.details[3].value, /14 đơn vị \(lệch vào trong\)/);
});

test('WEB-08: extractRecordDisplayDetails extracts valid Find Center metadata accurately', () => {
  const res = createGameResult({
    gameId: 'find-center',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'touch',
    rawError: 5,
    scale: 250,
    unit: 'grid-unit',
    playedAt: '2026-12-23T02:00:00.000Z',
    summaryText: 'Test center',
    meta: {
      centerX: 500,
      centerY: 500,
      selectedX: 503,
      selectedY: 504,
      radius: 250,
      dx: 3,
      dy: 4,
    },
  });

  const details = extractRecordDisplayDetails(res);
  assert.equal(details.hasVerifiedMetadata, true);
  assert.equal(details.formattedScore, '98,00%');
  assert.equal(details.primaryErrorValue, '5 đơn vị');
  assert.equal(details.details[0].value, '250 đơn vị');
  assert.equal(details.details[1].value, 'Sang phải · Xuống dưới');
});

test('WEB-09: extractRecordDisplayDetails extracts valid Perfect Second metadata and sub-resolution precision', () => {
  const res = createGameResult({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'keyboard',
    rawError: 0.004,
    scale: 10000,
    unit: 'ms',
    playedAt: '2026-12-23T02:00:00.000Z',
    summaryText: 'Near perfect',
    meta: {
      elapsedMs: 10000.004,
      deltaMs: 0.004,
      targetMs: 10000,
    },
  });

  const details = extractRecordDisplayDetails(res);
  assert.equal(details.hasVerifiedMetadata, true);
  assert.equal(details.formattedScore, '99,99%');
  assert.equal(details.primaryErrorValue, '< 0,01 ms');
  assert.equal(details.details[0].value, '≈ 10,000 s');
  assert.equal(details.details[1].value, 'Muộn < 0,01 ms');
});

test('WEB-10: extractRecordDisplayDetails rejects malformed metadata without fabricating values', () => {
  const forgedTimer = createGameResult({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 37,
    scale: 10000,
    unit: 'ms',
    playedAt: '2026-12-23T02:00:00.000Z',
    summaryText: 'Corrupted meta',
    meta: { elapsedMs: 10000, deltaMs: 0, targetMs: 10000 },
  });

  const timerDetails = extractRecordDisplayDetails(forgedTimer);
  assert.equal(timerDetails.hasVerifiedMetadata, false);
  assert.equal(timerDetails.formattedScore, '99,63%');
  assert.equal(timerDetails.primaryErrorValue, '37 ms');
  assert.equal(timerDetails.details.length, 0);

  const missingCircleMeta = createGameResult({
    gameId: 'perfect-circle',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 10,
    scale: 250,
    unit: 'grid-unit',
    playedAt: '2026-12-23T02:00:00.000Z',
    summaryText: 'No meta',
  });
  const circleDetails = extractRecordDisplayDetails(missingCircleMeta);
  assert.equal(circleDetails.hasVerifiedMetadata, false);
  assert.equal(circleDetails.formattedScore, '96,00%');
  assert.equal(circleDetails.primaryErrorValue, '10 đơn vị');
  assert.equal(circleDetails.details.length, 1);

  const badCenterMeta = createGameResult({
    gameId: 'find-center',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 5,
    scale: 250,
    unit: 'grid-unit',
    playedAt: '2026-12-23T02:00:00.000Z',
    summaryText: 'Bad meta',
    meta: { centerX: 500, centerY: 500, selectedX: 500, selectedY: 500, radius: 250, dx: 0, dy: 0 },
  });
  const centerDetails = extractRecordDisplayDetails(badCenterMeta);
  assert.equal(centerDetails.hasVerifiedMetadata, false);
  assert.equal(centerDetails.formattedScore, '98,00%');
  assert.equal(centerDetails.primaryErrorValue, '5 đơn vị');
});

test('WEB-11: buildPersonalRecordsViewModel preserves legacy 100 as unverified and keeps newest-first 20-cap + independent best', () => {
  const fake = createFakeStorage({
    [LEGACY_STORAGE_KEY_V1]: JSON.stringify([
      { g: 0, n: 80.5 },
      { g: 0, n: 100 },
      { g: 0, n: 90 },
    ]),
  });
  const adapter = new LocalStorageAdapter({ storage: fake });
  adapter.migrateLegacyV1();

  // Save 25 modern attempts where attempt #1 (oldest) is the best (rawError = 1 ms)
  for (let i = 0; i < 25; i += 1) {
    const rawError = i === 0 ? 1 : 50 + i;
    const sec = String(i).padStart(2, '0');
    adapter.saveResult(
      createGameResult({
        gameId: 'perfect-second',
        rulesVersion: 1,
        scoringVersion: 1,
        difficulty: 'standard',
        inputType: 'mouse',
        rawError,
        scale: 10000,
        unit: 'ms',
        playedAt: `2026-12-23T03:00:${sec}.000Z`,
        summaryText: `Attempt ${i}`,
        meta: {
          elapsedMs: 10000 + rawError,
          deltaMs: rawError,
          targetMs: 10000,
        },
      }),
    );
  }

  const vm = buildPersonalRecordsViewModel(adapter);
  assert.equal(vm.hasAnyRecords, true);
  assert.equal(vm.modernGames.length, 1);
  assert.equal(vm.modernGames[0].groups[0].history.length, 20);
  // Newest first (i = 24 -> rawError 74 ms)
  assert.equal(vm.modernGames[0].groups[0].history[0].result.rawError, 74);
  // Independent best preserved outside the 20-attempt window
  assert.equal(vm.modernGames[0].groups[0].best?.result.rawError, 1);
  assert.equal(vm.modernGames[0].groups[0].bestOutsideRecentHistory, true);

  // Legacy section
  assert.equal(vm.legacyGames.length, 1);
  assert.equal(vm.legacyGames[0].gameId, 'perfect-circle');
  assert.equal(vm.legacyGames[0].best?.formattedScore, '100,00%');
  assert.equal(vm.legacyGames[0].best?.isUnverifiedPerfect, true);
  assert.equal(vm.legacyGames[0].history.length, 3);
  assert.equal(vm.legacyGames[0].history[0].scoreRecord.sourceIndex, 2);
});

test('WEB-12: describeStorageStatus covers all storage modes with concise Vietnamese text and no raw exceptions', () => {
  const cases = [
    { mode: 'persistent', isPersistent: true, reason: null, kind: 'persistent', isTemporary: false, canReload: false },
    { mode: 'memory', isPersistent: false, reason: 'unavailable', kind: 'temporary', isTemporary: true, canReload: false },
    { mode: 'memory', isPersistent: false, reason: 'security', kind: 'temporary', isTemporary: true, canReload: false },
    { mode: 'memory', isPersistent: false, reason: 'quota', kind: 'temporary', isTemporary: true, canReload: false },
    { mode: 'memory', isPersistent: false, reason: 'corrupted-data', kind: 'warning', isTemporary: true, canReload: false },
    { mode: 'memory', isPersistent: false, reason: 'unsupported-version', kind: 'warning', isTemporary: true, canReload: false },
    { mode: 'memory', isPersistent: false, reason: 'write-failed', kind: 'temporary', isTemporary: true, canReload: false },
    { mode: 'memory', isPersistent: false, reason: 'conflict', kind: 'conflict', isTemporary: true, canReload: true },
  ];

  for (const item of cases) {
    const desc = describeStorageStatus({
      mode: item.mode,
      isPersistent: item.isPersistent,
      reason: item.reason,
    });
    assert.equal(desc.kind, item.kind);
    assert.equal(desc.isTemporary, item.isTemporary);
    assert.equal(desc.canReload, item.canReload);
    assert.ok(desc.title.length > 0);
    assert.ok(desc.message.length > 0);
    assert.doesNotMatch(desc.message, /Error|Exception|stack/i);
  }
});

test('WEB-13: formatPlayedAtLocal formats canonical UTC ISO cleanly without mutating input', () => {
  const iso = '2026-12-23T04:15:30.000Z';
  const formatted = formatPlayedAtLocal(iso);
  assert.notEqual(formatted, 'Không rõ thời gian');
  assert.match(formatted, /\d{2}:\d{2}/);
  assert.equal(formatPlayedAtLocal('not-a-date'), 'Không rõ thời gian');
  assert.equal(formatPlayedAtLocal(''), 'Không rõ thời gian');
});

test('WEB-14: LocalStorageAdapter preserves storage key integrity during personal records queries', () => {
  const fake = createFakeStorage({
    unrelated_app_key: 'keep-me',
    [LEGACY_STORAGE_KEY_V1]: JSON.stringify([{ g: 1, n: 92.5 }]),
  });
  const adapter = new LocalStorageAdapter({ storage: fake });
  adapter.migrateLegacyV1();
  buildPersonalRecordsViewModel(adapter);
  assert.equal(fake.getItem('unrelated_app_key'), 'keep-me');
  assert.equal(fake.getItem(LEGACY_STORAGE_KEY_V1), JSON.stringify([{ g: 1, n: 92.5 }]));
  assert.ok(fake.getItem(STORAGE_KEY_V2) !== null);
});

test('WEB-15: buildHomepageGameSummaries omits games with no records and orders supported input categories', () => {
  const adapter = new MemoryStorageAdapter();
  adapter.saveResult(
    createGameResult({
      gameId: 'perfect-second',
      rulesVersion: 1,
      scoringVersion: 1,
      difficulty: 'standard',
      inputType: 'keyboard',
      rawError: 10,
      scale: 10000,
      unit: 'ms',
      playedAt: '2026-12-23T06:00:00.000Z',
      summaryText: 'kb',
    }),
  );
  adapter.saveResult(
    createGameResult({
      gameId: 'perfect-second',
      rulesVersion: 1,
      scoringVersion: 1,
      difficulty: 'standard',
      inputType: 'mouse',
      rawError: 25,
      scale: 10000,
      unit: 'ms',
      playedAt: '2026-12-23T06:01:00.000Z',
      summaryText: 'mouse',
    }),
  );

  const summaries = buildHomepageGameSummaries(adapter);
  assert.equal(summaries['perfect-circle'].length, 0);
  assert.equal(summaries['find-center'].length, 0);
  assert.equal(summaries['perfect-second'].length, 2);
  assert.equal(summaries['perfect-second'][0].label, 'Kỷ lục chuột');
  assert.equal(summaries['perfect-second'][1].label, 'Kỷ lục bàn phím');
});

test('WEB-16: buildHomepageGameSummaries keeps differing rulesVersion and difficulty groups distinct', () => {
  const adapter = new MemoryStorageAdapter();
  adapter.saveResult(
    createGameResult({
      gameId: 'find-center',
      rulesVersion: 1,
      scoringVersion: 1,
      difficulty: 'standard',
      inputType: 'mouse',
      rawError: 10,
      scale: 250,
      unit: 'grid-unit',
      playedAt: '2026-12-23T06:00:00.000Z',
      summaryText: 'v1',
    }),
  );
  adapter.saveResult(
    createGameResult({
      gameId: 'find-center',
      rulesVersion: 2,
      scoringVersion: 1,
      difficulty: 'hard',
      inputType: 'mouse',
      rawError: 4,
      scale: 250,
      unit: 'grid-unit',
      playedAt: '2026-12-23T06:02:00.000Z',
      summaryText: 'v2',
    }),
  );

  const summaries = buildHomepageGameSummaries(adapter);
  assert.equal(summaries['find-center'].length, 2);
  assert.notEqual(summaries['find-center'][0].label, summaries['find-center'][1].label);
  assert.equal(summaries['find-center'][0].formattedScore, '96,00%');
  assert.equal(summaries['find-center'][1].formattedScore, '98,40%');
});

test('WEB-17: buildPersonalRecordsViewModel omits cleared legacy history when suppressed', () => {
  const fake = createFakeStorage({
    [LEGACY_STORAGE_KEY_V1]: JSON.stringify([{ g: 0, n: 93 }]),
  });
  const adapter = new LocalStorageAdapter({ storage: fake });
  adapter.migrateLegacyV1();
  adapter.clearLegacyHistory();

  const vm = buildPersonalRecordsViewModel(adapter);
  assert.equal(vm.migrationInfo.status, 'cleared');
  assert.equal(vm.migrationInfo.isSuppressed, true);
  assert.equal(vm.legacyGames.length, 0);
  assert.equal(vm.hasAnyRecords, false);
});

test('WEB-18: buildPersonalRecordsViewModel tracks unplayedGames accurately alongside played games', () => {
  const adapter = new MemoryStorageAdapter();
  adapter.saveResult(
    createGameResult({
      gameId: 'perfect-circle',
      rulesVersion: 1,
      scoringVersion: 1,
      difficulty: 'standard',
      inputType: 'mouse',
      rawError: 15,
      scale: 250,
      unit: 'grid-unit',
      playedAt: '2026-12-23T06:10:00.000Z',
      summaryText: 'circle',
    }),
  );

  const vm = buildPersonalRecordsViewModel(adapter);
  assert.equal(vm.modernGames.length, 1);
  assert.equal(vm.modernGames[0].game.id, 'perfect-circle');
  assert.deepEqual(
    vm.unplayedGames.map((g) => g.id),
    [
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
});

test('WEB-19: extractRecordDisplayDetails handles exact zero-error Perfect Circle without negative zero', () => {
  const res = createGameResult({
    gameId: 'perfect-circle',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 0,
    scale: 325,
    unit: 'grid-unit',
    playedAt: '2026-12-23T06:15:00.000Z',
    summaryText: 'Perfect!',
    meta: {
      radius: 325,
      rmsError: 0,
      closureGap: 0,
      maxDeviation: 0,
      signedMaxDeviation: 0,
      occupiedBins: 60,
      sampleCount: 61,
      netAngleDegrees: 360,
      totalAngularMovementDegrees: 360,
    },
  });

  const details = extractRecordDisplayDetails(res);
  assert.equal(details.hasVerifiedMetadata, true);
  assert.equal(details.formattedScore, '100,00%');
  assert.equal(details.primaryErrorValue, '0 đơn vị');
  assert.equal(details.details[3].value, '0 đơn vị');
});

test('WEB-20: extractRecordDisplayDetails handles exact zero-error Find Center and Perfect Second', () => {
  const centerRes = createGameResult({
    gameId: 'find-center',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 0,
    scale: 250,
    unit: 'grid-unit',
    playedAt: '2026-12-23T06:20:00.000Z',
    summaryText: 'Exact center',
    meta: {
      centerX: 500,
      centerY: 500,
      selectedX: 500,
      selectedY: 500,
      radius: 250,
      dx: 0,
      dy: 0,
    },
  });
  const centerDetails = extractRecordDisplayDetails(centerRes);
  assert.equal(centerDetails.hasVerifiedMetadata, true);
  assert.equal(centerDetails.formattedScore, '100,00%');
  assert.equal(centerDetails.details[1].value, 'Chính xác tuyệt đối');

  const timerRes = createGameResult({
    gameId: 'perfect-second',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 0,
    scale: 10000,
    unit: 'ms',
    playedAt: '2026-12-23T06:21:00.000Z',
    summaryText: 'Exact 10s',
    meta: {
      elapsedMs: 10000,
      deltaMs: 0,
      targetMs: 10000,
    },
  });
  const timerDetails = extractRecordDisplayDetails(timerRes);
  assert.equal(timerDetails.hasVerifiedMetadata, true);
  assert.equal(timerDetails.formattedScore, '100,00%');
  assert.equal(timerDetails.details[0].value, '10,000 s');
  assert.equal(timerDetails.details[1].value, 'Chính xác 10 giây.');
});

test('WEB-21: buildPersonalRecordsViewModel keeps legacy and modern rankings completely separate', () => {
  const fake = createFakeStorage({
    [LEGACY_STORAGE_KEY_V1]: JSON.stringify([{ g: 2, n: 100 }]),
  });
  const adapter = new LocalStorageAdapter({ storage: fake });
  adapter.migrateLegacyV1();
  adapter.saveResult(
    createGameResult({
      gameId: 'perfect-second',
      rulesVersion: 1,
      scoringVersion: 1,
      difficulty: 'standard',
      inputType: 'mouse',
      rawError: 50,
      scale: 10000,
      unit: 'ms',
      playedAt: '2026-12-23T06:25:00.000Z',
      summaryText: '50 ms',
      meta: { elapsedMs: 10050, deltaMs: 50, targetMs: 10000 },
    }),
  );

  const vm = buildPersonalRecordsViewModel(adapter);
  assert.equal(vm.modernGames.length, 1);
  assert.equal(vm.modernGames[0].groups[0].best?.details.formattedScore, '99,50%');
  assert.equal(vm.legacyGames.length, 1);
  assert.equal(vm.legacyGames[0].best?.formattedScore, '100,00%');
  assert.equal(vm.legacyGames[0].best?.isUnverifiedPerfect, true);
});

test('WEB-22: extractRecordDisplayDetails handles unknown future game unit gracefully', () => {
  const futureRes = createGameResult({
    gameId: 'split-in-half',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError: 4.5,
    scale: 100,
    unit: 'area-diff',
    playedAt: '2026-12-23T06:30:00.000Z',
    summaryText: 'Split',
  });
  const details = extractRecordDisplayDetails(futureRes);
  assert.equal(details.formattedScore, '95,50%');
  assert.equal(details.primaryErrorValue, '4.5 area-diff');
  assert.equal(details.hasVerifiedMetadata, false);
});
