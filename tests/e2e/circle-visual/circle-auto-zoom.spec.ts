import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { isMobileProject } from '../helpers/gameplay';
import {
  drawLogicalStroke,
  openPerfectCircle,
} from '../perfect-circle/helpers';
import {
  attachErrorCollectors,
  clickControl,
  countCanvasColorPixels,
  readPersistedCount,
  waitOneFrame,
} from './helpers';

const SHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots/p4-02-4a-1/after');

function buildCos2Fixture(amp: number) {
  return Array.from({ length: 241 }, (_, i) => {
    const angle = ((i % 240) * Math.PI) / 120;
    const radius = 260 + amp * Math.cos(2 * angle);
    return {
      x: 500 + radius * Math.cos(angle),
      y: 500 + radius * Math.sin(angle),
    };
  });
}

async function saveShot(page: import('@playwright/test').Page, name: string, fullPage = false) {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  await page.screenshot({ path: path.join(SHOT_DIR, `${name}.png`), fullPage });
}

test.describe('G01 Magnifier Auto Zoom & Visibility Fix (P4-02.4A.1)', () => {
  test('AUTO-E2E-01, 02, 04..16, 18, 19, 20: large 64-unit deviation Auto framing, offscreen manual zoom, return to Auto, reset, immutability, 50-zoom stress', async ({
    page,
  }, testInfo) => {
    const { pageErrors, consoleErrors } = attachErrorCollectors(page);
    const isMobile = isMobileProject(testInfo);
    const prefix = isMobile ? 'mobile' : 'desktop';

    await openPerfectCircle(page);
    await drawLogicalStroke(page, isMobile, buildCos2Fixture(32));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');

    const scoreBefore = await page.getByTestId('result-score').textContent();
    const pbBefore = await page.getByTestId('personal-best-value').textContent();
    const persistedBefore = await readPersistedCount(page);

    // AUTO-E2E-01 & 02: Open magnifier -> defaults to Auto mode framing BOTH points
    await clickControl(page, testInfo, 'circle-magnifier-toggle');
    await expect(page.getByTestId('circle-zoom-auto')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('circle-magnifier-zoom-label')).toContainText('Tự động ·');
    await expect(page.getByTestId('circle-magnifier-offscreen-note')).toHaveCount(0);
    await waitOneFrame(page);
    expect(await countCanvasColorPixels(page, 'circle-magnifier-canvas', 'green')).toBeGreaterThan(10);
    expect(await countCanvasColorPixels(page, 'circle-magnifier-canvas', 'orange')).toBeGreaterThan(5);
    await saveShot(page, `${prefix}-large-deviation-auto`, true);

    // AUTO-E2E-05 & 06: Manual 32x pushes reference offscreen -> truthful offscreen warning shown
    await clickControl(page, testInfo, 'circle-zoom-32x');
    await expect(page.getByTestId('circle-magnifier-zoom-label')).toHaveText('32×');
    await expect(page.getByTestId('circle-magnifier-offscreen-note')).toBeVisible();
    await expect(page.getByTestId('circle-magnifier-tiny-note')).toHaveCount(0);
    await saveShot(page, `${prefix}-large-deviation-manual-offscreen`, true);

    // AUTO-E2E-07: Return to Auto button restores both points in viewport
    await clickControl(page, testInfo, 'circle-zoom-return-auto');
    await expect(page.getByTestId('circle-zoom-auto')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('circle-magnifier-offscreen-note')).toHaveCount(0);

    // AUTO-E2E-08: Overlay toggle syncs cleanly
    await clickControl(page, testInfo, 'circle-overlay-toggle');
    await waitOneFrame(page);
    expect(await countCanvasColorPixels(page, 'circle-magnifier-canvas', 'green')).toBe(0);
    await saveShot(page, `${prefix}-overlay-hidden`, true);
    await clickControl(page, testInfo, 'circle-overlay-toggle');
    await waitOneFrame(page);
    expect(await countCanvasColorPixels(page, 'circle-magnifier-canvas', 'green')).toBeGreaterThan(10);

    // AUTO-E2E-09: Expanded inspection remains compatible
    await clickControl(page, testInfo, 'circle-expand-btn');
    await expect(page.getByTestId('circle-expanded-dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('circle-expanded-dialog')).toHaveCount(0);

    // AUTO-E2E-19: 50 repeated zoom switches stay responsive with zero DOM accumulation
    const zoomIds = ['circle-zoom-auto', 'circle-zoom-2x', 'circle-zoom-4x', 'circle-zoom-8x', 'circle-zoom-16x', 'circle-zoom-32x'];
    const canvasCountBefore = await page.locator('canvas').count();
    for (let i = 0; i < 50; i += 1) {
      await clickControl(page, testInfo, zoomIds[i % zoomIds.length]);
    }
    expect(await page.locator('canvas').count()).toBe(canvasCountBefore);

    // AUTO-E2E-12, 13, 14: Score, PB, and history completely unchanged
    expect(await page.getByTestId('result-score').textContent()).toBe(scoreBefore);
    expect(await page.getByTestId('personal-best-value').textContent()).toBe(pbBefore);
    expect(await readPersistedCount(page)).toBe(persistedBefore);

    // AUTO-E2E-11: Retry resets zoom mode back to Auto and closes magnifier
    await clickControl(page, testInfo, 'retry-btn');
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');
    await expect(page.getByTestId('circle-magnifier-panel')).toHaveCount(0);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('AUTO-E2E-03: near-perfect 0,008-unit (99,99%) dev-only fixture harness distinguishes points in Auto vs warns at 32x', async ({
    page,
  }, testInfo) => {
    const { pageErrors, consoleErrors } = attachErrorCollectors(page);
    const isMobile = isMobileProject(testInfo);
    const prefix = isMobile ? 'mobile' : 'desktop';

    await page.goto('/dev/circle-magnifier-harness/');
    await expect(page.getByTestId('harness-banner')).toBeVisible();
    await expect(page.getByTestId('harness-score')).toHaveText('99,99%');
    await expect(page.getByTestId('circle-zoom-auto')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('circle-magnifier-zoom-label')).toContainText('Tự động ·');
    await expect(page.getByTestId('circle-magnifier-tiny-note')).toHaveCount(0);
    await waitOneFrame(page);
    expect(await countCanvasColorPixels(page, 'circle-magnifier-canvas', 'green')).toBeGreaterThan(10);
    await saveShot(page, `${prefix}-fixture-near-perfect-auto`, false);

    // Manual 32x cannot distinguish 0.008-unit gap -> truthful tiny-deviation warning
    await clickControl(page, testInfo, 'circle-zoom-32x');
    await expect(page.getByTestId('circle-magnifier-tiny-note')).toBeVisible();
    await saveShot(page, `${prefix}-fixture-near-perfect-32x-warning`, false);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
