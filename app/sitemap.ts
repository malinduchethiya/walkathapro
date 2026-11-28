import type { MetadataRoute } from 'next';
import firebaseConfig from '../firebase-applet-config.json';

interface FirestoreStoryDoc {
  name?: string;
  fields?: {
    published?: { booleanValue?: boolean };
    publishedAt?: { integerValue?: string; doubleValue?: number };
  };
  updateTime?: string;
}

async function fetchPublishedStoryIdsForSitemap(): Promise<
  { id: string; lastModified: Date }[]
> {
  try {
    const projectId = firebaseConfig.projectId;
    const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
    const apiKey = firebaseConfig.apiKey;
    if (!projectId || !apiKey) return [];

    const items: { id: string; lastModified: Date }[] = [];
    let pageToken = '';

    // Paginate up to 10 pages (3,000 stories) so all 600+ stories are indexed
    for (let page = 0; page < 10; page++) {
      const tokenParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '';
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        projectId
      )}/databases/${encodeURIComponent(
        databaseId
      )}/documents/stories?pageSize=300${tokenParam}&key=${encodeURIComponent(apiKey)}`;

      const res = await fetch(url, {
        next: { revalidate: 300 },
        signal: AbortSignal.timeout(5000),
      });

      if (!res.ok) break;
      const data = (await res.json()) as {
        documents?: FirestoreStoryDoc[];
        nextPageToken?: string;
      };

      if (Array.isArray(data.documents)) {
        for (const doc of data.documents) {
          if (!doc.name) continue;
          const isPublished = doc.fields?.published?.booleanValue === true;
          const pubAtRaw =
            Number(doc.fields?.publishedAt?.integerValue) ||
            Number(doc.fields?.publishedAt?.doubleValue) ||
            0;
          if (!isPublished && pubAtRaw <= 0) continue;

          const segments = doc.name.split('/');
          const id = segments[segments.length - 1];
          if (!id) continue;

          const lastModified = doc.updateTime
            ? new Date(doc.updateTime)
            : pubAtRaw > 0
              ? new Date(pubAtRaw)
              : new Date();
          items.push({ id, lastModified });
        }
      }

      if (!data.nextPageToken) break;
      pageToken = data.nextPageToken;
    }

    return items;
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (process.env.APP_URL || 'https://walkatha.pro').replace(/\/$/, '');
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      lastModified: now,
      changeFrequency: 'hourly',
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

  const stories = await fetchPublishedStoryIdsForSitemap();
  const storyRoutes: MetadataRoute.Sitemap = stories.map((story) => ({
    url: `${baseUrl}/story?id=${encodeURIComponent(story.id)}`,
    lastModified: story.lastModified,
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  return [...staticRoutes, ...storyRoutes];
}
