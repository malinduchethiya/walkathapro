import type { MetadataRoute } from 'next';
import {
  buildStoryUrl,
  CANONICAL_SITE_URL,
  fetchPublishedStoryEntriesForSitemap,
} from '@/lib/sitemap-server';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = CANONICAL_SITE_URL;
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${baseUrl}/privacy-policy`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${baseUrl}/terms-and-conditions`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
  ];

  const stories = await fetchPublishedStoryEntriesForSitemap();
  const storyRoutes: MetadataRoute.Sitemap = stories.map((story) => ({
    url: buildStoryUrl(story.id, baseUrl),
    lastModified: story.lastModified,
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  return [...staticRoutes, ...storyRoutes];
}
