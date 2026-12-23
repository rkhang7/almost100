import { expect, type Page } from '@playwright/test';

export interface ProductionRouteCheck {
  readonly name: string;
  readonly url: string;
  readonly waitForReady: (page: Page) => Promise<void>;
}

export const PRODUCTION_ROUTES: readonly ProductionRouteCheck[] = [
  {
    name: 'home',
    url: '/',
    waitForReady: async (page) => {
      await expect(
        page.getByRole('heading', { level: 1, name: /Bạn có thể đạt 100%\s*\?/ }),
      ).toBeVisible();
    },
  },
  {
    name: 'circle',
    url: '/vi/perfect-circle/',
    waitForReady: async (page) => {
      await expect(page.getByTestId('game-canvas')).toBeVisible();
      await expect(
        page.getByRole('heading', { level: 1, name: 'Vẽ vòng tròn' }),
      ).toBeVisible();
    },
  },
  {
    name: 'center',
    url: '/vi/find-center/',
    waitForReady: async (page) => {
      await expect(page.getByTestId('game-canvas')).toBeVisible();
      await expect(
        page.getByRole('heading', { level: 1, name: 'Tìm tâm' }),
      ).toBeVisible();
    },
  },
  {
    name: 'timer',
    url: '/vi/perfect-second/',
    waitForReady: async (page) => {
      await expect(page.getByTestId('timer-surface')).toBeVisible();
      await expect(page.getByRole('button', { name: /Bắt đầu/ })).toBeVisible();
    },
  },
  {
    name: 'best',
    url: '/vi/best/',
    waitForReady: async (page) => {
      await expect(
        page.getByRole('heading', { level: 1, name: 'Kỷ lục cá nhân' }),
      ).toBeVisible();
      await expect(page.getByTestId('records-storage-banner')).toBeVisible();
    },
  },
  {
    name: 'about',
    url: '/vi/about/',
    waitForReady: async (page) => {
      await expect(
        page.getByRole('heading', { level: 1, name: 'Almost100 là gì?' }),
      ).toBeVisible();
    },
  },
];
