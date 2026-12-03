import type { MetadataRoute } from 'next';

const CANONICAL_SITE_URL = 'https://walkatha.pro';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin', '/api/'],
    },
    sitemap: [
      `${CANONICAL_SITE_URL}/sitemap.xml`,
      `${CANONICAL_SITE_URL}/sitemap-stories.xml`,
    ],
  };
}
