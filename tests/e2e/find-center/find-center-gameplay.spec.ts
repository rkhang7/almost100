import { expect, test } from '@playwright/test';
import {
  detectCircleCenterFromCanvas,
  isMobileProject,
  parseViScore,
  tapOrClick,
  tapOrClickLocator,
} from '../helpers/gameplay';
import {
  advanceDeterministicSeed,
  installDeterministicSeedSequence,
  logicalToCssPoint,
  openFindCenter,
  saveNamedScreenshot,
  saveP304Screenshot,
  startPointerDrag,
  submitKeyboardSelection,
} from './helpers';

test.describe('Find the Center Gameplay E2E', () => {
  test('FC-E2E-01: real route loads in PLAYING with visible circle, hidden center, and zero console errors', async ({
    page,
  }, testInfo) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await openFindCenter(page);

    await expect(page).toHaveTitle(/Tìm tâm/);
    await expect(page.getByRole('heading', { level: 1, name: 'Tìm tâm' })).toBeVisible();
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');
    await expect(page.getByTestId('active-prompt')).toHaveText(
      'Hãy chạm hoặc kéo để chọn tâm. Thả tay để xác nhận.',
    );
    await expect(page.getByText('Bạn có thể tìm chính xác tâm hình tròn?')).toBeVisible();
    await expect(page.getByTestId('personal-best-value')).toHaveText('—');
    await expect(page.getByTestId('touch-magnifier')).toHaveCount(0);
    await expect(page.getByTestId('center-zoom-detail')).toHaveCount(0);

    // Visual canvas analysis confirms circle is drawn and center region is unmarked (uniform interior fill)
    const canvas = page.getByTestId('game-canvas');
    const detected = await detectCircleCenterFromCanvas(canvas);
    expect(detected.radiusCanvas).toBeGreaterThan(50);

    const centerPixelCheck = await canvas.evaluate((el, c) => {
      const cv = el as HTMLCanvasElement;
      const ctx = cv.getContext('2d')!;
      const cx = Math.round(c.x);
      const cy = Math.round(c.y);
      const patch = ctx.getImageData(cx - 8, cy - 8, 17, 17).data;
      const first = [patch[0], patch[1], patch[2], patch[3]];
      for (let i = 0; i < patch.length; i += 4) {
        if (
          Math.abs(patch[i] - first[0]) > 3 ||
          Math.abs(patch[i + 1] - first[1]) > 3 ||
          Math.abs(patch[i + 2] - first[2]) > 3 ||
          Math.abs(patch[i + 3] - first[3]) > 3
        ) {
          return false;
        }
      }
      return true;
    }, detected.centerCanvas);
    expect(centerPixelCheck).toBe(true);

    // Ensure no answer coordinates are leaked into DOM or accessibility labels
    const bodyHtml = await page.locator('main').innerHTML();
    expect(bodyHtml).not.toContain('centerX');
    expect(bodyHtml).not.toContain('centerY');

    await saveP304Screenshot(page, testInfo, 'center-playing');
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('FC-E2E-02: real pointer/touch selection via visual canvas analysis with drag adjustment and magnifier behavior', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openFindCenter(page);

    const canvas = page.getByTestId('game-canvas');
    const detected = await detectCircleCenterFromCanvas(canvas);

    // Pointer down offset from center does NOT submit yet
    const startPt = {
      x: detected.centerCss.x - detected.radiusCss * 0.3,
      y: detected.centerCss.y - detected.radiusCss * 0.25,
    };
    const drag = await startPointerDrag(page, isMobile, startPt);

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');
    await expect(page.getByTestId('active-status-label')).toHaveText('•••');

    if (isMobile) {
      const mag = page.getByTestId('touch-magnifier');
      await expect(mag).toBeVisible();
    } else {
      await expect(page.getByTestId('touch-magnifier')).toHaveCount(0);
    }
    await saveP304Screenshot(page, testInfo, 'center-aiming');

    // On mobile, also capture a distinct magnifier close-up near the circle's bottom-right perimeter
    if (isMobile) {
      const edgePt = {
        x: detected.centerCss.x + detected.radiusCss * 0.72,
        y: detected.centerCss.y + detected.radiusCss * 0.68,
      };
      await drag.moveTo(edgePt);
      await expect(page.getByTestId('touch-magnifier')).toBeVisible();
      await saveNamedScreenshot(page, 'mobile-center-touch-magnifier');
    }

    // Drag closer toward detected visual center
    const dragPt = {
      x: detected.centerCss.x + 12,
      y: detected.centerCss.y - 8,
    };
    await drag.moveTo(dragPt);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');
    await saveP304Screenshot(page, testInfo, 'center-dragging');

    // Release submits exactly once and hides magnifier
    await drag.releaseAt();
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('touch-magnifier')).toHaveCount(0);
    await expect(page.getByTestId('center-result-card')).toBeVisible();
    await expect(page.getByTestId('center-result-card')).toContainText('Tâm thật');
    await expect(page.getByTestId('center-result-card')).toContainText('Bạn chọn');

    const score = parseViScore((await page.getByTestId('result-score').textContent()) ?? '');
    expect(score).toBeGreaterThan(70);
    expect(score).toBeLessThanOrEqual(100);

    await saveP304Screenshot(page, testInfo, 'center-result');
  });

  test('FC-E2E-03: simple tap/click on visual circle center completes round cleanly', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openFindCenter(page);

    const canvas = page.getByTestId('game-canvas');
    const detected = await detectCircleCenterFromCanvas(canvas);
    await tapOrClick(page, isMobile, detected.centerCss.x, detected.centerCss.y);

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    const score = parseViScore((await page.getByTestId('result-score').textContent()) ?? '');
    expect(score).toBeGreaterThan(95);
    await expect(page.getByTestId('personal-best-value')).not.toHaveText('—');
  });

  test('FC-E2E-04: deterministic perfect center yields 100,00%, combined marker, and non-contradictory deviation', async ({
    page,
  }, testInfo) => {
    const [challenge] = await installDeterministicSeedSequence(page, [[101, 202]]);
    await openFindCenter(page);

    await submitKeyboardSelection(page, challenge.centerX, challenge.centerY);

    await expect(page.getByTestId('result-score')).toHaveText('100,00%');
    await expect(page.getByTestId('perfect-celebration')).toBeVisible();
    await expect(page.getByTestId('center-error-distance')).toHaveText('0 đơn vị');
    await expect(page.getByTestId('center-dx-label')).toHaveText('0 đơn vị');
    await expect(page.getByTestId('center-dy-label')).toHaveText('0 đơn vị');
    await expect(page.getByTestId('result-summary')).toHaveText(
      'Bạn đã tìm đúng tâm tuyệt đối!',
    );
    await expect(page.getByTestId('center-zoom-detail')).toHaveCount(0);

    await saveP304Screenshot(page, testInfo, 'center-perfect');
  });

  test('FC-E2E-05: deterministic one-unit offset reports exact 1-unit error and activates zoom detail', async ({
    page,
  }, testInfo) => {
    const [challenge] = await installDeterministicSeedSequence(page, [[303, 404]]);
    await openFindCenter(page);

    await submitKeyboardSelection(page, challenge.centerX + 1, challenge.centerY);

    await expect(page.getByTestId('center-error-distance')).toHaveText('1 đơn vị');
    await expect(page.getByTestId('center-dx-label')).toHaveText('1 đơn vị Sang phải');
    await expect(page.getByTestId('center-dy-label')).toHaveText('0 đơn vị (đúng trục dọc)');
    await expect(page.getByTestId('result-summary')).toHaveText('Chỉ lệch 1 đơn vị sang phải!');
    await expect(page.getByTestId('center-zoom-detail')).toBeVisible();

    await saveP304Screenshot(page, testInfo, 'center-one-unit');
  });

  test('FC-E2E-06: deterministic near-perfect and zoom detail views show distinct relative vectors', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    const [c1, c2] = await installDeterministicSeedSequence(page, [
      [505, 606],
      [707, 808],
    ]);
    await openFindCenter(page);

    // Round 1: 3 right, 4 down -> rawError = 5
    await submitKeyboardSelection(page, c1.centerX + 3, c1.centerY + 4);
    await expect(page.getByTestId('center-error-distance')).toHaveText('5 đơn vị');
    await expect(page.getByTestId('center-dx-label')).toHaveText('3 đơn vị Sang phải');
    await expect(page.getByTestId('center-dy-label')).toHaveText('4 đơn vị Xuống dưới');
    await expect(page.getByTestId('result-summary')).toHaveText('Mắt bạn khá chuẩn đấy!');
    await expect(page.getByTestId('center-zoom-detail')).toBeVisible();

    await saveP304Screenshot(page, testInfo, 'center-near-perfect');

    // Retry for Round 2: 9 left, 6 up -> distinct diagonal & zoom detail focus
    await advanceDeterministicSeed(page);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Chơi lại' }));
    await expect(page.getByTestId('center-zoom-detail')).toHaveCount(0);

    await submitKeyboardSelection(page, c2.centerX - 9, c2.centerY - 6);
    await expect(page.getByTestId('center-dx-label')).toHaveText('9 đơn vị Sang trái');
    await expect(page.getByTestId('center-dy-label')).toHaveText('6 đơn vị Lên trên');
    const zoomCard = page.getByTestId('center-zoom-detail');
    await expect(zoomCard).toBeVisible();
    await expect(zoomCard).toContainText(/Tự động\s*·\s*\d+×/);
    await expect(page.getByTestId('center-zoom-canvas')).toBeVisible();

    await saveP304Screenshot(page, testInfo, 'center-zoom-detail');
  });

  test('FC-E2E-07: outside-circle valid selection inside logical board scores 0,00%', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    const [challenge] = await installDeterministicSeedSequence(page, [[601, 602]]);
    await openFindCenter(page);

    const canvas = page.getByTestId('game-canvas');
    // Pick a point vertically centered (away from rounded corners) and >= 400 units horizontally from centerX
    const targetX = challenge.centerX >= 500 ? 100 : 900;
    const outsideCirclePt = await logicalToCssPoint(canvas, targetX, 500);
    await tapOrClick(page, isMobile, outsideCirclePt.x, outsideCirclePt.y);

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('result-score')).toHaveText('0,00%');
    await expect(page.getByTestId('result-summary')).toHaveText('Lần này hơi xa tâm rồi!');
    await expect(page.getByTestId('center-zoom-detail')).toHaveCount(0);

    await saveP304Screenshot(page, testInfo, 'center-outside-circle');
  });

  test('FC-E2E-08: retry generates clean challenge, clears markers/line, and preserves personal best', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    const [c1, c2] = await installDeterministicSeedSequence(page, [
      [11, 22],
      [33, 44],
    ]);
    await openFindCenter(page);

    await submitKeyboardSelection(page, c1.centerX + 3, c1.centerY + 4);
    const firstBest = (await page.getByTestId('personal-best-value').textContent()) ?? '';
    expect(firstBest).not.toBe('—');

    await advanceDeterministicSeed(page);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Chơi lại' }));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');
    await expect(page.getByTestId('personal-best-value')).toHaveText(firstBest);
    await expect(page.getByTestId('center-result-card')).toHaveCount(0);
    await expect(page.getByTestId('center-zoom-detail')).toHaveCount(0);
    await expect(page.getByTestId('touch-magnifier')).toHaveCount(0);

    // Confirm circle geometry updated cleanly to c2 when c1 != c2
    if (c1.centerX !== c2.centerX || c1.centerY !== c2.centerY || c1.radius !== c2.radius) {
      await page.waitForFunction(() => {
        const cv = document.querySelector('[data-testid="game-canvas"]') as HTMLCanvasElement | null;
        if (!cv || cv.width === 0 || cv.height === 0) return false;
        const ctx = cv.getContext('2d');
        if (!ctx) return false;
        const data = ctx.getImageData(0, 0, cv.width, cv.height).data;
        for (let i = 3; i < data.length; i += 400) {
          if (data[i] > 20) return true;
        }
        return false;
      });
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const detected2 = await detectCircleCenterFromCanvas(page.getByTestId('game-canvas'));
      const box = await page.getByTestId('game-canvas').boundingBox();
      const detectedLogicalX = Math.round(((detected2.centerCss.x - box!.x) / box!.width) * 1000);
      expect(Math.abs(detectedLogicalX - c2.centerX)).toBeLessThanOrEqual(4);
    }
  });
});
