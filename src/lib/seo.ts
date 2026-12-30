import type { Metadata } from 'next';
import type { Locale } from '../i18n/types.ts';
import {
  getDictionary,
  getLocalizedAboutPath,
  getLocalizedGamePath,
  getLocalizedHomePath,
  getLocalizedRecordsPath,
} from '../i18n/index.ts';
import { getConfiguredSiteOrigin } from './siteConfig.ts';

export interface PageSeoInput {
  readonly locale: Locale;
  readonly title: string;
  readonly description: string;
  readonly viPath: string;
  readonly enPath: string;
  readonly noIndex?: boolean;
}

export function buildAbsoluteUrl(origin: string, pathname: string): string {
  return new URL(pathname, `${origin}/`).toString();
}

export function buildPageMetadata(input: PageSeoInput): Metadata {
  const origin = getConfiguredSiteOrigin();
  const selfPath = input.locale === 'en' ? input.enPath : input.viPath;
  const ogLocale = input.locale === 'en' ? 'en_US' : 'vi_VN';
  const alternateOgLocale = input.locale === 'en' ? 'vi_VN' : 'en_US';

  const metadata: Metadata = {
    title: input.title,
    description: input.description,
    openGraph: {
      title: input.title,
      description: input.description,
      type: 'website',
      siteName: 'Almost100',
      locale: ogLocale,
      alternateLocale: [alternateOgLocale],
      ...(origin ? { url: buildAbsoluteUrl(origin, selfPath) } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: input.title,
      description: input.description,
    },
  };

  if (input.noIndex) {
    metadata.robots = {
      index: false,
      follow: false,
    };
  } else if (origin) {
    const viUrl = buildAbsoluteUrl(origin, input.viPath);
    const enUrl = buildAbsoluteUrl(origin, input.enPath);
    const selfUrl = input.locale === 'en' ? enUrl : viUrl;
    metadata.alternates = {
      canonical: selfUrl,
      languages: {
        vi: viUrl,
        en: enUrl,
        'x-default': viUrl,
      },
    };
  }

  return metadata;
}

export function buildHomeMetadata(locale: Locale): Metadata {
  const dict = getDictionary(locale);
  return buildPageMetadata({
    locale,
    title: dict.home.seoTitle,
    description: dict.home.seoDescription,
    viPath: getLocalizedHomePath('vi'),
    enPath: getLocalizedHomePath('en'),
  });
}

export function buildAboutMetadata(locale: Locale): Metadata {
  const dict = getDictionary(locale);
  return buildPageMetadata({
    locale,
    title: dict.about.seoTitle,
    description: dict.about.seoDescription,
    viPath: getLocalizedAboutPath('vi'),
    enPath: getLocalizedAboutPath('en'),
  });
}

export function buildRecordsMetadata(locale: Locale): Metadata {
  const dict = getDictionary(locale);
  return buildPageMetadata({
    locale,
    title: dict.records.seoTitle,
    description: dict.records.seoDescription,
    viPath: getLocalizedRecordsPath('vi'),
    enPath: getLocalizedRecordsPath('en'),
    noIndex: true,
  });
}

export function buildGameMetadata(slug: string, locale: Locale): Metadata {
  const dict = getDictionary(locale);
  const game = dict.games[slug];
  return buildPageMetadata({
    locale,
    title: game ? game.seoTitle : `Almost100`,
    description: game ? game.seoDescription : dict.home.seoDescription,
    viPath: getLocalizedGamePath(slug, 'vi'),
    enPath: getLocalizedGamePath(slug, 'en'),
  });
}

export function buildGameJsonLd(slug: string, locale: Locale) {
  const dict = getDictionary(locale);
  const game = dict.games[slug];
  const origin = getConfiguredSiteOrigin();
  const selfPath = getLocalizedGamePath(slug, locale);
  const homePath = getLocalizedHomePath(locale);

  if (!game) {
    return null;
  }

  const webApp: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: game.title,
    description: game.seoDescription,
    applicationCategory: 'GameApplication',
    operatingSystem: 'Any',
    inLanguage: locale,
    isAccessibleForFree: true,
    ...(origin ? { url: buildAbsoluteUrl(origin, selfPath) } : {}),
  };

  const breadcrumb: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: dict.nav.home,
        ...(origin ? { item: buildAbsoluteUrl(origin, homePath) } : {}),
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: game.title,
        ...(origin ? { item: buildAbsoluteUrl(origin, selfPath) } : {}),
      },
    ],
  };

  return [webApp, breadcrumb];
}
