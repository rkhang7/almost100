import { expect, type Page } from '@playwright/test';

export const ROUTES = {
  HOME: '/',
  PERFECT_CIRCLE: '/vi/perfect-circle/',
  FIND_CENTER: '/vi/find-center/',
  PERFECT_SECOND: '/vi/perfect-second/',
  SPLIT_IN_HALF: '/vi/split-in-half/',
  PERFECT_LINE: '/vi/perfect-line/',
  PERFECT_ANGLE: '/vi/perfect-angle/',
  BEST: '/vi/best/',
  ABOUT: '/vi/about/',
} as const;

export const ABSENT_LEGACY_OR_DEV_PATHS = [
  '/prototype.html',
  '/dev/engine-harness/',
  '/dev/engine-harness',
] as const;

export interface ProductionRouteCheck {
  readonly name: string;
  readonly url: string;
  readonly title: string;
  readonly robots?: string;
  readonly waitForReady: (page: Page) => Promise<void>;
}

export const PRODUCTION_ROUTES: readonly ProductionRouteCheck[] = [
  {
    name: 'home',
    url: ROUTES.HOME,
    title: 'Almost100 — Bạn có thể đạt 100%?',
    waitForReady: async (page) => {
      await expect(
        page.getByRole('heading', { level: 1, name: /Bạn có thể đạt 100%\s*\?/ }),
      ).toBeVisible();
    },
  },
  {
    name: 'circle',
    url: ROUTES.PERFECT_CIRCLE,
    title: 'Vẽ vòng tròn — Almost100',
    waitForReady: async (page) => {
      await expect(page.getByTestId('game-canvas')).toBeVisible();
      await expect(
        page.getByRole('heading', { level: 1, name: 'Vẽ vòng tròn' }),
      ).toBeVisible();
    },
  },
  {
    name: 'center',
    url: ROUTES.FIND_CENTER,
    title: 'Tìm tâm — Almost100',
    waitForReady: async (page) => {
      await expect(page.getByTestId('game-canvas')).toBeVisible();
      await expect(
        page.getByRole('heading', { level: 1, name: 'Tìm tâm' }),
      ).toBeVisible();
    },
  },
  {
    name: 'timer',
    url: ROUTES.PERFECT_SECOND,
    title: 'Đếm 10 giây — Almost100',
    waitForReady: async (page) => {
      await expect(page.getByTestId('timer-surface')).toBeVisible();
      await expect(page.getByRole('button', { name: /Bắt đầu/ })).toBeVisible();
    },
  },
  {
    name: 'split',
    url: ROUTES.SPLIT_IN_HALF,
    title: 'Chia đôi hình | Almost100',
    waitForReady: async (page) => {
      await expect(page.getByTestId('game-canvas')).toBeVisible();
      await expect(
        page.getByRole('heading', { level: 1, name: 'Chia đôi hình' }),
      ).toBeVisible();
    },
  },
  {
    name: 'line',
    url: ROUTES.PERFECT_LINE,
    title: 'Vẽ đường thẳng | Almost100',
    waitForReady: async (page) => {
      await expect(page.getByTestId('game-canvas')).toBeVisible();
      await expect(
        page.getByRole('heading', { level: 1, name: 'Vẽ đường thẳng' }),
      ).toBeVisible();
    },
  },
  {
    name: 'angle',
    url: ROUTES.PERFECT_ANGLE,
    title: 'Ước lượng góc | Almost100',
    waitForReady: async (page) => {
      await expect(page.getByTestId('game-canvas')).toBeVisible();
      await expect(
        page.getByRole('heading', { level: 1, name: 'Ước lượng góc' }),
      ).toBeVisible();
    },
  },
  {
    name: 'best',
    url: ROUTES.BEST,
    title: 'Kỷ lục cá nhân — Almost100',
    robots: 'noindex, nofollow',
    waitForReady: async (page) => {
      await expect(
        page.getByRole('heading', { level: 1, name: 'Kỷ lục cá nhân' }),
      ).toBeVisible();
      await expect(page.getByTestId('records-storage-banner')).toBeVisible();
    },
  },
  {
    name: 'about',
    url: ROUTES.ABOUT,
    title: 'Giới thiệu — Almost100',
    waitForReady: async (page) => {
      await expect(
        page.getByRole('heading', { level: 1, name: 'Almost100 là gì?' }),
      ).toBeVisible();
    },
  },
];
