import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import StoryReaderClient from '@/components/StoryReaderClient';
import { getServerSeoSettings, getServerStoryById } from '@/lib/seo-server';

interface StoryPageProps {
  searchParams: Promise<{ id?: string | string[] }>;
}

export async function generateMetadata({
  searchParams,
}: StoryPageProps): Promise<Metadata> {
  const params = await searchParams;
  const rawId = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const storyId = rawId?.trim() || '';

  const [seo, story] = await Promise.all([
    getServerSeoSettings(),
    storyId ? getServerStoryById(storyId) : Promise.resolve(null),
  ]);

  const canonicalUrl = storyId
    ? `https://walkatha.pro/story?id=${encodeURIComponent(storyId)}`
    : 'https://walkatha.pro/';

  const title = story ? story.title : seo.siteTitle;
  const description =
    story?.excerpt ||
    story?.content?.slice(0, 160) ||
    story?.branches?.[0]?.content?.slice(0, 160) ||
    seo.siteDescription;

  const keywords = Array.from(
    new Set([
      ...(seo.keywordList || []),
      ...(story?.tags || []),
      ...(story?.category ? [story.category] : []),
    ])
  );

  return {
    title,
    description,
    keywords: keywords.length > 0 ? keywords : undefined,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: `${title} | ${seo.siteTitle}`,
      description,
      url: canonicalUrl,
      type: 'article',
      siteName: 'Walkatha',
      images: story?.image
        ? [{ url: story.image, alt: title }]
        : [{ url: 'https://walkatha.pro/favicon.jpg', width: 512, height: 512, alt: 'Walkatha' }],
    },
    twitter: {
      card: story?.image ? 'summary_large_image' : 'summary',
      title: `${title} | ${seo.siteTitle}`,
      description,
      images: [story?.image || 'https://walkatha.pro/favicon.jpg'],
    },
  };
}

export default async function StoryPage({ searchParams }: StoryPageProps) {
  const params = await searchParams;
  const rawId = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const storyId = rawId?.trim() || '';
  const initialStory = storyId ? await getServerStoryById(storyId) : null;

  const articleJsonLd = initialStory
    ? {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: initialStory.title,
        description:
          initialStory.excerpt ||
          initialStory.content?.slice(0, 160) ||
          initialStory.branches?.[0]?.content?.slice(0, 160) ||
          initialStory.title,
        image: initialStory.image
          ? [initialStory.image]
          : ['https://walkatha.pro/favicon.jpg'],
        author: {
          '@type': 'Person',
          name: initialStory.author || 'Admin',
        },
        publisher: {
          '@type': 'Organization',
          name: 'Walkatha',
          logo: {
            '@type': 'ImageObject',
            url: 'https://walkatha.pro/favicon.jpg',
          },
        },
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': `https://walkatha.pro/story?id=${encodeURIComponent(initialStory.id)}`,
        },
        ...(initialStory.publishedAt || initialStory.createdAtMs
          ? {
              datePublished: new Date(
                initialStory.publishedAt || initialStory.createdAtMs
              ).toISOString(),
            }
          : {}),
        ...(initialStory.updatedAtMs || initialStory.publishedAt
          ? {
              dateModified: new Date(
                initialStory.updatedAtMs || initialStory.publishedAt
              ).toISOString(),
            }
          : {}),
      }
    : null;

  return (
    <>
      {articleJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(articleJsonLd).replace(/</g, '\\u003c'),
          }}
        />
      )}
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#081226] text-white flex items-center justify-center text-sm text-slate-300">
            Loading story...
          </div>
        }
      >
        <StoryReaderClient initialStory={initialStory} />
      </Suspense>
    </>
  );
}
