import type { MetadataRoute } from 'next';
import { listGames } from '../games/registry.ts';
import { getConfiguredSiteOrigin } from '../lib/siteConfig.ts';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = getConfiguredSiteOrigin();
  if (!origin) {
    return [];
  }

  const games = listGames();
  const entries: MetadataRoute.Sitemap = [];

  const homeVi = `${origin}/`;
  const homeEn = `${origin}/en/`;
  entries.push(
    {
      url: homeVi,
      changeFrequency: 'weekly',
      priority: 1.0,
      alternates: {
        languages: {
          vi: homeVi,
          en: homeEn,
          'x-default': homeVi,
        },
      },
    },
    {
      url: homeEn,
      changeFrequency: 'weekly',
      priority: 0.9,
      alternates: {
        languages: {
          vi: homeVi,
          en: homeEn,
          'x-default': homeVi,
        },
      },
    },
  );

  const aboutVi = `${origin}/vi/about/`;
  const aboutEn = `${origin}/en/about/`;
  entries.push(
    {
      url: aboutVi,
      changeFrequency: 'monthly',
      priority: 0.6,
      alternates: {
        languages: {
          vi: aboutVi,
          en: aboutEn,
          'x-default': aboutVi,
        },
      },
    },
    {
      url: aboutEn,
      changeFrequency: 'monthly',
      priority: 0.6,
      alternates: {
        languages: {
          vi: aboutVi,
          en: aboutEn,
          'x-default': aboutVi,
        },
      },
    },
  );

  for (const game of games) {
    const viUrl = `${origin}/vi/${game.slug}/`;
    const enUrl = `${origin}/en/${game.slug}/`;
    entries.push(
      {
        url: viUrl,
        changeFrequency: 'weekly',
        priority: 0.8,
        alternates: {
          languages: {
            vi: viUrl,
            en: enUrl,
            'x-default': viUrl,
          },
        },
      },
      {
        url: enUrl,
        changeFrequency: 'weekly',
        priority: 0.8,
        alternates: {
          languages: {
            vi: viUrl,
            en: enUrl,
            'x-default': viUrl,
          },
        },
      },
    );
  }

  return entries;
}
