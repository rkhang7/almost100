import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import {
  simulateVisibilityHidden,
  tapOrClickLocator,
  waitForCanvasReady,
} from '../helpers/interaction';
import { ROUTES } from '../helpers/routes';
import { attachRuntimeErrorCollectors } from '../helpers/runtime';
import { isMobileProject } from '../helpers/screenshots';
import { V2_STORAGE_KEY } from '../helpers/storage';
import {
  buildFindCenterChallengePath,
  buildFindCenterChallengeUrl,
} from '../../../src/games/find-center/challengeLink';

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots/sprint-04');

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
});

async function findColoredCircleCenterOnCanvas(
  page: import('@playwright/test').Page,
  matcher: (r: number, g: number, b: number) => boolean,
): Promise<{ x: number; y: number } | null> {
  const fnSource = matcher.toString();
  return page.evaluate((src) => {
    const match = eval(`(${src})`) as (r: number, g: number, b: number) => boolean;
    const cv = document.querySelector('[data-testid="game-canvas"]') as HTMLCanvasElement | null;
    if (!cv) return null;
    const rect = cv.getBoundingClientRect();
    const ctx = cv.getContext('2d');
    if (!ctx) return null;
    const { width, height } = cv;
    const data = ctx.getImageData(0, 0, width, height).data;
    let sumX = 0;
    let sumY = 0;
    let count = 0;
    for (let y = 0; y < height; y += 2) {
      for (let x = 0; x < width; x += 2) {
        const idx = (y * width + x) * 4;
        if (match(data[idx], data[idx + 1], data[idx + 2])) {
          sumX += x;
          sumY += y;
          count += 1;
        }
      }
    }
    if (count === 0) return null;
    const avgX = sumX / count;
    const avgY = sumY / count;
    return {
      x: rect.x + (avgX / width) * rect.width,
      y: rect.y + (avgY / height) * rect.height,
    };
  }, fnSource);
}

