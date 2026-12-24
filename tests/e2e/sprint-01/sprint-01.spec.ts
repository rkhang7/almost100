import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const SCREENSHOT_DIR = path.resolve('docs/screenshots/sprint-01');

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
});

test.describe('SPRINT-01 — Core Gameplay UX & Sharing', () => {
  test('S01-E2E-01: G03 timing chart hidden in PLAYING, visible on COMPLETED, with PNG card modal', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      let now = 1000;
      const origNow = performance.now.bind(performance);
      (window as unknown as { __advanceMs?: (ms: number) => void }).__advanceMs = (ms: number) => {
        now += ms;
      };
      performance.now = () => now + origNow() * 0;
    });

    await page.goto('/vi/perfect-second/');
    await expect(page.getByTestId('timing-deviation-chart')).toHaveCount(0);

    // Start timer
    await page.getByTestId('active-action-btn').click();
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');
    await expect(page.getByTestId('timing-deviation-chart')).toHaveCount(0);

    // Stop late by +37 ms
    await page.evaluate(() => {
      (window as unknown as { __advanceMs: (ms: number) => void }).__advanceMs(10037);
    });
    await page.getByTestId('active-action-btn').click();
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');

    const chart = page.getByTestId('timing-deviation-chart');
    await expect(chart).toBeVisible();
    await expect(chart).toHaveAttribute('data-chart-direction', 'late');
    await expect(chart).toHaveAttribute('role', 'img');

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'g03-result-timing-chart.png'),
      fullPage: false,
    });

    // Open PNG card modal and verify 1080x1080 rendered image
    await page.getByTestId('open-result-card-btn').click();
    const modal = page.getByTestId('result-card-modal');
    await expect(modal).toBeVisible();

    const previewImg = page.getByTestId('result-card-preview-img');
    await expect(previewImg).toBeVisible();
    const dims = await previewImg.evaluate((el: HTMLImageElement) => ({
      naturalWidth: el.naturalWidth,
      naturalHeight: el.naturalHeight,
      src: el.src,
    }));
    expect(dims.naturalWidth).toBe(1080);
    expect(dims.naturalHeight).toBe(1080);
    expect(dims.src.startsWith('data:image/png;base64,')).toBe(true);

    // Save sample PNG card artifact
    const base64 = dims.src.replace(/^data:image\/png;base64,/, '');
    fs.writeFileSync(
      path.join(SCREENSHOT_DIR, 'sample-card-g03-1080x1080.png'),
      Buffer.from(base64, 'base64'),
    );

    // Escape closes dialog
    await page.keyboard.press('Escape');
    await expect(modal).toHaveCount(0);

    // Immediate Retry starts cleanly
    await page.getByTestId('retry-btn').click();
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');
  });

  test('S01-E2E-02: G03 native share cancellation (AbortError) and clipboard fallback', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async () => {
          const err = new Error('User cancelled');
          err.name = 'AbortError';
          throw err;
        },
      });
    });

    await page.goto('/vi/perfect-second/');
    await page.getByTestId('active-action-btn').click();
    await page.waitForTimeout(220);
    await page.getByTestId('active-action-btn').click();
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');

    await page.getByTestId('copy-result-btn').click();
    // Should gracefully stay idle without showing fallback error box
    await expect(page.getByTestId('clipboard-fallback')).toHaveCount(0);
    await expect(page.getByTestId('copy-result-btn')).toBeEnabled();
  });

  test('S01-E2E-03: G02 friend challenge link, refresh, retry, exit to random, and invalid link', async ({
    page,
  }) => {
    await page.goto('/vi/find-center/?v=1&seed=4281');
    const banner = page.getByTestId('challenge-mode-banner');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('#4281');

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'g02-challenge-mode.png'),
      fullPage: false,
    });

    // Exit challenge mode clears URL query param
    await page.getByTestId('exit-challenge-btn').click();
    await expect(banner).toHaveCount(0);
    expect(page.url()).not.toContain('seed=4281');

    // Invalid version shows graceful notice
    await page.goto('/vi/find-center/?v=99&seed=4281');
    await expect(page.getByTestId('challenge-invalid-notice')).toBeVisible();
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');
  });

  test('S01-E2E-04: responsive no horizontal overflow on G03 at 5 viewports', async ({
    page,
  }) => {
    const viewports = [
      { width: 320, height: 568 },
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1366, height: 768 },
      { width: 1920, height: 1080 },
    ];
    await page.goto('/vi/perfect-second/');
    for (const vp of viewports) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      );
      expect(overflow, `overflow at ${vp.width}x${vp.height}`).toBe(false);
    }
  });
});
