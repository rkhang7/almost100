import { expect, test } from '@playwright/test';
import { isMobileProject, tapOrClickLocator } from '../helpers/gameplay';
import {
  advanceDeterministicSeed,
  installDeterministicSeedSequence,
  openFindCenter,
  submitKeyboardSelection,
} from '../find-center/helpers';
import {
  buildLogicalCirclePoints,
  drawLogicalStroke,
  openPerfectCircle,
} from '../perfect-circle/helpers';
import {
  openPerfectSecondWithClock,
  playTimedRound,
} from '../perfect-second/helpers';
import {
  ALL_REQUIRED_VIEWPORTS,
  PRIMARY_BG,
  SECONDARY_BG,
  assertDomOrderBefore,
  assertFullyVisibleInViewport,
  assertNoOverflow,
  attachErrorCollectors,
  saveAfterScreenshot,
  saveNamedAfterScreenshot,
} from './helpers';

test.describe('Result Panel Hierarchy, Actions, Accessibility & Responsive (P4-02.2)', () => {
  test('RESULT-01, RESULT-04, RESULT-05, RESULT-06, RESULT-07, RESULT-08, RESULT-20, RESULT-21: G01 Concept A hierarchy, details toggle, keyboard focus, action hierarchy', async ({
    page,
  }, testInfo) => {
    const { pageErrors, consoleErrors } = attachErrorCollectors(page);
    const isMobile = isMobileProject(testInfo);

    await openPerfectCircle(page);
    const pts = buildLogicalCirclePoints({
      radius: 260,
      steps: 96,
      sweepDeg: 355,
      closeExactly: false,
      radiusFn: (deg) =>
        260 +
        Math.sin((deg * Math.PI) / 180) * 10 +
        Math.cos((deg * 2 * Math.PI) / 180) * 8,
    });
    await drawLogicalStroke(page, isMobile, pts);
    await expect(page.getByTestId('game-shell')).toHaveAttribute(
      'data-game-state',
      'COMPLETED',
    );

    const heading = page.getByRole('heading', { level: 1, name: 'Vẽ vòng tròn' });
    const score = page.getByTestId('result-score');
    const feedback = page.getByTestId('result-summary');
    const errorSummary = page.getByTestId('result-error-summary');
    const recordRow = page.getByTestId('record-indication');
    const actions = page.getByTestId('result-actions');
    const retryBtn = page.getByTestId('retry-btn');
    const shareBtn = page.getByTestId('copy-result-btn');
    const details = page.getByTestId('circle-deviation-details');
    const recent = page.getByTestId('recent-attempts');
    const secondaryNav = page.getByTestId('result-secondary-nav');

    // Exact Concept A DOM order: A -> B -> C -> D -> E -> F -> G -> H -> I
    await assertDomOrderBefore(heading, score, 'A->B');
    await assertDomOrderBefore(score, feedback, 'B->C');
    await assertDomOrderBefore(feedback, errorSummary, 'C->D');
    await assertDomOrderBefore(errorSummary, recordRow, 'D->E');
    await assertDomOrderBefore(recordRow, actions, 'E->F');
    await assertDomOrderBefore(actions, details, 'F->G');
    await assertDomOrderBefore(details, recent, 'G->H');
    await assertDomOrderBefore(recent, secondaryNav, 'H->I');

    // Score is the strongest typographic element
    const typography = await page.evaluate(() => {
      const scoreEl = document.querySelector('[data-testid="result-score"]');
      const feedbackEl = document.querySelector('[data-testid="result-summary"]');
      const retryEl = document.querySelector('[data-testid="retry-btn"]');
      const shareEl = document.querySelector('[data-testid="copy-result-btn"]');
      const homeEl = document.querySelector('[data-testid="result-secondary-nav"] a');
      return {
        scoreSize: Number.parseFloat(getComputedStyle(scoreEl!).fontSize),
        feedbackSize: Number.parseFloat(getComputedStyle(feedbackEl!).fontSize),
        retryBg: getComputedStyle(retryEl!).backgroundColor,
        shareBg: getComputedStyle(shareEl!).backgroundColor,
        homeShadow: getComputedStyle(homeEl!).boxShadow,
        retryShadow: getComputedStyle(retryEl!).boxShadow,
      };
    });
    expect(typography.scoreSize).toBeGreaterThan(typography.feedbackSize * 1.8);
    expect(typography.retryBg).toBe(PRIMARY_BG);
    expect(typography.shareBg).toBe(SECONDARY_BG);
    expect(typography.homeShadow).toBe('none');
    expect(typography.retryShadow).not.toBe('none');

    // Minimum 44x44 touch targets for all result controls
    for (const loc of [
      retryBtn,
      shareBtn,
      secondaryNav.getByRole('link', { name: 'Trang chủ' }),
      page.getByTestId('next-game-link'),
      details.locator('summary'),
    ]) {
      const box = await loc.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }

    // Score, error summary, and Retry fully visible without scrolling
    await assertFullyVisibleInViewport(page, score, 'G01 score');
    await assertFullyVisibleInViewport(page, errorSummary, 'G01 errorSummary');
    await assertFullyVisibleInViewport(page, retryBtn, 'G01 retryBtn');

    // Expandable details via keyboard Enter
    const summaryEl = details.locator('summary');
    await summaryEl.focus();
    await expect(summaryEl).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(details).toHaveAttribute('open', '');
    await expect(page.getByTestId('circle-rms-value')).toBeVisible();
    await saveAfterScreenshot(page, testInfo, 'g01-expanded-details', {
      fullPage: true,
    });

    // No duplicate aria-live regions on score/feedback + summary
    const liveCount = await page.evaluate(
      () =>
        document.querySelectorAll(
          '[data-testid="result-score-block"] [aria-live]',
        ).length,
    );
    expect(liveCount).toBe(0);
    await expect(errorSummary).toHaveAttribute('aria-live', 'polite');

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('RESULT-02, RESULT-18, RESULT-19: G02 hierarchy, personal best, recent attempts, and near-perfect zoom placement', async ({
    page,
  }, testInfo) => {
    const { pageErrors, consoleErrors } = attachErrorCollectors(page);
    const isMobile = isMobileProject(testInfo);

    const [c1, c2] = await installDeterministicSeedSequence(page, [
      [11, 22],
      [33, 44],
    ]);
    await openFindCenter(page);

    // Round 1 -> first record (20 units off)
    await submitKeyboardSelection(page, c1.centerX + 20, c1.centerY);
    await expect(page.getByTestId('record-status')).toHaveText('Kỷ lục đầu tiên');

    // Round 2 -> new PB (1 unit off) with zoom detail
    await advanceDeterministicSeed(page);
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await submitKeyboardSelection(page, c2.centerX + 1, c2.centerY);
    await expect(page.getByTestId('record-status')).toHaveText('Kỷ lục mới!');
    await expect(page.getByTestId('recent-attempt-item')).toHaveCount(2);

    const errorSummary = page.getByTestId('result-error-summary');
    const actions = page.getByTestId('result-actions');
    const zoomDetail = page.getByTestId('center-zoom-detail');
    const recent = page.getByTestId('recent-attempts');
    const secondaryNav = page.getByTestId('result-secondary-nav');

    await assertDomOrderBefore(errorSummary, actions, 'G02 summary->actions');
    await assertDomOrderBefore(actions, zoomDetail, 'G02 actions->zoom');
    await assertDomOrderBefore(zoomDetail, recent, 'G02 zoom->recent');
    await assertDomOrderBefore(recent, secondaryNav, 'G02 recent->nav');

    await assertFullyVisibleInViewport(page, page.getByTestId('result-score'), 'G02 score');
    await assertFullyVisibleInViewport(page, errorSummary, 'G02 errorSummary');
    await assertFullyVisibleInViewport(page, page.getByTestId('retry-btn'), 'G02 retryBtn');

    await saveAfterScreenshot(page, testInfo, 'g02-near-perfect-pb', {
      fullPage: true,
    });

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('RESULT-03, RESULT-18, RESULT-19: G03 hierarchy, personal best, and latest 3 attempts preserved', async ({
    page,
  }, testInfo) => {
    const { pageErrors, consoleErrors } = attachErrorCollectors(page);
    const isMobile = isMobileProject(testInfo);

    await openPerfectSecondWithClock(page);
    await playTimedRound(page, testInfo, 10_200);
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await playTimedRound(page, testInfo, 10_080);
    await tapOrClickLocator(page, isMobile, page.getByTestId('retry-btn'));
    await playTimedRound(page, testInfo, 10_037);

    await expect(page.getByTestId('record-status')).toHaveText('Kỷ lục mới!');
    await expect(page.getByTestId('recent-attempt-item')).toHaveCount(3);
    await expect(page.getByTestId('attempt-trend')).toBeVisible();

    const errorSummary = page.getByTestId('result-error-summary');
    const actions = page.getByTestId('result-actions');
    const recent = page.getByTestId('recent-attempts');
    const secondaryNav = page.getByTestId('result-secondary-nav');

    await assertDomOrderBefore(errorSummary, actions, 'G03 summary->actions');
    await assertDomOrderBefore(actions, recent, 'G03 actions->recent');
    await assertDomOrderBefore(recent, secondaryNav, 'G03 recent->nav');

    await assertFullyVisibleInViewport(page, page.getByTestId('result-score'), 'G03 score');
    await assertFullyVisibleInViewport(page, errorSummary, 'G03 errorSummary');
    await assertFullyVisibleInViewport(page, page.getByTestId('retry-btn'), 'G03 retryBtn');

    await saveAfterScreenshot(page, testInfo, 'g03-pb-three-attempts', {
      fullPage: true,
    });

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('RESULT-22, RESULT-23, RESULT-30: zero horizontal overflow and visible geometry across all 7 required viewports', async ({
    page,
  }) => {
    const { pageErrors, consoleErrors } = attachErrorCollectors(page);

    for (const vp of ALL_REQUIRED_VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      // Test G03 at every viewport (fast clock-driven completion)
      await openPerfectSecondWithClock(page);
      await page.getByTestId('active-action-btn').click();
      await expect(page.getByTestId('game-shell')).toHaveAttribute(
        'data-game-state',
        'PLAYING',
      );
      await page.clock.fastForward(10_037);
      await page.getByTestId('active-action-btn').click();
      await expect(page.getByTestId('game-shell')).toHaveAttribute(
        'data-game-state',
        'COMPLETED',
      );

      await assertNoOverflow(page, `G03 ${vp.name}`);
      await assertFullyVisibleInViewport(
        page,
        page.getByTestId('result-score'),
        `G03 ${vp.name} score`,
      );
      await assertFullyVisibleInViewport(
        page,
        page.getByTestId('result-error-summary'),
        `G03 ${vp.name} errorSummary`,
      );
      await assertFullyVisibleInViewport(
        page,
        page.getByTestId('retry-btn'),
        `G03 ${vp.name} retryBtn`,
      );
    }

    // Save compact mobile screenshot for G03 320x568
    await page.setViewportSize({ width: 320, height: 568 });
    await saveNamedAfterScreenshot(page, 'g03-compact-320x568-viewport', {
      fullPage: false,
    });

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
