import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import StoryReaderClient from '@/components/StoryReaderClient';

interface StoryPageProps {
  searchParams: Promise<{ id?: string | string[] }>;
}

export async function generateMetadata({
  searchParams,
}: StoryPageProps): Promise<Metadata> {
  const params = await searchParams;
  const rawId = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const canonicalUrl = rawId
    ? `https://walkatha.pro/story?id=${encodeURIComponent(rawId)}`
    : 'https://walkatha.pro/story';

  return {
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      url: canonicalUrl,
    },
  };
}

export default function StoryPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#081226] text-white flex items-center justify-center text-sm text-slate-300">
          Loading story...
        </div>
      }
    >
      <StoryReaderClient />
    </Suspense>
  );
}
