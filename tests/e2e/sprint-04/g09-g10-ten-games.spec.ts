import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import {
  simulateVisibilityHidden,
  tapOrClickLocator,
  waitForCanvasReady,
} from '../helpers/interaction';
import { EXPECTED_RELEASED_GAMES, ROUTES } from '../helpers/routes';
import { attachRuntimeErrorCollectors } from '../helpers/runtime';
import { isMobileProject } from '../helpers/screenshots';
import { V2_STORAGE_KEY } from '../helpers/storage';
import { generateSameSizeChallenge } from '../../../src/games/same-size/challenge';

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots/sprint-04');

test.beforeAll(async ({ request }) => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  for (const route of [
    ROUTES.HOME,
    ROUTES.COLOR_MATCH,
    ROUTES.SAME_SIZE,
    ROUTES.BEST,
  ]) {
    await request.get(route);
  }
});

function parseRgbString(css: string): { r: number; g: number; b: number } {
  const m = css.match(/rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/);
  if (!m) throw new Error(`Unexpected RGB CSS value: ${css}`);
  return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]) };
}

test.describe('Sprint 04 Gate B — G09 Color Match, G10 Same Size & 10-Game Integration', () => {
  test('TEN-GAMES-01: homepage shows all 10 games with balanced layout, wraparound nav, and zero overflow across 5 viewports', async ({
    page,
  }, testInfo) => {
    const collector = attachRuntimeErrorCollectors(page);
    const isMobile = isMobileProject(testInfo);

    await page.goto(ROUTES.HOME);
    const grid = page.getByTestId('home-games-grid');
    await expect(grid).toBeVisible();
    await expect(grid.locator('article')).toHaveCount(10);
    await expect(grid.locator('a[href^="/vi/"]')).toHaveCount(
      EXPECTED_RELEASED_GAMES.length,
    );

    for (const game of EXPECTED_RELEASED_GAMES) {
      const card = grid.locator(`article:has(a[href="${game.url}"])`);
      await expect(card).toHaveCount(1);
      await expect(card.getByRole('heading', { name: game.title })).toBeVisible();
    }

    if (!isMobile) {
      await page.setViewportSize({ width: 1366, height: 768 });
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'home-10games-desktop.png'),
        fullPage: true,
      });

      const viewports = [
        { width: 320, height: 568 },
        { width: 390, height: 844 },
        { width: 768, height: 1024 },
        { width: 1366, height: 768 },
        { width: 1920, height: 1080 },
      ];
      for (const vp of viewports) {
        await page.setViewportSize(vp);
        for (const route of [ROUTES.HOME, ROUTES.COLOR_MATCH, ROUTES.SAME_SIZE, ROUTES.BEST]) {
          await page.goto(route);
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth > window.innerWidth + 1,
          );
          expect(overflow, `Overflow at ${vp.width}x${vp.height} on ${route}`).toBe(false);
        }
      }
    } else {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'home-10games-mobile.png'),
        fullPage: true,
      });
    }

    // Verify next-game wraparound from G10 (last game) back to G01 (first game)
    await page.goto(ROUTES.SAME_SIZE);
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
    await page.clock.install({ time: 1_700_000_000_000 });
    await page.goto(ROUTES.SAME_SIZE);
    await waitForCanvasReady(page, { requirePaintedPixels: true });
    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(now + 100);
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await page.clock.fastForward(2100);
    await expect(page.getByTestId('same-size-slider')).toBeVisible();
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await expect(page.getByTestId('result-panel')).toBeVisible();
    const nextLink = page.getByTestId('next-game-link');
    await expect(nextLink).toHaveAttribute('href', ROUTES.PERFECT_CIRCLE);
    await expect(nextLink).toContainText('Vẽ vòng tròn');

    collector.assertNoErrors('TEN-GAMES-01');
  });

  test('G09: Color Match gameplay, no leakage, normal & exact match, history, PNG card, and reload persistence', async ({
    page,
  }, testInfo) => {
    const collector = attachRuntimeErrorCollectors(page);
    const isMobile = isMobileProject(testInfo);

    await page.goto(ROUTES.COLOR_MATCH);
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();

    const targetSwatch = page.getByTestId('color-match-target-swatch');
    const playerSwatch = page.getByTestId('color-match-player-swatch');
    await expect(targetSwatch).toBeVisible();
    await expect(playerSwatch).toBeVisible();

    // Swatches must have equal sizes
    const tBox = await targetSwatch.boundingBox();
    const pBox = await playerSwatch.boundingBox();
    expect(Math.abs(tBox!.width - pBox!.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(tBox!.height - pBox!.height)).toBeLessThanOrEqual(1);

    // No target HEX or RGB text leakage while PLAYING
    const targetRgbCss = await targetSwatch.evaluate(
      (el) => getComputedStyle(el).backgroundColor,
    );
    const target = parseRgbString(targetRgbCss);
    const bodyText = await page.locator('main').innerText();
    expect(bodyText).not.toMatch(/#[0-9A-Fa-f]{6}/);
    expect(bodyText).not.toContain(`rgb(${target.r}, ${target.g}, ${target.b})`);

    if (!isMobile) {
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'g09-gameplay.png'),
        fullPage: false,
      });
    }

    // Round 1: intentional off-by-1/2 near match -> NOT 100%
    const rSlider = page.getByTestId('color-match-slider-r');
    const gSlider = page.getByTestId('color-match-slider-g');
    const bSlider = page.getByTestId('color-match-slider-b');
    await rSlider.fill(String(Math.min(255, Math.max(0, target.r + (target.r < 250 ? 2 : -2)))));
    await gSlider.fill(String(target.g));
    await bSlider.fill(String(target.b));

    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('color-match-summary')).toBeVisible();
    await expect(page.getByTestId('color-match-channel-diffs')).toBeVisible();
    expect(await page.getByTestId('result-score').textContent()).not.toBe('100,00%');
    await expect(page.getByTestId('recent-attempt-item')).toHaveCount(1);

    if (!isMobile) {
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'g09-normal-result.png'),
        fullPage: false,
      });
    }

    // Round 2: exact match -> 100,00% and NO corrective advice
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    const target2 = parseRgbString(
      await targetSwatch.evaluate((el) => getComputedStyle(el).backgroundColor),
    );
    await rSlider.fill(String(target2.r));
    await gSlider.fill(String(target2.g));
    await bSlider.fill(String(target2.b));
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));

    await expect(page.getByTestId('result-score')).toHaveText('100,00%');
    await expect(page.getByTestId('color-match-channel-diffs')).toHaveCount(0);
    await expect(page.getByTestId('recent-attempt-item')).toHaveCount(2);

    if (!isMobile) {
      await page.waitForTimeout(350);
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'g09-exact-match.png'),
        fullPage: false,
      });

      // Open PNG result card modal and save card image evidence
      await page.getByTestId('open-result-card-btn').click();
      await expect(page.getByTestId('result-card-preview-img')).toBeVisible();
      const dataUrl = await page
        .getByTestId('result-card-preview-img')
        .getAttribute('src');
      expect(dataUrl?.startsWith('data:image/png;base64,')).toBe(true);
      const base64 = dataUrl!.replace('data:image/png;base64,', '');
      fs.writeFileSync(
        path.join(SCREENSHOT_DIR, 'g09-achievement-card.png'),
        Buffer.from(base64, 'base64'),
      );
      await page.getByTestId('result-card-close-btn').click();
    }

    // Reload persistence check
    await page.reload();
    await expect(page.getByTestId('personal-best-value')).toHaveText('100,00%');

    // Verify no duplicate history
    const stored = JSON.parse(
      (await page.evaluate((k) => window.localStorage.getItem(k), V2_STORAGE_KEY)) ?? 'null',
    );
    expect(stored?.groups[0].history).toHaveLength(2);

    collector.assertNoErrors('G09');
  });

  test('G10: Same Size memorizing/adjusting phases, deterministic clock, keyboard steps, resize & hidden-tab cancel, PNG card', async ({
    page,
  }, testInfo) => {
    const collector = attachRuntimeErrorCollectors(page);
    const isMobile = isMobileProject(testInfo);

    await page.clock.install({ time: 1_700_000_000_000 });
    await page.goto(ROUTES.SAME_SIZE);
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');
    await waitForCanvasReady(page, { requirePaintedPixels: true });

    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(now + 100);

    // 1) Start -> MEMORIZING (slider hidden, target visible)
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');
    await expect(page.getByTestId('same-size-slider')).toHaveCount(0);
    await expect(page.locator('[data-same-size-phase="MEMORIZING"]')).toBeVisible();

    if (!isMobile) {
      await page.clock.runFor(60);
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'g10-memorizing.png'),
        fullPage: false,
      });
    }

    // At 1999ms: still MEMORIZING (60ms elapsed during desktop screenshot above + 1939ms = 1999ms)
    await page.clock.fastForward(isMobile ? 1999 : 1939);
    await expect(page.locator('[data-same-size-phase="MEMORIZING"]')).toBeVisible();
    await expect(page.getByTestId('same-size-slider')).toHaveCount(0);

    // At 2000ms: transitions to ADJUSTING (slider appears, NO target leakage)
    await page.clock.fastForward(1);
    await expect(page.locator('[data-same-size-phase="ADJUSTING"]')).toBeVisible();
    const slider = page.getByTestId('same-size-slider');
    await expect(slider).toBeVisible();

    if (!isMobile) {
      await page.clock.runFor(60);
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'g10-adjusting.png'),
        fullPage: false,
      });
    }

    // Keyboard ±1 and Shift ±10 verification
    const initialVal = Number(await slider.inputValue());
    await slider.focus();
    await page.keyboard.press('ArrowRight');
    expect(Number(await slider.inputValue())).toBe(Math.min(400, initialVal + 1));
    await page.keyboard.press('Shift+ArrowRight');
    expect(Number(await slider.inputValue())).toBe(Math.min(400, initialVal + 11));

    // Confirm valid round #1
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('same-size-summary')).toBeVisible();

    if (!isMobile) {
      await page.clock.runFor(450);
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'g10-completed-overlay.png'),
        fullPage: false,
      });

      // Overlay toggle
      await page.getByTestId('same-size-overlay-toggle').click();
      await expect(page.getByTestId('same-size-overlay-toggle')).toContainText('Hiện');
      await page.getByTestId('same-size-overlay-toggle').click();

      // PNG card evidence
      await page.getByTestId('open-result-card-btn').click();
      await expect(page.getByTestId('result-card-preview-img')).toBeVisible();
      const dataUrl = await page
        .getByTestId('result-card-preview-img')
        .getAttribute('src');
      expect(dataUrl?.startsWith('data:image/png;base64,')).toBe(true);
      fs.writeFileSync(
        path.join(SCREENSHOT_DIR, 'g10-achievement-card.png'),
        Buffer.from(dataUrl!.replace('data:image/png;base64,', ''), 'base64'),
      );
      await page.getByTestId('result-card-close-btn').click();
    }

    // 2) Hidden tab cancellation -> CANCELLED, no extra history
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
    await page.clock.fastForward(500);
    await simulateVisibilityHidden(page);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'CANCELLED');

    // 3) Resize cancellation during ADJUSTING -> CANCELLED, no extra history
    if (!isMobile) {
      await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thử lại' }));
      await tapOrClickLocator(page, isMobile, page.getByTestId('active-action-btn'));
      await page.clock.fastForward(2100);
      await expect(page.locator('[data-same-size-phase="ADJUSTING"]')).toBeVisible();
      await page.setViewportSize({ width: 900, height: 700 });
      await page.clock.runFor(60);
      await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'CANCELLED');
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'g10-resize-cancelled.png'),
        fullPage: false,
      });
      await page.setViewportSize({ width: 1366, height: 768 });
    }

    // Confirm only 1 valid attempt stored
    const stored = JSON.parse(
      (await page.evaluate((k) => window.localStorage.getItem(k), V2_STORAGE_KEY)) ?? 'null',
    );
    expect(stored?.groups[0].history).toHaveLength(1);

    // Check 10-game Personal Records screenshot
    if (!isMobile) {
      await page.goto(ROUTES.BEST);
      await expect(
        page.getByRole('heading', { level: 1, name: 'Kỷ lục cá nhân' }),
      ).toBeVisible();
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'records-10games.png'),
        fullPage: true,
      });
    }

    collector.assertNoErrors('G10');
  });
});
