import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { EXPECTED_RELEASED_GAMES, ROUTES } from '../helpers/routes';
import { attachRuntimeErrorCollectors } from '../helpers/runtime';

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots/sprint-02');

test.beforeAll(async ({ request }) => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  for (const route of [
    ROUTES.HOME,
    ROUTES.PERFECT_ANGLE,
    ROUTES.BEST,
  ]) {
    await request.get(route);
  }
});

test.describe('Sprint 02 — Released Games & Sprint 01 Regressions', () => {
  test('S02-HOME-01: homepage shows all released games with zero overflow on desktop and mobile', async ({
    page,
  }) => {
    const collector = attachRuntimeErrorCollectors(page);
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(ROUTES.HOME);

    const grid = page.getByTestId('home-games-grid');
    await expect(grid).toBeVisible();
    await expect(grid.locator('a[href^="/vi/"]')).toHaveCount(
      EXPECTED_RELEASED_GAMES.length,
    );

    for (const game of EXPECTED_RELEASED_GAMES) {
      const card = grid.locator(`article:has(a[href="${game.url}"])`);
      await expect(card).toHaveCount(1);
      await expect(card.getByRole('heading', { name: game.title })).toBeVisible();
    }

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'home-desktop-games.png'),
      fullPage: true,
    });

    await page.setViewportSize({ width: 390, height: 844 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(overflow).toBe(false);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'home-mobile-games.png'),
      fullPage: true,
    });

    collector.assertNoErrors('S02-HOME-01');
  });

  test('S01-04: G02 challenge mode preserves geometry and does not pollute normal personal best', async ({
    page,
  }) => {
    const collector = attachRuntimeErrorCollectors(page);
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(ROUTES.FIND_CENTER);
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();

    // Complete a normal round first
    const canvas = page.getByTestId('game-canvas');
    await expect(canvas).toBeVisible();
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.move(box!.x + box!.width * 0.5, box!.y + box!.height * 0.5);
    await page.mouse.down();
    await page.mouse.up();
    await expect(page.getByTestId('result-panel')).toBeVisible();

    const normalStorageBefore = await page.evaluate(() =>
      window.localStorage.getItem('almost100.playful.v2'),
    );
    expect(normalStorageBefore).not.toBeNull();

    // Open challenge link with deterministic seed 4281
    await page.goto(`${ROUTES.FIND_CENTER}?v=1&seed=4281`);
    await expect(page.getByTestId('challenge-mode-banner')).toContainText('#4281');
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'g02-challenge-mode.png'),
      fullPage: false,
    });

    // Complete challenge attempt #1
    const cBox1 = await canvas.boundingBox();
    await page.mouse.move(cBox1!.x + cBox1!.width * 0.5, cBox1!.y + cBox1!.height * 0.5);
    await page.mouse.down();
    await page.mouse.up();
    await expect(page.getByTestId('result-panel')).toBeVisible();
    await expect(page.getByTestId('non-persistent-notice')).toContainText(
      'Chế độ thách đấu · Không tính vào kỷ lục cá nhân',
    );

    const score1 = await page.getByTestId('result-score').textContent();

    // Retry and complete at exact same point -> identical score confirms unchanged geometry
    await page.getByRole('button', { name: /Chơi lại/ }).click();
    await expect(page.getByTestId('challenge-mode-banner')).toContainText('#4281');
    const cBox2 = await canvas.boundingBox();
    await page.mouse.move(cBox2!.x + cBox2!.width * 0.5, cBox2!.y + cBox2!.height * 0.5);
    await page.mouse.down();
    await page.mouse.up();
    await expect(page.getByTestId('result-panel')).toBeVisible();
    const score2 = await page.getByTestId('result-score').textContent();
    expect(score2).toBe(score1);

    // Refresh and verify storage is still completely unchanged
    await page.reload();
    await expect(page.getByTestId('challenge-mode-banner')).toContainText('#4281');
    const storageAfterChallenge = await page.evaluate(() =>
      window.localStorage.getItem('almost100.playful.v2'),
    );
    expect(storageAfterChallenge).toBe(normalStorageBefore);

    // Exit challenge mode and verify normal persistence resumes
    await page.getByTestId('exit-challenge-btn').click();
    await expect(page.getByTestId('challenge-mode-banner')).toHaveCount(0);
    const cBox3 = await canvas.boundingBox();
    await page.mouse.move(cBox3!.x + cBox3!.width * 0.45, cBox3!.y + cBox3!.height * 0.55);
    await page.mouse.down();
    await page.mouse.up();
    await expect(page.getByTestId('result-panel')).toBeVisible();
    await expect(page.getByTestId('non-persistent-notice')).toHaveCount(0);

    const storageAfterNormal = await page.evaluate(() =>
      window.localStorage.getItem('almost100.playful.v2'),
    );
    expect(storageAfterNormal).not.toBe(normalStorageBefore);

    collector.assertNoErrors('S01-04');
  });

  test('S02-G04-01: Split in Half gameplay, result, overlay toggle, and screenshot', async ({
    page,
  }) => {
    const collector = attachRuntimeErrorCollectors(page);
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(ROUTES.SPLIT_IN_HALF);

    const canvas = page.getByTestId('game-canvas');
    await expect(canvas).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'g04-gameplay.png'),
      fullPage: false,
    });

    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.move(box!.x + box!.width * 0.5, box!.y + box!.height * 0.15);
    await page.mouse.down();
    await page.mouse.move(box!.x + box!.width * 0.5, box!.y + box!.height * 0.85, {
      steps: 10,
    });
    await page.mouse.up();

    await expect(page.getByTestId('result-panel')).toBeVisible();
    await expect(page.getByTestId('split-result-summary')).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'g04-result.png'),
      fullPage: false,
    });

    await page.getByTestId('split-overlay-toggle').click();
    await expect(page.getByTestId('split-overlay-toggle')).toContainText('Hiện');
    await page.getByRole('button', { name: /Chơi lại/ }).click();
    await expect(page.getByTestId('result-panel')).toHaveCount(0);

    collector.assertNoErrors('S02-G04-01');
  });

  test('S02-G05-01: Perfect Line rejects invalid short stroke and screenshots', async ({
    page,
  }) => {
    const collector = attachRuntimeErrorCollectors(page);
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(ROUTES.PERFECT_LINE);

    const canvas = page.getByTestId('game-canvas');
    await expect(canvas).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'g05-gameplay.png'),
      fullPage: false,
    });

    const box = await canvas.boundingBox();
    await page.mouse.move(box!.x + box!.width * 0.1, box!.y + box!.height * 0.1);
    await page.mouse.down();
    await page.mouse.move(box!.x + box!.width * 0.2, box!.y + box!.height * 0.2, {
      steps: 4,
    });
    await page.mouse.up();
    await expect(page.getByTestId('line-board-notice')).toBeVisible();

    collector.assertNoErrors('S02-G05-01');
  });

  test('S02-G06-01: Perfect Angle keyboard adjustment, completion, and screenshot', async ({
    page,
  }) => {
    const collector = attachRuntimeErrorCollectors(page);
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(ROUTES.PERFECT_ANGLE);

    const canvas = page.getByTestId('game-canvas');
    await expect(canvas).toBeVisible();
    await expect(page.getByTestId('angle-target-badge')).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'g06-gameplay.png'),
      fullPage: false,
    });

    await canvas.focus();
    await page.keyboard.press('Shift+ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');

    await expect(page.getByTestId('result-panel')).toBeVisible();
    await expect(page.getByTestId('angle-result-summary')).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'g06-result.png'),
      fullPage: false,
    });

    await page.goto(ROUTES.BEST);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Kỷ lục cá nhân' }),
    ).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'records-6games.png'),
      fullPage: true,
    });

    collector.assertNoErrors('S02-G06-01');
  });

  test('S02-RESP-01: zero horizontal overflow across 5 viewports on new games', async ({
    page,
  }) => {
    const viewports = [
      { width: 320, height: 568 },
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1366, height: 768 },
      { width: 1920, height: 1080 },
    ];
    for (const vp of viewports) {
      await page.setViewportSize(vp);
      for (const route of [
        ROUTES.HOME,
        ROUTES.SPLIT_IN_HALF,
        ROUTES.PERFECT_LINE,
        ROUTES.PERFECT_ANGLE,
      ]) {
        await page.goto(route);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 1,
        );
        expect(overflow, `Overflow at ${vp.width}x${vp.height} on ${route}`).toBe(
          false,
        );
      }
    }
  });
});
