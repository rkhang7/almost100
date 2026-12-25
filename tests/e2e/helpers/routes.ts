import { expect, type Page } from '@playwright/test';

export interface ExpectedGameEntry {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly url: string;
}

export const EXPECTED_RELEASED_GAMES: readonly ExpectedGameEntry[] = [
  { id: 'perfect-circle', slug: 'perfect-circle', title: 'Vẽ vòng tròn', url: '/vi/perfect-circle/' },
  { id: 'find-center', slug: 'find-center', title: 'Tìm tâm', url: '/vi/find-center/' },
  { id: 'perfect-second', slug: 'perfect-second', title: 'Đếm 10 giây', url: '/vi/perfect-second/' },
  { id: 'split-in-half', slug: 'split-in-half', title: 'Chia đôi hình', url: '/vi/split-in-half/' },
  { id: 'perfect-line', slug: 'perfect-line', title: 'Vẽ đường thẳng', url: '/vi/perfect-line/' },
  { id: 'perfect-angle', slug: 'perfect-angle', title: 'Ước lượng góc', url: '/vi/perfect-angle/' },
  { id: 'invisible-ball', slug: 'invisible-ball', title: 'Quả bóng vô hình', url: '/vi/invisible-ball/' },
  { id: 'perfect-fill', slug: 'perfect-fill', title: 'Đổ đầy chính xác', url: '/vi/perfect-fill/' },
  { id: 'color-match', slug: 'color-match', title: 'Pha màu', url: '/vi/color-match/' },
  { id: 'same-size', slug: 'same-size', title: 'Ghi nhớ kích thước', url: '/vi/same-size/' },
];

export const ROUTES = {
  HOME: '/',
  PERFECT_CIRCLE: '/vi/perfect-circle/',
  FIND_CENTER: '/vi/find-center/',
  PERFECT_SECOND: '/vi/perfect-second/',
  SPLIT_IN_HALF: '/vi/split-in-half/',
  PERFECT_LINE: '/vi/perfect-line/',
  PERFECT_ANGLE: '/vi/perfect-angle/',
  INVISIBLE_BALL: '/vi/invisible-ball/',
  PERFECT_FILL: '/vi/perfect-fill/',
  COLOR_MATCH: '/vi/color-match/',
  SAME_SIZE: '/vi/same-size/',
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
    name: 'invisible-ball',
    url: ROUTES.INVISIBLE_BALL,
    title: 'Quả bóng vô hình — Almost100',
    waitForReady: async (page) => {
      await expect(page.getByTestId('game-canvas')).toBeVisible();
      await expect(
        page.getByRole('heading', { level: 1, name: 'Quả bóng vô hình' }),
      ).toBeVisible();
    },
  },
  {
    name: 'perfect-fill',
    url: ROUTES.PERFECT_FILL,
    title: 'Đổ đầy chính xác — Almost100',
    waitForReady: async (page) => {
      await expect(page.getByTestId('game-canvas')).toBeVisible();
      await expect(
        page.getByRole('heading', { level: 1, name: 'Đổ đầy chính xác' }),
      ).toBeVisible();
    },
  },
  {
    name: 'color-match',
    url: ROUTES.COLOR_MATCH,
    title: 'Pha màu — Almost100',
    waitForReady: async (page) => {
      await expect(page.getByTestId('color-match-target-swatch')).toBeVisible();
      await expect(
        page.getByRole('heading', { level: 1, name: 'Pha màu' }),
      ).toBeVisible();
    },
  },
  {
    name: 'same-size',
    url: ROUTES.SAME_SIZE,
    title: 'Ghi nhớ kích thước — Almost100',
    waitForReady: async (page) => {
      await expect(page.getByTestId('game-canvas')).toBeVisible();
      await expect(
        page.getByRole('heading', { level: 1, name: 'Ghi nhớ kích thước' }),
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
