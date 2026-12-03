import type { Metadata } from 'next';
import PublicHomeClient from '@/components/PublicHomeClient';
import {
  getServerCategories,
  getServerPublishedStories,
} from '@/lib/seo-server';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  alternates: {
    canonical: 'https://walkatha.pro/',
  },
};

export default async function HomePage() {
  const [initialStories, initialCategories] = await Promise.all([
    getServerPublishedStories(40),
    getServerCategories(),
  ]);

  return (
    <PublicHomeClient
      initialStories={initialStories}
      initialCategories={initialCategories}
    />
  );
}
