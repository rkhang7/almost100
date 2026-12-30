import { expect, test } from '@playwright/test';
import {
  drawStroke,
  generateCirclePoints,
  isMobileProject,
  tapOrClickLocator,
} from '../helpers/gameplay';
import { waitForAnimationFrames } from '../helpers/interaction';

const HARNESS_URL = '/dev/engine-harness/';

test.describe('InputAdapter & Coordinate Mapping E2E', () => {
  test('ENG-INPUT-01: pointer drag gesture on canvas starts and completes round accurately', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto(HARNESS_URL);

    const canvas = page.getByTestId('game-canvas');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();

    const points = generateCirclePoints(box!, {
      radiusRatio: 0.2,
      steps: 16,
      sweepRad: Math.PI / 2,
    });
    // End exactly at canvas center for deterministic near-perfect completion
    points.push({
      x: box!.x + box!.width / 2,
      y: box!.y + box!.height / 2,
    });

    await drawStroke(page, isMobile, points);

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('result-score')).toHaveText('100,00%');
    await expect(page.getByTestId('result-summary')).toContainText('Chạm tại (450, 450)');
  });

  test('ENG-INPUT-02: pointercancel interrupts active gesture and shows POINTER_CANCELLED', async ({
    page,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);
    await page.goto(HARNESS_URL);

    const canvas = page.getByTestId('game-canvas');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();

    if (isMobile) {
      const cdp = await page.context().newCDPSession(page);
      try {
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x: box!.x + box!.width * 0.3, y: box!.y + box!.height * 0.3, id: 0 }],
        });
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: box!.x + box!.width * 0.4, y: box!.y + box!.height * 0.4, id: 0 }],
        });
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchCancel',
          touchPoints: [],
        });
      } finally {
        await cdp.detach();
      }
      await waitForAnimationFrames(page, 2);
    } else {
      await page.mouse.move(box!.x + box!.width * 0.3, box!.y + box!.height * 0.3);
      await page.mouse.down();
      await page.mouse.move(box!.x + box!.width * 0.4, box!.y + box!.height * 0.4);
      await canvas.dispatchEvent('pointercancel', {
        bubbles: true,
        isPrimary: true,
        pointerId: 1,
      });
      await page.mouse.up();
    }

    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'CANCELLED');
    await expect(page.getByTestId('cancelled-detail')).toContainText(
      'Thao tác chạm hoặc kéo bị gián đoạn.',
    );
  });

  test('ENG-INPUT-03: keyboard Space starts and completes round while editable inputs stay safe', async ({
    page,
  }) => {
    await page.goto(HARNESS_URL);

    // Typing Space in editable input must NOT start the game
    const input = page.getByTestId('harness-editable-input');
    await input.focus();
    await page.keyboard.type('hello world');
    await expect(input).toHaveValue('hello world');
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'READY');

    // Blur editable input and press Space to start, then Space to complete
    await page.evaluate(() => {
      const el = document.activeElement;
      if (el instanceof HTMLElement) el.blur();
    });
    await page.keyboard.press('Space');
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'PLAYING');

    await page.keyboard.press('Space');
    await expect(page.getByTestId('game-shell')).toHaveAttribute('data-game-state', 'COMPLETED');
    await expect(page.getByTestId('result-summary')).toContainText('Hoàn tất bằng phím');
  });

  test('ENG-INPUT-04: clipboard copy success and accessible fallback on clipboard failure', async ({
    page,
    context,
  }, testInfo) => {
    const isMobile = isMobileProject(testInfo);

    // Test accessible fallback when clipboard API rejects
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: () => Promise.reject(new Error('Clipboard blocked')),
        },
      });
    });

    await page.goto(HARNESS_URL);
    await tapOrClickLocator(page, isMobile, page.getByTestId('harness-complete-imperfect'));

    const copyBtn = page.getByRole('button', { name: /Thách bạn|Challenge a friend|Challenge/ });
    await tapOrClickLocator(page, isMobile, copyBtn);

    await expect(page.getByTestId('clipboard-fallback')).toBeVisible();
    await expect(page.getByTestId('clipboard-fallback')).toContainText(
      'Không thể tự sao chép',
    );
    await expect(copyBtn).toHaveText('Thách bạn');

    // Now test clipboard success in a clean page
    await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
    const page2 = await context.newPage();
    await page2.addInitScript(() => {
      let copied = '';
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: (text: string) => {
            copied = text;
            return Promise.resolve();
          },
          readText: () => Promise.resolve(copied),
        },
      });
    });
    await page2.goto(HARNESS_URL);
    await tapOrClickLocator(page2, isMobile, page2.getByTestId('harness-complete-imperfect'));
    await tapOrClickLocator(page2, isMobile, page2.getByRole('button', { name: /Thách bạn|Challenge a friend|Challenge/ }));
    await expect(page2.getByRole('button', { name: 'Đã sao chép' })).toBeVisible();
    await page2.close();
  });
});
