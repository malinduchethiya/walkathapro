import type { MetadataRoute } from 'next';

const CANONICAL_SITE_URL = 'https://walkatha.pro';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/story', '/privacy-policy', '/terms-and-conditions', '/favicon.jpg', '/favicon.ico', '/apple-touch-icon.jpg', '/assets/'],
        disallow: ['/admin', '/api/'],
      },
      {
        userAgent: 'Googlebot',
        allow: ['/', '/story', '/privacy-policy', '/terms-and-conditions', '/favicon.jpg', '/favicon.ico', '/apple-touch-icon.jpg', '/assets/'],
        disallow: ['/admin', '/api/'],
      },
      {
        userAgent: 'Googlebot-Image',
        allow: ['/', '/favicon.jpg', '/favicon.ico', '/apple-touch-icon.jpg', '/assets/'],
      },
    ],
    sitemap: `${CANONICAL_SITE_URL}/sitemap.xml`,
    host: CANONICAL_SITE_URL,
  };
}
