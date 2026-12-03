import firebaseConfig from '../firebase-applet-config.json';

export const CANONICAL_SITE_URL = 'https://walkatha.pro';

export interface SitemapStoryEntry {
  id: string;
  lastModified: Date;
}

interface FirestoreStoryDoc {
  name?: string;
  fields?: {
    published?: { booleanValue?: boolean };
    publishedAt?: { integerValue?: string; doubleValue?: number };
  };
  updateTime?: string;
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildStoryUrl(storyId: string, baseUrl = CANONICAL_SITE_URL): string {
  return `${baseUrl}/story?id=${encodeURIComponent(storyId)}`;
}

export function buildStoriesSitemapXml(
  stories: SitemapStoryEntry[],
  baseUrl = CANONICAL_SITE_URL
): string {
  const seen = new Set<string>();
  const urlBlocks: string[] = [];

  for (const story of stories) {
    if (!story.id || seen.has(story.id)) continue;
    seen.add(story.id);

    const loc = escapeXml(buildStoryUrl(story.id, baseUrl));
    const date =
      story.lastModified instanceof Date && !Number.isNaN(story.lastModified.getTime())
        ? story.lastModified
        : new Date();
    const lastmod = date.toISOString();

    urlBlocks.push(
      `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`
    );
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urlBlocks,
    '</urlset>',
  ].join('\n');
}

export async function fetchPublishedStoryEntriesForSitemap(): Promise<SitemapStoryEntry[]> {
  try {
    const projectId = firebaseConfig.projectId;
    const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
    const apiKey = firebaseConfig.apiKey;
    if (!projectId || !apiKey) return [];

    const items: SitemapStoryEntry[] = [];
    let pageToken = '';

    for (let page = 0; page < 50; page++) {
      const tokenParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '';
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        projectId
      )}/databases/${encodeURIComponent(
        databaseId
      )}/documents/stories?mask.fieldPaths=published&mask.fieldPaths=publishedAt&pageSize=1000${tokenParam}&key=${encodeURIComponent(
        apiKey
      )}`;

      const res = await fetch(url, {
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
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
