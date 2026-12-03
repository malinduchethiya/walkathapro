import firebaseConfig from '../firebase-applet-config.json';
import {
  DEFAULT_AUTHOR,
  DEFAULT_SITE_DESCRIPTION,
  DEFAULT_SITE_TITLE,
  normalizeSeoKeywords,
} from './story-utils';
import type { Story, StoryBranch } from './types';

export interface ServerSeoData {
  siteTitle: string;
  siteDescription: string;
  keywords: string;
  keywordList: string[];
}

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
    )}/databases/${encodeURIComponent(
      databaseId
    )}/documents/settings/seo?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, {
      cache: 'no-store',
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
      siteDescription:
        json.fields?.siteDescription?.stringValue || DEFAULT_SITE_DESCRIPTION,
      keywords: formatted,
      keywordList: list,
    };
  } catch {
    return fallback;
  }
}

interface FirestoreValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  timestampValue?: string;
  arrayValue?: { values?: FirestoreValue[] };
  mapValue?: { fields?: Record<string, FirestoreValue> };
}

export async function getServerStoryById(storyId: string): Promise<Story | null> {
  if (!storyId || !/^[a-zA-Z0-9_-]+$/.test(storyId)) return null;

  try {
    const projectId = firebaseConfig.projectId;
    const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
    const apiKey = firebaseConfig.apiKey;
    if (!projectId || !apiKey) return null;

    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/${encodeURIComponent(
      databaseId
    )}/documents/stories/${encodeURIComponent(
      storyId
    )}?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, {
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    });

    if (!res.ok) return null;
    const doc = (await res.json()) as {
      fields?: Record<string, FirestoreValue>;
      createTime?: string;
      updateTime?: string;
    };

    const f = doc.fields;
    if (!f) return null;

    const branchesRaw = f.branches?.arrayValue?.values || [];
    const branches: StoryBranch[] = branchesRaw
      .map((item, idx) => {
        const mf = item.mapValue?.fields;
        if (!mf) return null;
        const title = mf.title?.stringValue || `Part ${idx + 1}`;
        const content = mf.content?.stringValue || '';
        const image = mf.image?.stringValue;
        return {
          title,
          content,
          ...(image ? { image } : {}),
        };
      })
      .filter((b): b is StoryBranch => b !== null);

    const tagsRaw = f.tags?.arrayValue?.values || [];
    const tags = tagsRaw
      .map((t) => t.stringValue || '')
      .filter(Boolean);

    const publishedAt =
      Number(f.publishedAt?.integerValue) ||
      Number(f.publishedAt?.doubleValue) ||
      0;

    const createdAtMs = doc.createTime
      ? new Date(doc.createTime).getTime()
      : publishedAt;
    const updatedAtMs = doc.updateTime
      ? new Date(doc.updateTime).getTime()
      : publishedAt;

    return {
      id: storyId,
      title: f.title?.stringValue || storyId,
      slug: f.slug?.stringValue || storyId,
      excerpt: f.excerpt?.stringValue || '',
      content: f.content?.stringValue || '',
      image: f.image?.stringValue || '',
      category: f.category?.stringValue || 'General',
      categoryId: f.categoryId?.stringValue || 'general',
      publishedCategoryId: f.publishedCategoryId?.stringValue || '',
      tags,
      branches,
      author: f.author?.stringValue || DEFAULT_AUTHOR,
      views:
        Number(f.views?.integerValue) || Number(f.views?.doubleValue) || 0,
      published: f.published?.booleanValue ?? true,
      publishedAt,
      createdAtMs,
      updatedAtMs,
    };
  } catch {
    return null;
  }
}
