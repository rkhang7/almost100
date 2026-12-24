import { expect, test } from '@playwright/test';
import { isMobileProject } from '../helpers/gameplay';
import {
  openPerfectSecondWithClock,
  playTimedRound,
} from '../perfect-second/helpers';
import {
  ALL_VIEWPORTS,
  assertFullyVisibleInViewport,
  assertNoOverflow,
  attachErrorCollectors,
  readPersistedCount,
  saveEvidenceScreenshot,
  saveProjectScreenshot,
} from './helpers';

test.describe('Touch Event Double Activation, Keyboard & Responsive Verification (P4-02.3)', () => {
  test('FEEDBACK-21, FEEDBACK-22, FEEDBACK-23, FEEDBACK-27, FEEDBACK-28: OBS-P4-07 real browser touch event double activation via touchscreen/CDP', async ({
    page,
    browserName,
  }, testInfo) => {
    const { pageErrors, consoleErrors } = attachErrorCollectors(page);
    const isMobile = isMobileProject(testInfo);

    await openPerfectSecondWithClock(page);

    const actionBtn = page.getByTestId('active-action-btn');
    const startBox = await actionBtn.boundingBox();
    expect(startBox).not.toBeNull();
    const sx = startBox!.x + startBox!.width / 2;
    const sy = startBox!.y + startBox!.height / 2;

    const cdp =
      browserName === 'chromium'
        ? await page.context().newCDPSession(page)
        : null;
    const dispatchTouchTap = async (x: number, y: number): Promise<void> => {
      if (cdp) {
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x, y, id: 1 }],
        });
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchEnd',
          touchPoints: [],
        });
      } else {
        await page.touchscreen.tap(x, y);
      }
    };

    try {
      // Start round using touch (consistent modality for start & stop!)
      if (cdp || isMobile) {
        await dispatchTouchTap(sx, sy);
      } else {
        await actionBtn.click();
      }
      await expect(page.getByTestId('game-shell')).toHaveAttribute(
        'data-game-state',
        'PLAYING',
      );

      // FEEDBACK-27: No hidden answers while playing
      await expect(page.getByTestId('timer-surface')).toContainText('?');
      await expect(page.getByTestId('previous-attempt-comparison')).toHaveCount(0);

      await page.clock.fastForward(10_037);
      const stopBox = await actionBtn.boundingBox();
      expect(stopBox).not.toBeNull();
      const cx = stopBox!.x + stopBox!.width / 2;
      const cy = stopBox!.y + stopBox!.height / 2;

      // Two rapid real browser touch events at identical Stop coordinates
      if (cdp || isMobile) {
        await dispatchTouchTap(cx, cy);
        await dispatchTouchTap(cx, cy);
      } else {
        await page.mouse.dblclick(cx, cy, { delay: 20 });
      }
    } finally {
      if (cdp) {
        await cdp.detach();
      }
    }

    await page.clock.runFor(40);

    // Completed state remains visible, NO unintended retry, EXACTLY 1 persisted result
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'COMPLETED',
    );
    expect(await readPersistedCount(page)).toBe(1);

    if (isMobile) {
      await saveProjectScreenshot(page, testInfo, 'touch-double-activation', {
        fullPage: false,
      });
    }

    // Deliberate subsequent tap/click retries immediately (no cooldown)
    const retryBox = await page.getByTestId('retry-btn').boundingBox();
    expect(retryBox).not.toBeNull();
    const rx = retryBox!.x + retryBox!.width / 2;
    const ry = retryBox!.y + retryBox!.height / 2;
    if (isMobile) {
      await page.touchscreen.tap(rx, ry);
    } else {
      await page.getByTestId('retry-btn').click();
    }

    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'READY',
    );
    expect(await readPersistedCount(page)).toBe(1);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('FEEDBACK-24: keyboard navigation reaches Retry and Copy with comparison visible', async ({
    page,
  }, testInfo) => {
    const { pageErrors, consoleErrors } = attachErrorCollectors(page);

    await openPerfectSecondWithClock(page);
    await playTimedRound(page, testInfo, 10_040);
    await page.getByTestId('retry-btn').click();
    await playTimedRound(page, testInfo, 10_090);

    await expect(page.getByTestId('previous-attempt-comparison')).toBeVisible();

    const retryBtn = page.getByTestId('retry-btn');
    await retryBtn.focus();
    await expect(retryBtn).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('copy-result-btn')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(retryBtn).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'READY',
    );

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('FEEDBACK-25, FEEDBACK-26: no horizontal overflow and Retry visible across all 7 viewports with comparison text enabled', async ({
    page,
  }, testInfo) => {
    const { pageErrors, consoleErrors } = attachErrorCollectors(page);

    for (const vp of ALL_VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await openPerfectSecondWithClock(page);
      await playTimedRound(page, testInfo, 10_040);
      await page.getByTestId('retry-btn').click();
      await playTimedRound(page, testInfo, 10_095);

      await expect(page.getByTestId('previous-attempt-comparison')).toBeVisible();
      await assertNoOverflow(page, `G03 comparison ${vp.name}`);
      await assertFullyVisibleInViewport(
        page,
        page.getByTestId('result-score'),
        `G03 ${vp.name} score`,
      );
      await assertFullyVisibleInViewport(
        page,
        page.getByTestId('result-error-summary'),
        `G03 ${vp.name} error`,
      );
      await assertFullyVisibleInViewport(
        page,
        page.getByTestId('retry-btn'),
        `G03 ${vp.name} retry`,
      );

      if (vp.name === '320x568' || vp.name === '390x844') {
        await saveEvidenceScreenshot(
          page,
          `vp-${vp.name}-g03-with-comparison`,
          { fullPage: false },
        );
      }
    }

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
