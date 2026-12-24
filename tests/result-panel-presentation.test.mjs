import assert from 'node:assert/strict';
import test from 'node:test';
import { createGameResult } from '../src/core/results/index.ts';
import {
  formatMilliseconds,
  formatSeconds,
  formatTimeDeviation,
} from '../src/core/scoring/index.ts';
import {
  computeFindCenterRecordImprovement,
  getFindCenterCorrectionHint,
} from '../src/games/find-center/index.ts';
import {
  formatMaxDeviationLabel,
  getPerfectCircleAdvice,
} from '../src/games/perfect-circle/index.ts';

function makeCenterResult({
  centerX = 500,
  centerY = 500,
  selectedX = 500,
  selectedY = 500,
  radius = 250,
  playedAt = '2026-12-24T10:00:00.000Z',
}) {
  const dx = selectedX - centerX;
  const dy = selectedY - centerY;
  const rawError = dx === 0 && dy === 0 ? 0 : Math.hypot(dx, dy);
  return createGameResult({
    gameId: 'find-center',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType: 'mouse',
    rawError,
    scale: radius,
    unit: 'grid-unit',
    playedAt,
    summaryText: 'Test result',
    meta: { centerX, centerY, selectedX, selectedY, radius, dx, dy },
  });
}

test('RP-UNIT-01: formatMaxDeviationLabel expresses direction separately from magnitude and avoids −< 0,01', () => {
  assert.equal(formatMaxDeviationLabel(0, 0), '0 đơn vị');
  assert.equal(
    formatMaxDeviationLabel(0.004, -0.004),
    'Lõm vào trong (< 0,01 đơn vị)',
  );
  assert.equal(
    formatMaxDeviationLabel(0.004, 0.004),
    'Lệch ra ngoài (< 0,01 đơn vị)',
  );
  assert.equal(
    formatMaxDeviationLabel(12.34, 12.34),
    'Lệch ra ngoài (12,34 đơn vị)',
  );
  assert.equal(
    formatMaxDeviationLabel(7.5, -7.5),
    'Lõm vào trong (7,5 đơn vị)',
  );
  assert.equal(formatMaxDeviationLabel(0.004, -0.004).includes('−<'), false);
  assert.equal(formatMaxDeviationLabel(Number.NaN, 1), '—');
  assert.equal(formatMaxDeviationLabel(-1, -1), '—');
});

test('RP-UNIT-02: getFindCenterCorrectionHint points from selected coordinate toward true center', () => {
  // Exact center -> no directional hint
  assert.equal(getFindCenterCorrectionHint(0, 0), null);

  // Selected to the right of true center (dx > 0) -> true center is LEFT
  assert.equal(
    getFindCenterCorrectionHint(1, 0),
    'Tâm thật nằm bên trái điểm bạn chọn.',
  );
  // Selected to the left of true center (dx < 0) -> true center is RIGHT
  assert.equal(
    getFindCenterCorrectionHint(-4, 0),
    'Tâm thật nằm bên phải điểm bạn chọn.',
  );
  // Selected below true center (dy > 0) -> true center is ABOVE
  assert.equal(
    getFindCenterCorrectionHint(0, 5),
    'Tâm thật nằm phía trên điểm bạn chọn.',
  );
  // Selected above true center (dy < 0) -> true center is BELOW
  assert.equal(
    getFindCenterCorrectionHint(0, -3),
    'Tâm thật nằm phía dưới điểm bạn chọn.',
  );
  // Diagonals
  assert.equal(
    getFindCenterCorrectionHint(3, 4),
    'Tâm thật nằm phía trên bên trái điểm bạn chọn.',
  );
  assert.equal(
    getFindCenterCorrectionHint(-3, 4),
    'Tâm thật nằm phía trên bên phải điểm bạn chọn.',
  );
  assert.equal(
    getFindCenterCorrectionHint(3, -4),
    'Tâm thật nằm phía dưới bên trái điểm bạn chọn.',
  );
  assert.equal(
    getFindCenterCorrectionHint(-3, -4),
    'Tâm thật nằm phía dưới bên phải điểm bạn chọn.',
  );

  // Invalid inputs
  assert.equal(getFindCenterCorrectionHint(Number.NaN, 0), null);
  assert.equal(getFindCenterCorrectionHint(0, Number.POSITIVE_INFINITY), null);
});

test('RP-UNIT-03: computeFindCenterRecordImprovement omits misleading percentages above 100%', () => {
  // Previous best was far outside circle (R=220, rawError=500 -> normalizedError ≈ 2.27)
  const outsideBest = makeCenterResult({
    centerX: 250,
    centerY: 500,
    selectedX: 750,
    selectedY: 500,
    radius: 220,
    playedAt: '2026-12-24T10:00:00.000Z',
  });
  assert.ok(outsideBest.normalizedError > 1);

  const nearCenterNewBest = makeCenterResult({
    centerX: 500,
    centerY: 500,
    selectedX: 501,
    selectedY: 500,
    radius: 300,
    playedAt: '2026-12-24T10:01:00.000Z',
  });

  // Must NOT claim improvement > 100% (e.g. "giảm 226,94%")
  const msg = computeFindCenterRecordImprovement(nearCenterNewBest, outsideBest);
  assert.equal(msg, null);

  // Valid cross-radius gain <= 100% still works accurately
  const normalPrev = makeCenterResult({
    centerX: 500,
    centerY: 500,
    selectedX: 520,
    selectedY: 500,
    radius: 200,
    playedAt: '2026-12-24T10:00:00.000Z',
  });
  const normalNext = makeCenterResult({
    centerX: 500,
    centerY: 500,
    selectedX: 514,
    selectedY: 500,
    radius: 350,
    playedAt: '2026-12-24T10:01:00.000Z',
  });
  const validMsg = computeFindCenterRecordImprovement(normalNext, normalPrev);
  assert.ok(validMsg !== null);
  assert.ok(validMsg.includes('6,00%'));
});

test('RP-UNIT-04: perfect-circle advice returns null for exact 100% and avoids closure hint when gap is 0', () => {
  assert.equal(
    getPerfectCircleAdvice({
      isPerfect: true,
      rmsError: 0,
      closureGap: 0,
      worstDeviation: null,
    }),
    null,
  );
  const advice = getPerfectCircleAdvice({
    isPerfect: false,
    rmsError: 5,
    closureGap: 0,
    worstDeviation: {
      binIndex: 90,
      angleDeg: 90,
      sector: 'bottom',
      signedDeviation: -5,
      absDeviation: 5,
      direction: 'inward',
      point: { x: 500, y: 745 },
    },
  });
  assert.ok(advice !== null);
  assert.equal(advice.includes('Hai đầu'), false);
  assert.ok(advice.includes('phía dưới'));
});

test('RP-UNIT-05: timing formatters handle early, late, exact zero, and tiny non-zero deviations', () => {
  assert.equal(formatTimeDeviation(0), 'Chính xác 10 giây.');
  assert.equal(formatTimeDeviation(-12), 'Sớm 12 ms');
  assert.equal(formatTimeDeviation(37), 'Muộn 37 ms');
  assert.equal(formatTimeDeviation(-0.004), 'Sớm < 0,01 ms');
  assert.equal(formatSeconds(10, 0), '10,000 s');
  assert.equal(formatSeconds(9.9999, -0.1), '≈ 10,000 s');
  assert.equal(formatMilliseconds(0.1), '0,1 ms');
  assert.equal(formatMilliseconds(0.004), '< 0,01 ms');
});
