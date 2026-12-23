import { expect, test } from '@playwright/test';
import {
  isMobileProject,
  simulateVisibilityHidden,
  tapOrClickLocator,
} from '../helpers/gameplay';
import {
  advanceDeterministicSeed,
  aimWithKeyboard,
  installDeterministicSeedSequence,
  logicalToCssPoint,
  openFindCenter,
  saveNamedScreenshot,
  saveP304Screenshot,
  startPointerDrag,
} from './helpers';

test.describe('Find the Center Input, Safeguards & Cancellation E2E', () => {
  test('FC-E2E-09: keyboard aiming and Enter submission work cleanly without scrolling page', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    const [challenge] = await installDeterministicSeedSequence(page, [[91, 92]]);
    await openFindCenter(page);

    const canvas = page.getByTestId('game-canvas');
    await expect(canvas).toHaveAttribute('tabindex', '0');

    const scrollBefore = await page.evaluate(() => window.scrollY);
    await aimWithKeyboard(page, challenge.centerX + 3, challenge.centerY + 4);
    const scrollAfter = await page.evaluate(() => window.scrollY);
    expect(scrollAfter).toBe(scrollBefore);

    if (!isMobile) {
      await saveNamedScreenshot(page, 'desktop-center-keyboard-aiming');
    }

    await page.keyboard.press('Enter');
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('center-error-distance')).toHaveText('5 đơn vị');

    // Verify result recorded under inputType: 'keyboard'
    const storedInputType = await page.evaluate(() => {
      const raw = window.localStorage.getItem('almost100.playful.v2');
      if (!raw) return null;
      const doc = JSON.parse(raw);
      return doc.groups?.[0]?.group?.inputType ?? null;
    });
    expect(storedInputType).toBe('keyboard');

    if (!isMobile) {
      await saveNamedScreenshot(page, 'desktop-center-keyboard-result');
    }
  });

  test('FC-E2E-10: keyboard safeguards ignore editable inputs, respect focused controls, and block pointer-assisted keyboard cheat', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openFindCenter(page);

    // 1) Focused editable input ignores Arrow/Enter gameplay keys
    await page.evaluate(() => {
      const input = document.createElement('input');
      input.id = 'test-editable-input';
      input.type = 'text';
      document.body.appendChild(input);
      input.focus();
    });
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');
    await page.evaluate(() => document.getElementById('test-editable-input')?.remove());

    // 2) Focused Cancel button is NOT hijacked by canvas Enter handler
    const cancelBtn = page.getByRole('button', { name: 'Hủy lượt' });
    await cancelBtn.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'CANCELLED');

    // Retry for anti-cheat check
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thử lại' }));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');

    // 3) Pressing Enter while dragging with pointer cancels with INPUT_CHANGED (no keyboard mislabeling)
    const pt = await logicalToCssPoint(page.getByTestId('game-canvas'), 450, 450);
    await startPointerDrag(page, isMobile, pt);
    await page.keyboard.press('Enter');

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'CANCELLED');
    await expect(page.getByTestId('cancelled-detail')).toContainText(
      'Lượt chơi đã bị hủy vì bạn đổi phương thức nhập giữa lượt.',
    );
    const v2 = await page.evaluate(() => window.localStorage.getItem('almost100.playful.v2'));
    expect(v2).toBeNull();
  });

  test('FC-E2E-11: releasing pointer outside logical board rejects safely without saving and allows retry in same round', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    const [challenge] = await installDeterministicSeedSequence(page, [[41, 42]]);
    await openFindCenter(page);

    const canvas = page.getByTestId('game-canvas');
    const box = (await canvas.boundingBox())!;
    const insidePt = await logicalToCssPoint(canvas, 300, 300);
    const outsidePt = { x: Math.max(2, box.x - 30), y: box.y + box.height / 2 };

    const drag = await startPointerDrag(page, isMobile, insidePt, outsidePt);
    await drag.releaseAt(outsidePt);

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');
    await expect(page.getByTestId('active-prompt')).toContainText('ngoài bảng chơi');
    await expect(page.getByTestId('touch-magnifier')).toHaveCount(0);
    const v2AfterReject = await page.evaluate(() => window.localStorage.getItem('almost100.playful.v2'));
    expect(v2AfterReject).toBeNull();

    // Valid selection in the same round completes normally
    const validPt = await logicalToCssPoint(canvas, challenge.centerX, challenge.centerY);
    const drag2 = await startPointerDrag(page, isMobile, validPt);
    await drag2.releaseAt();
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('result-score')).toHaveText('100,00%');
  });

  test('FC-E2E-12: pointer capture preserves drag and secondary pointer is ignored', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    const [challenge] = await installDeterministicSeedSequence(page, [[61, 62]]);
    await openFindCenter(page);

    const canvas = page.getByTestId('game-canvas');
    const startPt = await logicalToCssPoint(canvas, 300, 300);
    const targetPt = await logicalToCssPoint(canvas, challenge.centerX, challenge.centerY);

    const drag = await startPointerDrag(page, isMobile, startPt);
    // Secondary pointer events must be ignored and must not replace active pointer
    await canvas.dispatchEvent('pointerdown', {
      bubbles: true,
      isPrimary: false,
      pointerId: 99,
      pointerType: 'touch',
      clientX: 10,
      clientY: 10,
    });
    await canvas.dispatchEvent('pointerup', {
      bubbles: true,
      isPrimary: false,
      pointerId: 99,
      pointerType: 'touch',
      clientX: 10,
      clientY: 10,
    });
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');

    await drag.moveTo(targetPt);
    await drag.releaseAt();
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('result-score')).toHaveText('100,00%');
  });

  test('FC-E2E-13: user cancellation shows CancelledPanel without saving result', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openFindCenter(page);

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Hủy lượt' }));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'CANCELLED');
    await expect(page.getByTestId('cancelled-heading')).toHaveText('Lượt chơi đã hủy');
    await expect(page.getByTestId('cancelled-detail')).toContainText(
      'Kết quả lượt này không được ghi nhận.',
    );
    await expect(page.getByRole('button', { name: 'Sao chép kết quả' })).toHaveCount(0);

    await saveP304Screenshot(page, testInfo, 'center-cancelled');

    const v2 = await page.evaluate(() => window.localStorage.getItem('almost100.playful.v2'));
    expect(v2).toBeNull();
  });

  test('FC-E2E-14: visibilitychange and window blur cancel PLAYING and preserve COMPLETED', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    const [c1, c2] = await installDeterministicSeedSequence(page, [
      [71, 72],
      [73, 74],
    ]);
    await openFindCenter(page);

    await simulateVisibilityHidden(page);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'CANCELLED');
    await expect(page.getByTestId('cancelled-detail')).toContainText(
      'Lượt chơi đã bị hủy vì bạn chuyển sang tab khác.',
    );

    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thử lại' }));
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'CANCELLED');
    await expect(page.getByTestId('cancelled-detail')).toContainText(
      'Lượt chơi đã bị hủy vì cửa sổ mất tiêu điểm.',
    );

    // Complete round and verify visibilitychange does not overwrite COMPLETED
    await advanceDeterministicSeed(page);
    await tapOrClickLocator(page, isMobile, page.getByRole('button', { name: 'Thử lại' }));
    const pt = await logicalToCssPoint(page.getByTestId('game-canvas'), c2.centerX, c2.centerY);
    const drag = await startPointerDrag(page, isMobile, pt);
    await drag.releaseAt();
    await expect(page.getByTestId('result-score')).toHaveText('100,00%');

    await simulateVisibilityHidden(page);
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('result-score')).toHaveText('100,00%');
    void c1;
  });

  test('FC-E2E-15: pointercancel interrupts active drag, hides magnifier, and cancels without saving', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await openFindCenter(page);

    const pt = await logicalToCssPoint(page.getByTestId('game-canvas'), 450, 450);
    const drag = await startPointerDrag(page, isMobile, pt);
    if (isMobile) {
      await expect(page.getByTestId('touch-magnifier')).toBeVisible();
    }

    await drag.cancel();
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'CANCELLED');
    await expect(page.getByTestId('touch-magnifier')).toHaveCount(0);
    await expect(page.getByTestId('cancelled-detail')).toContainText(
      'Thao tác của bạn đã bị gián đoạn.',
    );
    const v2 = await page.evaluate(() => window.localStorage.getItem('almost100.playful.v2'));
    expect(v2).toBeNull();
  });
});
