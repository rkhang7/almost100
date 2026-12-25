import assert from 'node:assert/strict';
import test from 'node:test';
import {
  VESSEL_CAPACITY_UNITS,
  VESSEL_PROFILES,
  computeFilledUnits,
  evaluatePerfectFill,
  generatePerfectFillChallenge,
  getVesselProfileById,
  volumeToHeight,
} from '../src/games/perfect-fill/index.ts';

test('G08: analytical volume step boundaries (0, 9, 10, 19, 20, 9999, 10000, >10000 ms)', () => {
  assert.equal(computeFilledUnits(0), 0);
  assert.equal(computeFilledUnits(9), 0);
  assert.equal(computeFilledUnits(10), 1);
  assert.equal(computeFilledUnits(19), 1);
  assert.equal(computeFilledUnits(20), 2);
  assert.equal(computeFilledUnits(9999), 999);
  assert.equal(computeFilledUnits(10000), 1000);
  assert.equal(computeFilledUnits(12345), 1000);
});

test('G08: scoring exact target, underfill (643 vs 650 = 99.30%), overfill', () => {
  const exact = evaluatePerfectFill(650, 6500);
  assert.equal(exact.filledUnits, 650);
  assert.equal(exact.rawErrorUnits, 0);
  assert.equal(exact.score, 100);
  assert.equal(exact.isPerfect, true);

  const under = evaluatePerfectFill(650, 6430);
  assert.equal(under.filledUnits, 643);
  assert.equal(under.rawErrorUnits, 7);
  assert.equal(under.signedErrorUnits, -7);
  assert.equal(under.score, 99.3);
  assert.equal(under.isPerfect, false);

  const over = evaluatePerfectFill(650, 6580);
  assert.equal(over.filledUnits, 658);
  assert.equal(over.rawErrorUnits, 8);
  assert.equal(over.signedErrorUnits, 8);
  assert.equal(over.score, 99.2);

  const full = evaluatePerfectFill(650, 10500);
  assert.equal(full.filledUnits, 1000);
  assert.equal(full.autoCompletedFull, true);
});

test('G08: all 4 vessel profiles have exact endpoints and strictly monotonic height', () => {
  assert.equal(VESSEL_PROFILES.length, 4);
  for (const profile of VESSEL_PROFILES) {
    assert.equal(volumeToHeight(profile, 0), 0);
    assert.equal(volumeToHeight(profile, VESSEL_CAPACITY_UNITS), 1);
    let prevH = -1;
    for (let v = 0; v <= VESSEL_CAPACITY_UNITS; v += 25) {
      const h = volumeToHeight(profile, v);
      assert.ok(h > prevH, `${profile.id} height must be strictly increasing at v=${v}`);
      prevH = h;
    }
  }
});

test('G08: narrow sections rise faster than wide sections', () => {
  const narrowNeck = getVesselProfileById('narrow-neck');
  const bottomRise = volumeToHeight(narrowNeck, 200) - volumeToHeight(narrowNeck, 0);
  const topRise = volumeToHeight(narrowNeck, 1000) - volumeToHeight(narrowNeck, 800);
  assert.ok(topRise > bottomRise, 'Narrow neck top should rise faster than wide bottom');

  const wideMouth = getVesselProfileById('wide-mouth');
  const wmBottomRise = volumeToHeight(wideMouth, 200) - volumeToHeight(wideMouth, 0);
  const wmTopRise = volumeToHeight(wideMouth, 1000) - volumeToHeight(wideMouth, 800);
  assert.ok(wmBottomRise > wmTopRise, 'Wide mouth bottom should rise faster than wide top');
});

test('G08: deterministic challenge generation within [200, 800]', () => {
  const c1 = generatePerfectFillChallenge(123);
  const c2 = generatePerfectFillChallenge(123);
  assert.deepEqual(c1, c2);
  assert.ok(c1.targetUnits >= 200 && c1.targetUnits <= 800);
});
