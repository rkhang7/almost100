import { expect, test } from '@playwright/test';
import { ROUTES } from '../e2e/helpers/routes';
import {
  buildModernResultFixture,
  seedInitialStorage,
  V1_STORAGE_KEY,
  V2_STORAGE_KEY,
} from '../e2e/helpers/storage';
import { openFindCenter } from '../e2e/find-center/helpers';
import { openPerfectCircle } from '../e2e/perfect-circle/helpers';
import { openPerfectSecondWithClock } from '../e2e/perfect-second/helpers';

test.describe('Static Production Legacy Migration', () => {
  test('STATIC-MIG-01: migrates V1 on /vi/best/, preserves V1 byte-for-byte, and stays idempotent', async ({
    page,
  }) => {
    const rawV1 = JSON.stringify([
      { g: 0, n: 94.5 },
      { g: 1, n: 97.25 },
      { g: 2, n: 100 },
    ]);
    await seedInitialStorage(page, { v1Raw: rawV1 });

    await page.goto(ROUTES.BEST);
    await expect(page.getByTestId('legacy-history-section')).toBeVisible();
    await expect(page.getByTestId('legacy-game-perfect-circle')).toContainText(
      '94,50%',
    );
    await expect(page.getByTestId('legacy-game-find-center')).toContainText(
      '97,25%',
    );
    await expect(page.getByTestId('legacy-game-perfect-second')).toContainText(
      '100,00%',
    );
    await expect(page.getByTestId('legacy-game-perfect-second')).toContainText(
      'Điểm lịch sử chưa xác minh',
    );

    const afterFirst = await page.evaluate(
      ({ v1Key, v2Key }) => ({
        v1: window.localStorage.getItem(v1Key),
        v2: JSON.parse(window.localStorage.getItem(v2Key) ?? 'null'),
      }),
      { v1Key: V1_STORAGE_KEY, v2Key: V2_STORAGE_KEY },
    );
    expect(afterFirst.v1).toBe(rawV1);
    expect(afterFirst.v2.legacy.status).toBe('completed');
    expect(afterFirst.v2.legacy.importedCount).toBe(3);

    await page.reload();
    await expect(
      page.getByTestId('legacy-game-perfect-circle').locator('li'),
    ).toHaveCount(1);
    await expect(
      page.getByTestId('legacy-game-find-center').locator('li'),
    ).toHaveCount(1);
    await expect(
      page.getByTestId('legacy-game-perfect-second').locator('li'),
    ).toHaveCount(1);
  });

  test('STATIC-MIG-02: direct entry into each game route migrates V1 while preserving existing V2 records', async ({
    browser,
  }) => {
    const rawV1 = JSON.stringify([
      { g: 0, n: 88.2 },
      { g: 2, n: 95.1 },
    ]);
    const existingModern = buildModernResultFixture({
      gameId: 'find-center',
      rawError: 5,
      scale: 250,
      unit: 'grid-unit',
    });
    const rawV2 = JSON.stringify({
      schemaVersion: 2,
      groups: [
        {
          group: {
            gameId: 'find-center',
            rulesVersion: 1,
            scoringVersion: 1,
            difficulty: 'standard',
            inputType: 'mouse',
            unit: 'grid-unit',
          },
          history: [existingModern],
          best: existingModern,
        },
      ],
    });

    for (const entry of ['circle', 'center', 'timer'] as const) {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      await seedInitialStorage(page, { v1Raw: rawV1, v2Raw: rawV2 });

      if (entry === 'circle') {
        await openPerfectCircle(page);
      } else if (entry === 'center') {
        await openFindCenter(page);
      } else {
        await openPerfectSecondWithClock(page);
      }

      // Trigger visit to /vi/best/ and verify both modern V2 & migrated V1 coexist
      await page.goto(ROUTES.BEST);
      await expect(page.getByTestId('record-game-card-find-center')).toContainText(
        '98,00%',
      );
      await expect(page.getByTestId('legacy-game-perfect-circle')).toContainText(
        '88,20%',
      );
      await expect(page.getByTestId('legacy-game-perfect-second')).toContainText(
        '95,10%',
      );
      expect(
        await page.evaluate((k) => window.localStorage.getItem(k), V1_STORAGE_KEY),
      ).toBe(rawV1);

      await ctx.close();
    }
  });
});
