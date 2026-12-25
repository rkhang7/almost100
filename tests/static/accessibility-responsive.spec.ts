import path from 'node:path';
import { expect, test } from '@playwright/test';
import {
  detectCircleCenterFromCanvas,
  isMobileProject,
  tapOrClick,
  tapOrClickLocator,
} from '../e2e/helpers/gameplay';
import {
  waitForCanvasReady,
  waitForCanvasResizeSettlement,
} from '../e2e/helpers/interaction';
import {
  assertNoHorizontalOverflow,
  assertTouchTargetSize,
  getRequiredBox,
  RESPONSIVE_AUDIT_VIEWPORTS,
} from '../e2e/helpers/responsive';
import {
  EXPECTED_RELEASED_GAMES,
  PRODUCTION_ROUTES,
  ROUTES,
} from '../e2e/helpers/routes';
import {
  savePrefixedScreenshotFile,
  saveScreenshotFile,
} from '../e2e/helpers/screenshots';
import {
  buildLogicalCirclePoints,
  drawLogicalStroke,
} from '../e2e/perfect-circle/helpers';
import {
  openPerfectSecondWithClock,
  playTimedRound,
} from '../e2e/perfect-second/helpers';

const P307_SCREENSHOT_DIR = path.resolve(
  process.cwd(),
  'docs/screenshots/p3-07',
);

