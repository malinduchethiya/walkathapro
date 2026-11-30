import type { Metadata } from 'next';
import PublicHomeClient from '@/components/PublicHomeClient';

export const metadata: Metadata = {
  alternates: {
    canonical: 'https://walkatha.pro/',
  },
};

export default function HomePage() {
  return <PublicHomeClient />;
}
