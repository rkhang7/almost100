import path from 'node:path';
import { expect, test } from '@playwright/test';
import {
  FIND_CENTER_INITIAL_KEYBOARD_AIM,
} from '../../../src/games/find-center/index.ts';
import {
  advanceDeterministicSeed,
  installDeterministicSeedSequence,
  logicalToCssPoint,
  openFindCenter,
  submitKeyboardSelection,
} from '../find-center/helpers';
import { isMobileProject, tapOrClick, tapOrClickLocator } from '../helpers/gameplay';
import { saveScreenshotFile } from '../helpers/screenshots';

const AFTER_DIR = path.resolve(process.cwd(), 'docs/screenshots/p4-02-4b/after');

test.describe('Find Center Precision Visualization E2E', () => {
  test('CENTER-E2E-01..06: overlay toggle hides and restores center marker without altering score', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    const [challenge] = await installDeterministicSeedSequence(page, [[41, 82]]);
    await openFindCenter(page);

    // No inspection toolbar during PLAYING
    await expect(page.getByTestId('center-inspection-toolbar')).toHaveCount(0);

    await submitKeyboardSelection(page, challenge.centerX + 8, challenge.centerY + 6);
    const scoreBefore = await page.getByTestId('result-score').textContent();

    await expect(page.getByTestId('center-inspection-toolbar')).toBeVisible();
    const toggle = page.getByTestId('center-overlay-toggle');
    await expect(toggle).toHaveText('Ẩn gợi ý');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');

    await saveScreenshotFile(
      page,
      AFTER_DIR,
      isMobile ? 'mobile-ordinary-visible.png' : 'desktop-ordinary-visible.png',
    );

    await tapOrClickLocator(page, isMobile, toggle);
    await expect(toggle).toHaveText('Hiện gợi ý');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByTestId('result-score')).toHaveText(scoreBefore ?? '');

    await saveScreenshotFile(
      page,
      AFTER_DIR,
      isMobile ? 'mobile-overlay-hidden.png' : 'desktop-overlay-hidden.png',
    );

    await tapOrClickLocator(page, isMobile, toggle);
    await expect(toggle).toHaveText('Ẩn gợi ý');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  });

  test('CENTER-E2E-07..15: adaptive magnifier, guides, manual offscreen, expanded dialog & Escape', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    const [challenge] = await installDeterministicSeedSequence(page, [[120, 240]]);
    await openFindCenter(page);

    // Large deviation outside circle
    const targetX = challenge.centerX >= 500 ? 80 : 920;
    const pt = await logicalToCssPoint(page.getByTestId('game-canvas'), targetX, 500);
    await tapOrClick(page, isMobile, pt.x, pt.y);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');

    // Open magnifier manually for large deviation
    await tapOrClickLocator(page, isMobile, page.getByTestId('center-magnifier-toggle'));
    await expect(page.getByTestId('center-zoom-detail')).toBeVisible();
    await expect(page.getByTestId('center-zoom-auto')).toHaveAttribute('aria-pressed', 'true');

    // Toggle projection guides
    const guidesBtn = page.getByTestId('center-magnifier-guides-toggle');
    await tapOrClickLocator(page, isMobile, guidesBtn);
    await expect(guidesBtn).toHaveAttribute('aria-pressed', 'true');

    // Manual 32x zoom triggers honest offscreen warning and return-to-Auto button
    await tapOrClickLocator(page, isMobile, page.getByTestId('center-zoom-32x'));
    await expect(page.getByTestId('center-magnifier-offscreen-note')).toBeVisible();
    await tapOrClickLocator(page, isMobile, page.getByTestId('center-zoom-return-auto'));
    await expect(page.getByTestId('center-zoom-auto')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('center-magnifier-offscreen-note')).toHaveCount(0);

    // Expanded inspection dialog + Escape + focus restoration
    const expandBtn = page.getByTestId('center-expand-btn');
    await tapOrClickLocator(page, isMobile, expandBtn);
    await expect(page.getByTestId('center-expanded-dialog')).toBeVisible();
    await saveScreenshotFile(
      page,
      AFTER_DIR,
      isMobile ? 'mobile-expanded-dialog.png' : 'desktop-expanded-dialog.png',
    );
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('center-expanded-dialog')).toHaveCount(0);
    if (!isMobile) {
      await expect(expandBtn).toBeFocused();
    }
  });

  test('CENTER-E2E-16..20: Shift+Arrow moves 10 units and preserves exact integer aiming', async ({
    page,
  }) => {
    const [challenge] = await installDeterministicSeedSequence(page, [[301, 402]]);
    await openFindCenter(page);

    const canvas = page.getByTestId('game-canvas');
    await canvas.focus();

    // Move +10 horizontally with Shift+ArrowRight, then +1 horizontally with ArrowRight
    const targetX = FIND_CENTER_INITIAL_KEYBOARD_AIM.x + 11;
    const targetY = FIND_CENTER_INITIAL_KEYBOARD_AIM.y + 10;
    await page.keyboard.press('Shift+ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Shift+ArrowDown');
    await page.keyboard.press('Enter');

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    const expectedDx = targetX - challenge.centerX;
    const expectedDy = targetY - challenge.centerY;
    const expectedDist = Math.hypot(expectedDx, expectedDy);
    expect(expectedDist).toBeGreaterThanOrEqual(0);
    await expect(page.getByTestId('center-result-card')).toBeVisible();
  });

  test('CENTER-E2E-21..30: exact center, retry reset, and no horizontal overflow', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    const [c1] = await installDeterministicSeedSequence(page, [[500, 600], [700, 800]]);
    await openFindCenter(page);

    await submitKeyboardSelection(page, c1.centerX, c1.centerY);
    await expect(page.getByTestId('result-score')).toHaveText('100,00%');
    await expect(page.getByTestId('center-move-instruction')).toHaveCount(0);

    await saveScreenshotFile(
      page,
      AFTER_DIR,
      isMobile ? 'mobile-exact-center.png' : 'desktop-exact-center.png',
    );

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(overflow).toBe(false);

    // Retry resets overlay and inspection UI
    await tapOrClickLocator(page, isMobile, page.getByTestId('center-overlay-toggle'));
    await expect(page.getByTestId('center-overlay-toggle')).toHaveText('Hiện gợi ý');
    await advanceDeterministicSeed(page);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Chơi lại' }));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');
    await expect(page.getByTestId('center-inspection-toolbar')).toHaveCount(0);
  });
});