test.describe('Sprint 04 Gate A — S02-03, S02-04, S02-06, G07 & G08', () => {
  test('S02-03: G05 Perfect Line completes via valid pointer path on desktop and mobile with history and comparison', async ({
    page,
  }, testInfo) => {
    const collector = attachRuntimeErrorCollectors(page);
    const isMobile = isMobileProject(testInfo);

    await page.goto(ROUTES.PERFECT_LINE);
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
    await waitForCanvasReady(page, { requirePaintedPixels: true });

    const drawValidLine = async (bowPx: number) => {
      // A fill is rgba(59, 130, 246, 0.3) blended over #fffdf6 -> approx (194, 215, 249)
      const ptA = await findColoredCircleCenterOnCanvas(
        page,
        (r, g, b) => b > 235 && r < 210 && g > 195 && g < 230 && b - r > 35,
      );
      // B fill is rgba(16, 185, 129, 0.3) blended over #fffdf6 -> approx (183, 231, 214)
      const ptB = await findColoredCircleCenterOnCanvas(
        page,
        (r, g, b) => g > 220 && r < 200 && b > 195 && g - r > 30 && g >= b,
      );
      expect(ptA).not.toBeNull();
      expect(ptB).not.toBeNull();

      const steps = 16;
      const dx = ptB!.x - ptA!.x;
      const dy = ptB!.y - ptA!.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;

      if (isMobile) {
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x: ptA!.x, y: ptA!.y, id: 1 }],
        });
        for (let i = 1; i <= steps; i += 1) {
          const t = i / steps;
          const bow = Math.sin(Math.PI * t) * bowPx;
          await cdp.send('Input.dispatchTouchEvent', {
            type: 'touchMove',
            touchPoints: [{ x: ptA!.x + dx * t + nx * bow, y: ptA!.y + dy * t + ny * bow, id: 1 }],
          });
        }
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchEnd',
          touchPoints: [],
        });
        await cdp.detach();
      } else {
        await page.mouse.move(ptA!.x, ptA!.y);
        await page.mouse.down();
        for (let i = 1; i <= steps; i += 1) {
          const t = i / steps;
          const bow = Math.sin(Math.PI * t) * bowPx;
          await page.mouse.move(ptA!.x + dx * t + nx * bow, ptA!.y + dy * t + ny * bow);
        }
        await page.mouse.up();
      }
    };

    // Round 1 (slightly curved)
    await drawValidLine(18);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('line-result-summary')).toBeVisible();
    await expect(page.getByTestId('personal-best-value')).toBeVisible();
    await expect(page.getByTestId('recent-attempt-item')).toHaveCount(1);

    // Retry and draw Round 2 (straighter)
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await waitForCanvasReady(page, { requirePaintedPixels: true });
    await drawValidLine(0);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('recent-attempt-item')).toHaveCount(2);

    // Toggle ideal line reveal overlay
    await page.getByTestId('line-overlay-toggle').click();
    await expect(page.getByTestId('line-overlay-toggle')).toContainText('Hiện');
    await page.getByTestId('line-overlay-toggle').click();

    if (!isMobile) {
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'g05-completed-result.png'),
        fullPage: false,
      });
    }

    collector.assertNoErrors('S02-03');
  });

  test('S02-04: G04 and G06 show comparison, latest 3 history, copy result, and PNG card modal', async ({
    page,
  }, testInfo) => {
    const collector = attachRuntimeErrorCollectors(page);
    const isMobile = isMobileProject(testInfo);

    // G04 Split in Half: 2 rounds -> comparison & recent attempts + PNG modal
    await page.goto(ROUTES.SPLIT_IN_HALF);
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
    await waitForCanvasReady(page, { requirePaintedPixels: true });

    const canvas = page.getByTestId('game-canvas');
    for (let i = 0; i < 2; i += 1) {
      const box = await canvas.boundingBox();
      expect(box).not.toBeNull();
      const frac = i === 0 ? 0.38 : 0.5;
      await page.mouse.move(box!.x + box!.width * frac, box!.y + box!.height * 0.12);
      await page.mouse.down();
      await page.mouse.move(box!.x + box!.width * frac, box!.y + box!.height * 0.88, { steps: 8 });
      await page.mouse.up();
      await expect(page.getByTestId('result-panel')).toBeVisible();
      if (i === 0) {
        await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
        await waitForCanvasReady(page, { requirePaintedPixels: true });
      }
    }
    await expect(page.getByTestId('recent-attempt-item')).toHaveCount(2);
    await expect(page.getByTestId('personal-best-value')).toBeVisible();
    await page.getByTestId('open-result-card-btn').click();
    await expect(page.getByTestId('result-card-modal')).toBeVisible();
    await page.getByTestId('result-card-close-btn').click();

    // G06 Perfect Angle: 2 rounds -> comparison & recent attempts + PNG modal
    await page.goto(ROUTES.PERFECT_ANGLE);
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
    await waitForCanvasReady(page, { requirePaintedPixels: true });

    for (let i = 0; i < 2; i += 1) {
      const g6Canvas = page.getByTestId('game-canvas');
      await g6Canvas.focus();
      await page.keyboard.press('Shift+ArrowRight');
      if (i === 1) await page.keyboard.press('Shift+ArrowLeft');
      await page.keyboard.press('Enter');
      await expect(page.getByTestId('result-panel')).toBeVisible();
      if (i === 0) {
        await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
        await waitForCanvasReady(page, { requirePaintedPixels: true });
      }
    }
    await expect(page.getByTestId('recent-attempt-item')).toHaveCount(2);
    await expect(page.getByTestId('copy-result-btn')).toBeVisible();
    await page.getByTestId('open-result-card-btn').click();
    await expect(page.getByTestId('result-card-modal')).toBeVisible();
    await page.getByTestId('result-card-close-btn').click();

    collector.assertNoErrors('S02-04');
  });

  test('S02-06: G02 friend challenge uses actual generated seed URL and isolates normal storage', async ({
    page,
  }, testInfo) => {
    const collector = attachRuntimeErrorCollectors(page);
    const isMobile = isMobileProject(testInfo);

    await page.goto(ROUTES.FIND_CENTER);
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
    await waitForCanvasReady(page, { requirePaintedPixels: true });

    // Complete a normal round to generate a real seed
    const canvas = page.getByTestId('game-canvas');
    const box1 = await canvas.boundingBox();
    expect(box1).not.toBeNull();
    await page.mouse.move(box1!.x + box1!.width * 0.5, box1!.y + box1!.height * 0.5);
    await page.mouse.down();
    await page.mouse.up();
    await expect(page.getByTestId('result-panel')).toBeVisible();

    const normalStorageRaw = await page.evaluate((key) => window.localStorage.getItem(key), V2_STORAGE_KEY);
    expect(normalStorageRaw).not.toBeNull();
    const parsed = JSON.parse(normalStorageRaw!);
    const actualSeed = parsed.groups[0].history[0].seed;
    expect(actualSeed).toBeTruthy();

    // Verify public URL generator encodes the real seed without target coords
    const generatedPublicUrl = buildFindCenterChallengeUrl('https://almost100.example', actualSeed);
    expect(generatedPublicUrl).toBe(`https://almost100.example/vi/find-center/?v=1&seed=${encodeURIComponent(String(actualSeed))}`);
    const generatedPath = buildFindCenterChallengePath(actualSeed);

    const normalScore = await page.getByTestId('result-score').textContent();

    // Navigate using the actual generated challenge URL path
    await page.goto(generatedPath);
    await expect(page.getByTestId('challenge-mode-banner')).toContainText(`#${actualSeed}`);
    await waitForCanvasReady(page, { requirePaintedPixels: true });

    const box2 = await canvas.boundingBox();
    await page.mouse.move(box2!.x + box2!.width * 0.5, box2!.y + box2!.height * 0.5);
    await page.mouse.down();
    await page.mouse.up();
    await expect(page.getByTestId('result-panel')).toBeVisible();
    await expect(page.getByTestId('non-persistent-notice')).toBeVisible();
    const challengeScore = await page.getByTestId('result-score').textContent();
    expect(challengeScore).toBe(normalScore);

    // Refresh keeps challenge mode & leaves normal storage untouched
    await page.reload();
    await expect(page.getByTestId('challenge-mode-banner')).toContainText(`#${actualSeed}`);
    const afterChallengeRaw = await page.evaluate((key) => window.localStorage.getItem(key), V2_STORAGE_KEY);
    expect(afterChallengeRaw).toBe(normalStorageRaw);

    // Retry keeps same seed & geometry
    await waitForCanvasReady(page, { requirePaintedPixels: true });
    const box3 = await canvas.boundingBox();
    await page.mouse.move(box3!.x + box3!.width * 0.5, box3!.y + box3!.height * 0.5);
    await page.mouse.down();
    await page.mouse.up();
    await expect(page.getByTestId('result-score')).toHaveText(normalScore ?? '');
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await expect(page.getByTestId('challenge-mode-banner')).toContainText(`#${actualSeed}`);

    collector.assertNoErrors('S02-06');
  });

  test('G07: Invisible Ball lifecycle, timing, early cancel, hidden tab, replay, history, and screenshots', async ({
    page,
  }, testInfo) => {
    const collector = attachRuntimeErrorCollectors(page);
    const isMobile = isMobileProject(testInfo);

    await page.clock.install({ time: 1_700_000_000_000 });
    await page.goto(ROUTES.INVISIBLE_BALL);
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');
    await waitForCanvasReady(page, { requirePaintedPixels: true });

    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(now + 100);

    // 1) Early click before occlusion -> CANCELLED, no storage
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');
    await page.clock.fastForward(400);
    if (!isMobile) {
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'g07-visible-motion.png'),
        fullPage: false,
      });
    }
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'CANCELLED');
    expect(await page.evaluate((k) => window.localStorage.getItem(k), V2_STORAGE_KEY)).toBeNull();

    // 2) Hidden tab cancellation -> CANCELLED, no storage
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thử lại' }));
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await page.clock.fastForward(2000);
    if (!isMobile) {
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'g07-hidden-motion.png'),
        fullPage: false,
      });
    }
    await simulateVisibilityHidden(page);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'CANCELLED');
    expect(await page.evaluate((k) => window.localStorage.getItem(k), V2_STORAGE_KEY)).toBeNull();

    // 3) Timeout cancellation -> CANCELLED, no storage
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thử lại' }));
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await page.clock.fastForward(12_000);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'CANCELLED');
    expect(await page.evaluate((k) => window.localStorage.getItem(k), V2_STORAGE_KEY)).toBeNull();

    // 4) Valid completion #1 + replay does not duplicate storage
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thử lại' }));
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await page.clock.fastForward(2800);
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('invisible-ball-summary')).toBeVisible();

    if (!isMobile) {
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'g07-completed-result.png'),
        fullPage: false,
      });
    }

    await page.getByTestId('invisible-ball-replay-btn').click();
    await page.clock.fastForward(4000);
    const storedAfter1 = JSON.parse((await page.evaluate((k) => window.localStorage.getItem(k), V2_STORAGE_KEY)) ?? 'null');
    expect(storedAfter1?.groups[0].history).toHaveLength(1);

    // 5) Retry & valid completion #2 -> comparison + 2 recent items
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await page.clock.fastForward(3100);
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('recent-attempt-item')).toHaveCount(2);

    collector.assertNoErrors('G07');
  });

  test('G08: Perfect Fill hold/release mouse/touch/keyboard, pointercancel, full auto-complete, and history', async ({
    page,
  }, testInfo) => {
    const collector = attachRuntimeErrorCollectors(page);
    const isMobile = isMobileProject(testInfo);

    await page.clock.install({ time: 1_700_000_000_000 });
    await page.goto(ROUTES.PERFECT_FILL);
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');
    await waitForCanvasReady(page, { requirePaintedPixels: true });

    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(now + 100);

    const holdBtn = page.getByTestId('perfect-fill-hold-btn');

    // 1) Pointer hold & cancel -> CANCELLED, no history
    const box = await holdBtn.boundingBox();
    expect(box).not.toBeNull();
    await holdBtn.dispatchEvent('pointerdown', {
      bubbles: true,
      isPrimary: true,
      pointerId: 1,
      pointerType: isMobile ? 'touch' : 'mouse',
      button: 0,
    });
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');
    await page.clock.fastForward(500);
    await holdBtn.dispatchEvent('pointercancel', {
      bubbles: true,
      isPrimary: true,
      pointerId: 1,
      pointerType: isMobile ? 'touch' : 'mouse',
    });
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'CANCELLED');
    expect(await page.evaluate((k) => window.localStorage.getItem(k), V2_STORAGE_KEY)).toBeNull();

    // 2) Full capacity auto-completion at 10,000ms
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thử lại' }));
    await holdBtn.dispatchEvent('pointerdown', {
      bubbles: true,
      isPrimary: true,
      pointerId: 2,
      pointerType: isMobile ? 'touch' : 'mouse',
      button: 0,
    });
    await page.clock.fastForward(10_050);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('perfect-fill-summary')).toContainText('100%');

    // 3) Keyboard hold & release (underfill / valid completion)
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await holdBtn.focus();
    await page.keyboard.down('Space');
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');
    await page.clock.fastForward(2500);
    await page.keyboard.up('Space');
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('perfect-fill-summary')).toContainText('25%');

    if (!isMobile) {
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'g08-completed-result.png'),
        fullPage: false,
      });
    }

    // 4) Second keyboard attempt -> recent history 2 items & comparison or record improvement
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await holdBtn.focus();
    await page.keyboard.down('Space');
    await page.clock.fastForward(4200);
    await page.keyboard.up('Space');
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('recent-attempt-item')).toHaveCount(2);

    // 5) Third keyboard attempt -> guarantees 3 recent items and visible previous comparison
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await holdBtn.focus();
    await page.keyboard.down('Space');
    await page.clock.fastForward(1500);
    await page.keyboard.up('Space');
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('recent-attempt-item')).toHaveCount(3);
    const hasCompOrImprove =
      (await page.getByTestId('previous-attempt-comparison').count()) > 0 ||
      (await page.getByTestId('record-improvement').count()) > 0;
    expect(hasCompOrImprove).toBe(true);

    collector.assertNoErrors('G08');
  });
});
