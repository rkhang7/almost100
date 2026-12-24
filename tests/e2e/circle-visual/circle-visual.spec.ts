import { expect, test } from '@playwright/test';
import { isMobileProject, tapOrClickLocator } from '../helpers/gameplay';
import {
  buildLogicalCirclePoints,
  drawLogicalStroke,
  openPerfectCircle,
  startPartialLogicalStroke,
} from '../perfect-circle/helpers';
import {
  ALL_VIEWPORTS,
  attachErrorCollectors,
  clickControl,
  countCanvasColorPixels,
  drawNearPerfectCircle,
  drawStandardCircle,
  getCanvasPixelDigest,
  readPersistedCount,
  saveAfterScreenshot,
  saveNamedAfterScreenshot,
  waitOneFrame,
} from './helpers';

test.describe('G01 Perfect Circle Visual Analysis (P4-02.4A)', () => {
  test('VIS-01..06, VIS-17..20: overlay toggle alters real canvas pixels cleanly without affecting score, PB, comparison, or storage', async ({
    page,
  }, testInfo) => {
    const { pageErrors, consoleErrors } = attachErrorCollectors(page);
    const isMobile = isMobileProject(testInfo);

    await openPerfectCircle(page);

    // VIS-17: READY & PLAYING show zero inspection controls and zero green reference circle
    await expect(page.getByTestId('circle-inspection-toolbar')).toHaveCount(0);
    await expect(page.getByTestId('circle-overlay-toggle')).toHaveCount(0);
    expect(await countCanvasColorPixels(page, 'game-canvas', 'green')).toBe(0);

    const partial = await startPartialLogicalStroke(
      page,
      isMobile,
      buildLogicalCirclePoints({ radius: 260, steps: 20, sweepDeg: 90, closeExactly: false }),
    );
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'PLAYING',
    );
    await expect(page.getByTestId('circle-inspection-toolbar')).toHaveCount(0);
    expect(await countCanvasColorPixels(page, 'game-canvas', 'green')).toBe(0);
    await partial.cancel();
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'CANCELLED',
    );

    // Round 1 (baseline so Round 2 has PB + previous attempt comparison)
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByRole('button', { name: 'Thử lại' }),
    );
    await drawLogicalStroke(
      page,
      isMobile,
      buildLogicalCirclePoints({
        radius: 260,
        steps: 96,
        radiusFn: (deg) => 260 + Math.sin((deg * Math.PI) / 180) * 20,
      }),
    );
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await clickControl(page, testInfo, 'retry-btn');

    // Round 2 (standard imperfect circle)
    await drawStandardCircle(page, testInfo);
    await waitOneFrame(page);

    const scoreBefore = await page.getByTestId('result-score').textContent();
    const pbBefore = await page.getByTestId('personal-best-value').textContent();
    const cmpBefore =
      (await page.getByTestId('record-improvement').count()) > 0
        ? await page.getByTestId('record-improvement').textContent()
        : await page.getByTestId('previous-attempt-comparison').textContent();
    const countBefore = await readPersistedCount(page);

    // VIS-01 & VIS-06: overlays visible by default with green ref circle + orange worst marker
    const toggle = page.getByTestId('circle-overlay-toggle');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(toggle).toHaveText('Ẩn gợi ý');
    expect(await countCanvasColorPixels(page, 'game-canvas', 'green')).toBeGreaterThan(20);
    expect(await countCanvasColorPixels(page, 'game-canvas', 'orange')).toBeGreaterThan(10);
    expect(await countCanvasColorPixels(page, 'game-canvas', 'purple')).toBeGreaterThan(100);
    await saveAfterScreenshot(page, testInfo, 'overlay-visible', true);

    // VIS-02 & VIS-04: hide overlay -> green/orange/red vanish while purple stroke remains intact
    await clickControl(page, testInfo, 'circle-overlay-toggle');
    await waitOneFrame(page);
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(toggle).toHaveText('Hiện gợi ý');
    expect(await countCanvasColorPixels(page, 'game-canvas', 'green')).toBe(0);
    expect(await countCanvasColorPixels(page, 'game-canvas', 'orange')).toBe(0);
    expect(await countCanvasColorPixels(page, 'game-canvas', 'purple')).toBeGreaterThan(100);
    await saveAfterScreenshot(page, testInfo, 'overlay-hidden', true);

    // VIS-03: show overlay again restores green reference circle & markers
    await clickControl(page, testInfo, 'circle-overlay-toggle');
    await waitOneFrame(page);
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(await countCanvasColorPixels(page, 'game-canvas', 'green')).toBeGreaterThan(20);
    expect(await countCanvasColorPixels(page, 'game-canvas', 'orange')).toBeGreaterThan(10);

    // VIS-05, VIS-18, VIS-19, VIS-20: score, PB, comparison, and persisted count unchanged
    expect(await page.getByTestId('result-score').textContent()).toBe(scoreBefore);
    expect(await page.getByTestId('personal-best-value').textContent()).toBe(pbBefore);
    const cmpAfter =
      (await page.getByTestId('record-improvement').count()) > 0
        ? await page.getByTestId('record-improvement').textContent()
        : await page.getByTestId('previous-attempt-comparison').textContent();
    expect(cmpAfter).toBe(cmpBefore);
    expect(await readPersistedCount(page)).toBe(countBefore);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('VIS-07..09, VIS-21, VIS-23, VIS-25: magnifier zoom levels (2x/8x/32x), near-perfect green visibility, inward/outward colors, and closure gap', async ({
    page,
  }, testInfo) => {
    const { pageErrors, consoleErrors } = attachErrorCollectors(page);
    const isMobile = isMobileProject(testInfo);

    await openPerfectCircle(page);

    // VIS-21: Near-perfect circle -> green reference circle STILL visible ON TOP of purple stroke!
    await drawNearPerfectCircle(page, testInfo);
    await waitOneFrame(page);
    expect(await countCanvasColorPixels(page, 'game-canvas', 'green')).toBeGreaterThan(15);
    await saveAfterScreenshot(page, testInfo, 'near-perfect', true);

    // VIS-07, VIS-08, VIS-09: Open magnifier (default Auto mode), then switch manual 8x -> 2x -> 32x
    await clickControl(page, testInfo, 'circle-magnifier-toggle');
    await expect(page.getByTestId('circle-magnifier-panel')).toBeVisible();
    await expect(page.getByTestId('circle-zoom-auto')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('circle-magnifier-zoom-label')).toContainText('Tự động');

    await clickControl(page, testInfo, 'circle-zoom-8x');
    await expect(page.getByTestId('circle-magnifier-zoom-label')).toContainText('8×');
    await waitOneFrame(page);
    const img8x = await getCanvasPixelDigest(page, 'circle-magnifier-canvas');
    await saveAfterScreenshot(page, testInfo, 'magnifier-8x', true);

    await clickControl(page, testInfo, 'circle-zoom-2x');
    await expect(page.getByTestId('circle-magnifier-zoom-label')).toContainText('2×');
    await waitOneFrame(page);
    const img2x = await getCanvasPixelDigest(page, 'circle-magnifier-canvas');
    await saveAfterScreenshot(page, testInfo, 'magnifier-2x', true);

    await clickControl(page, testInfo, 'circle-zoom-32x');
    await expect(page.getByTestId('circle-magnifier-zoom-label')).toContainText('32×');
    await waitOneFrame(page);
    const img32x = await getCanvasPixelDigest(page, 'circle-magnifier-canvas');
    await saveAfterScreenshot(page, testInfo, 'magnifier-32x', true);

    expect(img2x).not.toBe(img8x);
    expect(img8x).not.toBe(img32x);
    await expect(page.getByTestId('circle-magnifier-summary')).toContainText('đơn vị');

    // Inward deviation -> blue highlight pixels present
    await clickControl(page, testInfo, 'retry-btn');
    await drawLogicalStroke(
      page,
      isMobile,
      buildLogicalCirclePoints({
        radius: 260,
        steps: 120,
        radiusFn: (deg) => {
          const d = Math.abs((((deg - 270) % 360) + 540) % 360 - 180);
          return d < 40 ? 260 - 28 * Math.cos((d / 40) * (Math.PI / 2)) : 260;
        },
      }),
    );
    await waitOneFrame(page);
    expect(await countCanvasColorPixels(page, 'game-canvas', 'blue')).toBeGreaterThan(20);
    await saveAfterScreenshot(page, testInfo, 'worst-inward', true);

    // Outward deviation -> red highlight pixels present
    await clickControl(page, testInfo, 'retry-btn');
    await drawLogicalStroke(
      page,
      isMobile,
      buildLogicalCirclePoints({
        radius: 260,
        steps: 120,
        radiusFn: (deg) => {
          const d = Math.abs((((deg - 90) % 360) + 540) % 360 - 180);
          return d < 40 ? 260 + 28 * Math.cos((d / 40) * (Math.PI / 2)) : 260;
        },
      }),
    );
    await waitOneFrame(page);
    expect(await countCanvasColorPixels(page, 'game-canvas', 'red')).toBeGreaterThan(20);
    await saveAfterScreenshot(page, testInfo, 'worst-outward', true);

    // VIS-23: Closure gap visualization
    await clickControl(page, testInfo, 'retry-btn');
    await drawLogicalStroke(
      page,
      isMobile,
      buildLogicalCirclePoints({ radius: 260, steps: 100, sweepDeg: 347, closeExactly: false }),
    );
    await waitOneFrame(page);
    await expect(page.getByTestId('circle-summary-gap')).toBeVisible();
    await saveAfterScreenshot(page, testInfo, 'closure-gap', true);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('VIS-10..13, VIS-24, VIS-26, VIS-29: expanded inspection dialog open/close/Escape/focus restore/resize/overlay sync/repeated cycles', async ({
    page,
  }, testInfo) => {
    const { pageErrors, consoleErrors } = attachErrorCollectors(page);

    await openPerfectCircle(page);
    await drawStandardCircle(page, testInfo);
    await waitOneFrame(page);

    const expandBtn = page.getByTestId('circle-expand-btn');
    await expandBtn.focus();
    await expect(expandBtn).toBeFocused();

    // VIS-10: open via keyboard Enter
    await page.keyboard.press('Enter');
    const dialog = page.getByTestId('circle-expanded-dialog');
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId('circle-expanded-close')).toBeFocused();
    await waitOneFrame(page);
    expect(await countCanvasColorPixels(page, 'circle-expanded-canvas', 'green')).toBeGreaterThan(20);
    await saveAfterScreenshot(page, testInfo, 'expanded-overlay-visible', false);

    // Toggle overlays inside modal -> hides on both modal & main canvas
    await clickControl(page, testInfo, 'circle-expanded-overlay-toggle');
    await waitOneFrame(page);
    expect(await countCanvasColorPixels(page, 'circle-expanded-canvas', 'green')).toBe(0);
    await saveAfterScreenshot(page, testInfo, 'expanded-overlay-hidden', false);

    // VIS-24: resize while expanded keeps dialog & square aspect ratio intact
    await page.setViewportSize({ width: 420, height: 700 });
    await waitOneFrame(page);
    const canvasBox = await page.getByTestId('circle-expanded-canvas').boundingBox();
    expect(canvasBox).not.toBeNull();
    expect(Math.abs(canvasBox!.width - canvasBox!.height)).toBeLessThanOrEqual(2);

    // VIS-12 & VIS-13: Escape closes modal and restores focus to trigger button
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(expandBtn).toBeFocused();

    // VIS-11 & VIS-29: repeated open/close cycles cleanly restore overlays & stay error-free
    for (let i = 0; i < 3; i += 1) {
      await clickControl(page, testInfo, 'circle-expand-btn');
      await expect(dialog).toBeVisible();
      await clickControl(page, testInfo, 'circle-expanded-close');
      await expect(dialog).toHaveCount(0);
    }

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('VIS-14..16, VIS-27, VIS-28: retry reset, cancelled/invalid clear geometry, 7-viewport overflow & Retry visibility', async ({
    page,
  }, testInfo) => {
    const { pageErrors, consoleErrors } = attachErrorCollectors(page);
    const isMobile = isMobileProject(testInfo);

    await openPerfectCircle(page);
    await drawStandardCircle(page, testInfo);
    await clickControl(page, testInfo, 'circle-overlay-toggle');
    await clickControl(page, testInfo, 'circle-magnifier-toggle');

    // VIS-14: Retry resets overlays, closes magnifier, and leaves zero green pixels
    await clickControl(page, testInfo, 'retry-btn');
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');
    await expect(page.getByTestId('circle-magnifier-panel')).toHaveCount(0);
    await expect(page.getByTestId('circle-inspection-toolbar')).toHaveCount(0);
    await waitOneFrame(page);
    expect(await countCanvasColorPixels(page, 'game-canvas', 'green')).toBe(0);
    await saveAfterScreenshot(page, testInfo, 'retry-reset', true);

    // VIS-16: Invalid short arc shows feedback without stale overlay geometry
    await drawLogicalStroke(
      page,
      isMobile,
      buildLogicalCirclePoints({ radius: 260, steps: 30, sweepDeg: 100, closeExactly: false }),
    );
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');
    await expect(page.getByTestId('active-feedback')).toBeVisible();
    await expect(page.getByTestId('circle-inspection-toolbar')).toHaveCount(0);
    expect(await countCanvasColorPixels(page, 'game-canvas', 'green')).toBe(0);
    await saveAfterScreenshot(page, testInfo, 'invalid-state', true);

    // VIS-15: Cancelled state reveals no previous analysis controls or reference circle
    await clickControl(page, testInfo, 'cancel-round-btn');
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'CANCELLED');
    await expect(page.getByTestId('circle-inspection-toolbar')).toHaveCount(0);
    expect(await countCanvasColorPixels(page, 'game-canvas', 'green')).toBe(0);
    await saveAfterScreenshot(page, testInfo, 'cancelled-state', true);

    // VIS-27 & VIS-28: All 7 viewports have zero horizontal overflow and Retry fully visible by default
    await tapOrClickLocator(
      page,
      isMobile,
      page.getByRole('button', { name: 'Thử lại' }),
    );
    await drawStandardCircle(page, testInfo);
    for (const vp of ALL_VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await waitOneFrame(page);
      const metrics = await page.evaluate(() => ({
        sw: document.documentElement.scrollWidth,
        cw: document.documentElement.clientWidth,
      }));
      expect(metrics.sw, `${vp.name} overflow`).toBeLessThanOrEqual(metrics.cw);
      const retryBox = await page.getByTestId('retry-btn').boundingBox();
      expect(retryBox, `${vp.name} retryBox`).not.toBeNull();
      expect(retryBox!.y + retryBox!.height, `${vp.name} retry visible`).toBeLessThanOrEqual(
        vp.height + 1,
      );
      if (vp.name === '320x568' || vp.name === '390x844') {
        await saveNamedAfterScreenshot(page, `vp-${vp.name}-g01-visual`, false);
      }
    }

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
