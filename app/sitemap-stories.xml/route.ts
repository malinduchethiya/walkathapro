import {
  buildStoriesSitemapXml,
  fetchPublishedStoryEntriesForSitemap,
} from '@/lib/sitemap-server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const stories = await fetchPublishedStoryEntriesForSitemap();
  const xml = buildStoriesSitemapXml(stories);

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=0, must-revalidate',
    },
  });
}
