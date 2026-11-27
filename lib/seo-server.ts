import firebaseConfig from '../firebase-applet-config.json';
import { DEFAULT_SITE_DESCRIPTION, DEFAULT_SITE_TITLE, normalizeSeoKeywords } from './story-utils';

export interface ServerSeoData {
  siteTitle: string;
  siteDescription: string;
  keywords: string;
  keywordList: string[];
}

/**
 * Fetches public SEO settings via Firestore REST API on the server so search engine crawlers
 * receive dynamic <meta name="keywords"> and <meta name="description"> directly in SSR HTML.
 * Compatible with Next.js Node runtime and Cloudflare Workers/Pages Edge runtime.
 */
export async function getServerSeoSettings(): Promise<ServerSeoData> {
  const fallback: ServerSeoData = {
    siteTitle: DEFAULT_SITE_TITLE,
    siteDescription: DEFAULT_SITE_DESCRIPTION,
    keywords: '',
    keywordList: [],
  };

  try {
    const projectId = firebaseConfig.projectId;
    const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
    const apiKey = firebaseConfig.apiKey;
    if (!projectId || !apiKey) return fallback;

    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/${encodeURIComponent(databaseId)}/documents/settings/seo?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(3000),
    });

    if (!res.ok) return fallback;
    const json = (await res.json()) as {
      fields?: {
        keywords?: { stringValue?: string };
        siteTitle?: { stringValue?: string };
        siteDescription?: { stringValue?: string };
      };
    };

    const rawKeywords = json.fields?.keywords?.stringValue ?? '';
    const { formatted, list } = normalizeSeoKeywords(rawKeywords);
    return {
      siteTitle: json.fields?.siteTitle?.stringValue || DEFAULT_SITE_TITLE,
      siteDescription: json.fields?.siteDescription?.stringValue || DEFAULT_SITE_DESCRIPTION,
      keywords: formatted,
      keywordList: list,
    };
  } catch {
    return fallback;
  }
}
