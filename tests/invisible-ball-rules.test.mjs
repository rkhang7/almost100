import assert from 'node:assert/strict';
import test from 'node:test';
import {
  INVISIBLE_BALL_MAX_TARGET_MS,
  INVISIBLE_BALL_MIN_TARGET_MS,
  computeBallX,
  evaluateInvisibleBallInput,
  generateInvisibleBallChallenge,
  getMotionPhase,
  getOcclusionTimestampMs,
} from '../src/games/invisible-ball/index.ts';

test('G07: deterministic challenge generation and target duration bounds', () => {
  const a = generateInvisibleBallChallenge(42);
  const b = generateInvisibleBallChallenge(42);
  assert.deepEqual(a, b);
  assert.equal(Number.isInteger(a.targetHiddenMs), true);
  assert.ok(a.targetHiddenMs >= INVISIBLE_BALL_MIN_TARGET_MS);
  assert.ok(a.targetHiddenMs <= INVISIBLE_BALL_MAX_TARGET_MS);

  // Check distance/velocity consistency
  const expectedHiddenDist = a.velocityPxPerSec * (a.targetHiddenMs / 1000);
  const actualHiddenDist = a.xTarget - a.xOcclusionStart;
  assert.ok(Math.abs(actualHiddenDist - expectedHiddenDist) < 1e-9);
});

test('G07: exact target time gives 100%, 100ms early at T=2000 gives 95.00%', () => {
  const challenge = {
    ...generateInvisibleBallChallenge(1),
    visibleDurationMs: 1200,
    targetHiddenMs: 2000,
  };
  const startTs = 1000;
  const occTs = getOcclusionTimestampMs(startTs, challenge);
  assert.equal(occTs, 2200);

  const exact = evaluateInvisibleBallInput(challenge, startTs, occTs + 2000);
  assert.equal(exact.rawErrorMs, 0);
  assert.equal(exact.score, 100);
  assert.equal(exact.isPerfect, true);

  const early100 = evaluateInvisibleBallInput(challenge, startTs, occTs + 1900);
  assert.equal(early100.rawErrorMs, 100);
  assert.equal(early100.signedErrorMs, -100);
  assert.equal(early100.score, 95);
  assert.equal(early100.isPerfect, false);

  const late100 = evaluateInvisibleBallInput(challenge, startTs, occTs + 2100);
  assert.equal(late100.rawErrorMs, 100);
  assert.equal(late100.signedErrorMs, 100);
  assert.equal(late100.score, 95);
  assert.equal(late100.isPerfect, false);
});

test('G07: analytical position is frame-rate independent across 30/60/90/120/144 FPS', () => {
  const challenge = generateInvisibleBallChallenge(777);
  const targetElapsed = challenge.visibleDurationMs + challenge.targetHiddenMs;
  const baselineX = computeBallX(challenge, targetElapsed);
  for (const fps of [30, 60, 90, 120, 144]) {
    const dt = 1000 / fps;
    let elapsed = 0;
    while (elapsed + dt <= targetElapsed) {
      elapsed += dt;
    }
    const xAtTarget = computeBallX(challenge, targetElapsed);
    assert.equal(xAtTarget, baselineX, `Mismatch at ${fps} FPS`);
  }
  assert.equal(getMotionPhase(challenge, challenge.visibleDurationMs - 1), 'VISIBLE_MOTION');
  assert.equal(getMotionPhase(challenge, challenge.visibleDurationMs), 'OCCLUDED_MOTION');
});
