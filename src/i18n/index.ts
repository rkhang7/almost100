import { enDictionary } from './locales/en.ts';
import { viDictionary } from './locales/vi.ts';
import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  SUPPORTED_LOCALES,
  type Dictionary,
  type Locale,
} from './types.ts';

export type { Dictionary, GameSeoExample, GameTranslation, Locale } from './types.ts';
export { DEFAULT_LOCALE, LOCALE_STORAGE_KEY, SUPPORTED_LOCALES } from './types.ts';

const DICTIONARIES: Readonly<Record<Locale, Dictionary>> = Object.freeze({
  vi: viDictionary,
  en: enDictionary,
});

export function isSupportedLocale(value: unknown): value is Locale {
  return value === 'vi' || value === 'en';
}

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale] ?? DICTIONARIES[DEFAULT_LOCALE];
}

export function detectLocaleFromPath(pathname: string): Locale {
  if (pathname === '/en' || pathname === '/en/' || pathname.startsWith('/en/')) {
    return 'en';
  }
  return 'vi';
}

/**
 * Maps any Almost100 pathname to its equivalent route in `targetLocale`.
 * Preserves `/` as the canonical Vietnamese homepage (never `/vi/`).
 */
export function getLocalizedPath(pathname: string, targetLocale: Locale): string {
  const normalized = pathname.trim() || '/';
  const withoutTrailing =
    normalized.length > 1 && normalized.endsWith('/')
      ? normalized.slice(0, -1)
      : normalized;

  if (targetLocale === 'en') {
    if (withoutTrailing === '/' || withoutTrailing === '/vi') {
      return '/en/';
    }
    if (withoutTrailing === '/en' || withoutTrailing.startsWith('/en/')) {
      return `${withoutTrailing}/`;
    }
    if (withoutTrailing.startsWith('/vi/')) {
      return `/en/${withoutTrailing.slice(4)}/`;
    }
    return '/en/';
  }

  // targetLocale === 'vi'
  if (withoutTrailing === '/' || withoutTrailing === '/en' || withoutTrailing === '/vi') {
    return '/';
  }
  if (withoutTrailing.startsWith('/en/')) {
    return `/vi/${withoutTrailing.slice(4)}/`;
  }
  if (withoutTrailing.startsWith('/vi/')) {
    return `${withoutTrailing}/`;
  }
  return '/';
}

export function getLocalizedGamePath(slug: string, locale: Locale): string {
  return locale === 'en' ? `/en/${slug}/` : `/vi/${slug}/`;
}

export function getLocalizedRecordsPath(locale: Locale): string {
  return locale === 'en' ? '/en/best/' : '/vi/best/';
}

export function getLocalizedAboutPath(locale: Locale): string {
  return locale === 'en' ? '/en/about/' : '/vi/about/';
}

export function getLocalizedHomePath(locale: Locale): string {
  return locale === 'en' ? '/en/' : '/';
}

export function readStoredLocale(): Locale | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    return isSupportedLocale(stored) ? stored : null;
  } catch {
    return null;
  }
}

export function persistLocalePreference(locale: Locale): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore storage errors (private mode, quota, restricted storage)
  }
}
