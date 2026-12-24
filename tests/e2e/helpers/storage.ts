import type { Page } from '@playwright/test';

export const V1_STORAGE_KEY = 'almost100.playful.v1';
export const V2_STORAGE_KEY = 'almost100.playful.v2';

export interface ModernResultFixtureOptions {
  readonly gameId: 'perfect-circle' | 'find-center' | 'perfect-second';
  readonly inputType?: 'mouse' | 'touch' | 'pen' | 'keyboard';
  readonly rawError: number;
  readonly scale: number;
  readonly unit: string;
  readonly playedAt?: string;
  readonly summaryText?: string;
  readonly meta?: Record<string, unknown>;
}

export function buildModernResultFixture(opts: ModernResultFixtureOptions) {
  const inputType = opts.inputType ?? 'mouse';
  const normalizedError = opts.rawError / opts.scale;
  const isPerfect = opts.rawError === 0;
  const score = isPerfect
    ? 100
    : Math.min(99.99, Math.max(0, 100 * (1 - normalizedError)));

  return {
    gameId: opts.gameId,
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    inputType,
    rawError: opts.rawError,
    normalizedError,
    scale: opts.scale,
    score,
    isPerfect,
    unit: opts.unit,
    playedAt: opts.playedAt ?? '2026-12-23T01:00:00.000Z',
    summaryText: opts.summaryText ?? `Lệch ${opts.rawError} ${opts.unit}`,
    status: 'completed' as const,
    ...(opts.meta ? { meta: opts.meta } : {}),
  };
}

export async function seedInitialStorage(
  page: Page,
  options: {
    v1Raw?: string;
    v2Raw?: string;
  },
): Promise<void> {
  await page.addInitScript(
    ({ v1Key, v2Key, v1Raw, v2Raw }) => {
      if (v1Raw !== undefined && !window.localStorage.getItem(v1Key)) {
        window.localStorage.setItem(v1Key, v1Raw);
      }
      if (v2Raw !== undefined && !window.localStorage.getItem(v2Key)) {
        window.localStorage.setItem(v2Key, v2Raw);
      }
    },
    {
      v1Key: V1_STORAGE_KEY,
      v2Key: V2_STORAGE_KEY,
      v1Raw: options.v1Raw,
      v2Raw: options.v2Raw,
    },
  );
}

export async function installLocalStorageErrorMock(
  page: Page,
  mode: 'security-get' | 'quota-set',
): Promise<void> {
  if (mode === 'security-get') {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get() {
          const err = new Error('Storage disabled');
          err.name = 'SecurityError';
          throw err;
        },
      });
    });
    return;
  }

  await page.addInitScript(() => {
    const proto = Object.getPrototypeOf(window.localStorage);
    const originalSetItem = proto.setItem;
    Object.defineProperty(proto, 'setItem', {
      configurable: true,
      value(key: string, value: string) {
        if (key === 'almost100.playful.v2') {
          const err = new Error('Quota exceeded');
          err.name = 'QuotaExceededError';
          throw err;
        }
        return originalSetItem.call(this, key, value);
      },
    });
  });
}
