import type { Metadata } from 'next';
import ErrorBoundary from '@/components/ErrorBoundary';
import { BODY_AD_SCRIPT } from '@/lib/ad-scripts';
import { getServerSeoSettings } from '@/lib/seo-server';
import './globals.css';

const FAVICON_PATH = '/favicon.jpg';
const UPLOADED_ICON_PATH =
  '/assets/aistudio/Gemini_Generated_Image_hv5tbshv5tbshv5t__1__de934ea9.jpg';

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getServerSeoSettings();
  const baseUrl = 'https://walkatha.pro';

  return {
    title: {
      default: seo.siteTitle,
      template: `%s | ${seo.siteTitle}`,
    },
    description: seo.siteDescription,
    applicationName: 'Walkatha',
    keywords: seo.keywordList.length > 0 ? seo.keywordList : undefined,
    metadataBase: new URL(baseUrl),
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-video-preview': -1,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
    icons: {
      icon: [
        { url: '/favicon.ico', sizes: 'any' },
        { url: FAVICON_PATH, type: 'image/jpeg', sizes: '48x48' },
        { url: FAVICON_PATH, type: 'image/jpeg', sizes: '96x96' },
        { url: FAVICON_PATH, type: 'image/jpeg', sizes: '192x192' },
        { url: UPLOADED_ICON_PATH, type: 'image/jpeg', sizes: '512x512' },
      ],
      shortcut: [
        { url: '/favicon.ico' },
        { url: FAVICON_PATH, type: 'image/jpeg' },
      ],
      apple: [{ url: '/apple-touch-icon.jpg', type: 'image/jpeg', sizes: '180x180' }],
    },
    manifest: '/manifest.webmanifest',
    openGraph: {
      title: seo.siteTitle,
      description: seo.siteDescription,
      url: baseUrl,
      type: 'website',
      siteName: 'Walkatha',
      images: [
        {
          url: FAVICON_PATH,
          width: 512,
          height: 512,
          alt: 'Walkatha Logo',
        },
      ],
    },
    twitter: {
      card: 'summary',
      title: seo.siteTitle,
      description: seo.siteDescription,
      images: [FAVICON_PATH],
    },
    other: {
      '6a97888e-site-verification': '414c3d6f023e9be2dffdbd847087c93a',
    },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const seo = await getServerSeoSettings();
  const baseUrl = 'https://walkatha.pro';

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${baseUrl}/#organization`,
        name: 'Walkatha',
        url: baseUrl,
        logo: {
          '@type': 'ImageObject',
          url: `${baseUrl}${FAVICON_PATH}`,
          width: 512,
          height: 512,
        },
      },
      {
        '@type': 'WebSite',
        '@id': `${baseUrl}/#website`,
        name: seo.siteTitle,
        alternateName: 'Walkatha',
        description: seo.siteDescription,
        url: baseUrl,
        publisher: {
          '@id': `${baseUrl}/#organization`,
        },
        ...(seo.keywordList.length > 0 ? { keywords: seo.keywordList } : {}),
      },
    ],
  };

  return (
    <html lang="en" className="bg-[#081226] text-white">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Noto+Sans+Sinhala:wght@400;500;600;700&display=swap"
        />
        <meta name="6a97888e-site-verification" content="414c3d6f023e9be2dffdbd847087c93a" />
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="icon" href="/favicon.jpg" type="image/jpeg" sizes="512x512" />
        <link rel="shortcut icon" href="/favicon.ico" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.jpg" />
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
        className="min-h-screen bg-[#081226] text-white antialiased selection:bg-[#4f5bd5] selection:text-white font-[family-name:var(--font-sans),'Noto_Sans_Sinhala',sans-serif]"
      >
        <ErrorBoundary>{children}</ErrorBoundary>
        <script
          suppressHydrationWarning
          type="application/javascript"
          dangerouslySetInnerHTML={{ __html: BODY_AD_SCRIPT }}
        />
      </body>
    </html>
  );
}
