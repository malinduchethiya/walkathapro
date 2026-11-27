import type { Metadata } from 'next';
import { Noto_Sans_Sinhala, Plus_Jakarta_Sans } from 'next/font/google';
import ErrorBoundary from '@/components/ErrorBoundary';
import { getServerSeoSettings } from '@/lib/seo-server';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const notoSinhala = Noto_Sans_Sinhala({
  subsets: ['sinhala'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sinhala',
  display: 'swap',
});

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getServerSeoSettings();
  const baseUrl = process.env.APP_URL || 'https://walkatha.pro';

  return {
    title: seo.siteTitle,
    description: seo.siteDescription,
    keywords: seo.keywordList.length > 0 ? seo.keywordList : undefined,
    metadataBase: new URL(baseUrl),
    openGraph: {
      title: seo.siteTitle,
      description: seo.siteDescription,
      type: 'website',
      siteName: seo.siteTitle,
    },
    twitter: {
      card: 'summary_large_image',
      title: seo.siteTitle,
      description: seo.siteDescription,
    },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const seo = await getServerSeoSettings();
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: seo.siteTitle,
    description: seo.siteDescription,
    url: process.env.APP_URL || 'https://walkatha.pro',
    ...(seo.keywordList.length > 0 ? { keywords: seo.keywordList } : {}),
  };

  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${notoSinhala.variable} bg-[#081226] text-white`}
    >
      <head>
        <script
          id="ssr-site-seo-jsonld"
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
          }}
        />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[#081226] text-white antialiased selection:bg-[#4f5bd5] selection:text-white font-[family-name:var(--font-sans),var(--font-sinhala),sans-serif]"
      >
        <ErrorBoundary>{children}</ErrorBoundary>
      </body>
    </html>
  );
}
