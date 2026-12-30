import type { MetadataRoute } from 'next';
import { getConfiguredSiteOrigin } from '../lib/siteConfig.ts';

export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  const origin = getConfiguredSiteOrigin();

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/vi/best/', '/en/best/'],
    },
    ...(origin ? { sitemap: `${origin}/sitemap.xml` } : {}),
  };
}
