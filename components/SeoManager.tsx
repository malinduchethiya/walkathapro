'use client';

import { useEffect } from 'react';
import { testConnection } from '@/lib/firebase';
import { fetchSeoSettings } from '@/lib/firestore-service';
import { normalizeSeoKeywords } from '@/lib/story-utils';

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertJsonLd(id: string, data: Record<string, unknown>) {
  let script = document.getElementById(id) as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = id;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

interface SeoManagerProps {
  pageTitle?: string;
  pageDescription?: string;
  extraKeywords?: string[];
}

export default function SeoManager({
  pageTitle,
  pageDescription,
  extraKeywords,
}: SeoManagerProps) {
  const extraKeyString = (extraKeywords || []).join(',');

  useEffect(() => {
    let active = true;
    testConnection();

    async function syncSeo() {
      try {
        const seo = await fetchSeoSettings();
        if (!active) return;

        const mergedKeywords = normalizeSeoKeywords(
          [seo.keywords, extraKeyString].filter(Boolean).join(', ')
        );

        const resolvedTitle = pageTitle
          ? `${pageTitle} | ${seo.siteTitle}`
          : seo.siteTitle;
        const resolvedDescription = pageDescription || seo.siteDescription;

        const canonicalUrl = `https://walkatha.pro${window.location.pathname}${window.location.search}`;
        document.title = resolvedTitle;
        upsertCanonical(canonicalUrl);
        upsertMeta('name', 'description', resolvedDescription);
        upsertMeta('property', 'og:title', resolvedTitle);
        upsertMeta('property', 'og:description', resolvedDescription);
        upsertMeta('property', 'og:url', canonicalUrl);
        upsertMeta('name', 'twitter:title', resolvedTitle);
        upsertMeta('name', 'twitter:description', resolvedDescription);

        if (mergedKeywords.formatted) {
          upsertMeta('name', 'keywords', mergedKeywords.formatted);
        }

        upsertJsonLd('dynamic-site-seo-jsonld', {
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: seo.siteTitle,
          description: resolvedDescription,
          url: window.location.origin,
          ...(mergedKeywords.list.length > 0 ? { keywords: mergedKeywords.list } : {}),
        });
      } catch {
        // Keep SSR defaults if Firestore SEO doc cannot be read
      }
    }

    syncSeo();

    const handleSeoUpdated = () => {
      fetchSeoSettings(true).then(() => syncSeo()).catch(() => {});
    };
    window.addEventListener('walkatha:seo-updated', handleSeoUpdated);

    return () => {
      active = false;
      window.removeEventListener('walkatha:seo-updated', handleSeoUpdated);
    };
  }, [pageTitle, pageDescription, extraKeyString]);

  return null;
}