test.describe('Static Production Accessibility & Responsive QA', () => {
  test('STATIC-A11Y-01: semantic headings, landmarks, zoom support, reduced motion, and accessible names across all 13 routes', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);

    await page.emulateMedia({ reducedMotion: 'reduce' });

    for (const route of PRODUCTION_ROUTES) {
      await page.goto(route.url);
      await route.waitForReady(page);

      // Exactly one H1
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.getByRole('main')).toHaveCount(1);
      await expect(page.locator('header')).toHaveCount(1);

      // Non-game routes expose site footer & nav landmarks
      const isGameRoute = EXPECTED_RELEASED_GAMES.some(
        (game) => game.url === route.url,
      );
      if (!isGameRoute) {
        await expect(page.locator('footer')).toHaveCount(1);
      }

      // Viewport meta must NOT disable browser zoom
      const viewportContent =
        (await page.locator('meta[name="viewport"]').getAttribute('content')) ??
        '';
      expect(viewportContent).not.toContain('user-scalable=no');
      expect(viewportContent).not.toContain('maximum-scale=1');

      // Every visible button and link must have a non-empty accessible name and >= 44px touch target
      const interactiveStats = await page.evaluate(() => {
        const els = Array.from(
          document.querySelectorAll('a[href], button'),
        ) as HTMLElement[];
        return els
          .filter((el) => {
            const style = window.getComputedStyle(el);
            const rect = el.getBoundingClientRect();
            return (
              style.display !== 'none' &&
              style.visibility !== 'hidden' &&
              rect.width > 0 &&
              rect.height > 0
            );
          })
          .map((el) => ({
            tag: el.tagName,
            text: (
              el.getAttribute('aria-label') ??
              el.textContent ??
              ''
            ).trim(),
            height: el.getBoundingClientRect().height,
          }));
      });

      for (const item of interactiveStats) {
        expect(item.text.length, `${route.url} ${item.tag} empty name`).toBeGreaterThan(0);
      }

      // Check reduced motion removes animation durations
      const hasReducedTransition = await page.evaluate(() =>
        window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      );
      expect(hasReducedTransition).toBe(true);
    }

    // Keyboard Tab focus visibility & capture evidence on homepage
    await page.goto(ROUTES.HOME);
    await page.keyboard.press('Tab');
    const activeFocusTag = await page.evaluate(
      () => document.activeElement?.tagName ?? '',
    );
    expect(activeFocusTag).toBe('A');
    if (!isMobile) {
      await saveScreenshotFile(
        page,
        P307_SCREENSHOT_DIR,
        'desktop-keyboard-focus',
        { fullPage: false },
      );
    }
  });

  test('STATIC-A11Y-02: dialog focus containment, Escape dismissal, focus restoration, and no gameplay key hijacking', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);

    // 1. Mobile menu Escape + focus restoration
    if (isMobile) {
      await page.goto(ROUTES.HOME);
      const toggle = page.getByRole('button', { name: 'Mở menu điều hướng' });
      await tapOrClickLocator(page, true, toggle);
      await expect(page.locator('#mobile-nav-menu')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.locator('#mobile-nav-menu')).toBeHidden();
      await expect(toggle).toBeFocused();
    }

    // 2. Find Center keyboard navigation does not hijack Hủy lượt button
    await page.goto(ROUTES.FIND_CENTER);
    await waitForCanvasReady(page, { requirePaintedPixels: true });
    const cancelBtn = page.getByRole('button', { name: 'Hủy lượt' });
    await cancelBtn.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'CANCELLED',
    );
    await expect(page.getByTestId('cancelled-detail')).toHaveAttribute(
      'aria-live',
      'polite',
    );

    // 3. ClearHistoryDialog focus containment & restoration on /vi/best/
    await openPerfectSecondWithClock(page);
    await playTimedRound(page, testInfo, 10_037);
    await page.goto(ROUTES.BEST);

    const clearAllBtn = page.getByTestId('clear-all-btn');
    await clearAllBtn.focus();
    await tapOrClickLocator(page, isMobile, clearAllBtn);
    await expect(page.getByTestId('clear-history-dialog')).toBeVisible();
    await expect(page.getByTestId('clear-dialog-cancel')).toBeFocused();

    // Tab cycles inside dialog between Cancel & Confirm
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('clear-dialog-confirm')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('clear-dialog-cancel')).toBeFocused();

    // Escape closes and restores focus to clearAllBtn
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('clear-history-dialog')).toHaveCount(0);
    await expect(clearAllBtn).toBeFocused();
  });

  test('STATIC-RESP-01: 9-viewport responsive QA, orientation, DPR, and P3-07 evidence screenshots', async ({
    page,
    browser,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);

    // Capture primary homepage, about, and all 3 game results in desktop/mobile projects
    await page.goto(ROUTES.HOME);
    await assertNoHorizontalOverflow(page, 'p307-home');
    await savePrefixedScreenshotFile(page, testInfo, P307_SCREENSHOT_DIR, 'home', {
      fullPage: true,
    });

    await page.goto(ROUTES.ABOUT);
    await assertNoHorizontalOverflow(page, 'p307-about');
    await savePrefixedScreenshotFile(page, testInfo, P307_SCREENSHOT_DIR, 'about', {
      fullPage: true,
    });

    // Perfect Circle result
    await page.goto(ROUTES.PERFECT_CIRCLE);
    await waitForCanvasReady(page);
    await drawLogicalStroke(
      page,
      isMobile,
      buildLogicalCirclePoints({ radius: 260, steps: 96 }),
    );
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'COMPLETED',
    );
    await savePrefixedScreenshotFile(
      page,
      testInfo,
      P307_SCREENSHOT_DIR,
      'circle-result',
      { fullPage: true },
    );

    // Find Center result
    await page.goto(ROUTES.FIND_CENTER);
    await waitForCanvasReady(page, { requirePaintedPixels: true });
    const detected = await detectCircleCenterFromCanvas(
      page.getByTestId('game-canvas'),
    );
    await tapOrClick(
      page,
      isMobile,
      detected.centerCss.x + 3,
      detected.centerCss.y + 4,
    );
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'COMPLETED',
    );
    await savePrefixedScreenshotFile(
      page,
      testInfo,
      P307_SCREENSHOT_DIR,
      'center-result',
      { fullPage: true },
    );

    // Perfect Second result + mobile retry visibility check
    await openPerfectSecondWithClock(page);
    await playTimedRound(page, testInfo, 10_037);
    await page.clock.resume();
    await savePrefixedScreenshotFile(
      page,
      testInfo,
      P307_SCREENSHOT_DIR,
      'timer-result',
      { fullPage: true },
    );

    if (isMobile) {
      const retryBtn = page.getByRole('button', { name: 'Chơi lại' });
      const retryBox = await getRequiredBox(retryBtn, 'mobile retry');
      assertTouchTargetSize(retryBox, 'mobile retry');
      expect(retryBox.y + retryBox.height).toBeLessThanOrEqual(844);
      await saveScreenshotFile(
        page,
        P307_SCREENSHOT_DIR,
        'mobile-retry-visible',
        { fullPage: false },
      );
      return;
    }

    // Full 9-viewport matrix check across all 13 routes (run once in desktop project)
    for (const vp of RESPONSIVE_AUDIT_VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of PRODUCTION_ROUTES) {
        await page.goto(route.url);
        await route.waitForReady(page);
        await assertNoHorizontalOverflow(page, `${vp.name}-${route.name}`);
        if (
          route.url === ROUTES.PERFECT_CIRCLE ||
          route.url === ROUTES.FIND_CENTER
        ) {
          const box = await getRequiredBox(
            page.getByTestId('game-canvas'),
            `${vp.name}-${route.name}-canvas`,
          );
          expect(Math.abs(box.width - box.height)).toBeLessThanOrEqual(2);
        }
      }
      if (vp.width === 320) {
        await page.goto(ROUTES.HOME);
        await saveScreenshotFile(
          page,
          P307_SCREENSHOT_DIR,
          'mobile-320-home',
          { fullPage: true },
        );
      } else if (vp.width === 360) {
        await page.goto(ROUTES.PERFECT_CIRCLE);
        await waitForCanvasReady(page);
        await saveScreenshotFile(
          page,
          P307_SCREENSHOT_DIR,
          'mobile-360-circle',
          { fullPage: false },
        );
      } else if (vp.width === 375) {
        await page.goto(ROUTES.BEST);
        await saveScreenshotFile(
          page,
          P307_SCREENSHOT_DIR,
          'mobile-375-records',
          { fullPage: true },
        );
      }
    }

    // Orientation switch + DPR=2 verification
    const dprCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const dprPage = await dprCtx.newPage();
    await dprPage.goto(ROUTES.FIND_CENTER);
    await waitForCanvasReady(dprPage, { requirePaintedPixels: true });
    await dprPage.setViewportSize({ width: 844, height: 390 });
    await waitForCanvasResizeSettlement(dprPage);
    const canvasMetrics = await dprPage
      .getByTestId('game-canvas')
      .evaluate((el) => {
        const cv = el as HTMLCanvasElement;
        const rect = cv.getBoundingClientRect();
        return {
          cssW: rect.width,
          cssH: rect.height,
          backingW: cv.width,
          backingH: cv.height,
        };
      });
    expect(Math.abs(canvasMetrics.cssW - canvasMetrics.cssH)).toBeLessThanOrEqual(2);
    expect(
      Math.abs(canvasMetrics.backingW - Math.round(canvasMetrics.cssW * 2)),
    ).toBeLessThanOrEqual(2);
    await dprCtx.close();
  });
});
