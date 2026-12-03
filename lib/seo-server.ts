import firebaseConfig from '../firebase-applet-config.json';
import {
  DEFAULT_AUTHOR,
  DEFAULT_SITE_DESCRIPTION,
  DEFAULT_SITE_TITLE,
  normalizeSeoKeywords,
} from './story-utils';
import type { Category, Story, StoryBranch } from './types';

export interface ServerSeoData {
  siteTitle: string;
  siteDescription: string;
  keywords: string;
  keywordList: string[];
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

interface FirestoreDocResponse {
  name?: string;
  fields?: Record<string, FirestoreValue>;
  createTime?: string;
  updateTime?: string;
}

function getFirestoreRestBase(): { base: string; apiKey: string } | null {
  const projectId = firebaseConfig.projectId;
  const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
  const apiKey = firebaseConfig.apiKey;
  if (!projectId || !apiKey) return null;
  const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents`;
  return { base, apiKey };
}

function mapRestStoryDoc(id: string, doc: FirestoreDocResponse): Story {
  const f = doc.fields || {};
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
  const tags = tagsRaw.map((t) => t.stringValue || '').filter(Boolean);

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
    id,
    title: f.title?.stringValue || id,
    slug: f.slug?.stringValue || id,
    excerpt: f.excerpt?.stringValue || '',
    content: f.content?.stringValue || '',
    image: f.image?.stringValue || '',
    category: f.category?.stringValue || 'General',
    categoryId: f.categoryId?.stringValue || 'general',
    publishedCategoryId: f.publishedCategoryId?.stringValue || '',
    tags,
    branches,
    author: f.author?.stringValue || DEFAULT_AUTHOR,
    views: Number(f.views?.integerValue) || Number(f.views?.doubleValue) || 0,
    published: f.published?.booleanValue ?? true,
    publishedAt,
    createdAtMs,
    updatedAtMs,
  };
}

export async function getServerSeoSettings(): Promise<ServerSeoData> {
  const fallback: ServerSeoData = {
    siteTitle: DEFAULT_SITE_TITLE,
    siteDescription: DEFAULT_SITE_DESCRIPTION,
    keywords: '',
    keywordList: [],
  };

  try {
    const cfg = getFirestoreRestBase();
    if (!cfg) return fallback;

    const url = `${cfg.base}/settings/seo?key=${encodeURIComponent(cfg.apiKey)}`;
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

export async function getServerStoryById(storyId: string): Promise<Story | null> {
  if (!storyId || !/^[a-zA-Z0-9_-]+$/.test(storyId)) return null;

  try {
    const cfg = getFirestoreRestBase();
    if (!cfg) return null;

    const url = `${cfg.base}/stories/${encodeURIComponent(
      storyId
    )}?key=${encodeURIComponent(cfg.apiKey)}`;

    const res = await fetch(url, {
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    });

    if (!res.ok) return null;
    const doc = (await res.json()) as FirestoreDocResponse;
    if (!doc.fields) return null;

    return mapRestStoryDoc(storyId, doc);
  } catch {
    return null;
  }
}

export async function getServerPublishedStories(pageSize = 40): Promise<Story[]> {
  try {
    const cfg = getFirestoreRestBase();
    if (!cfg) return [];

    const res = await fetch(
      `${cfg.base}:runQuery?key=${encodeURIComponent(cfg.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'stories' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'publishedAt' },
                op: 'GREATER_THAN',
                value: { integerValue: '0' },
              },
            },
            orderBy: [
              { field: { fieldPath: 'publishedAt' }, direction: 'DESCENDING' },
            ],
            limit: pageSize,
            select: {
              fields: [
                { fieldPath: 'title' },
                { fieldPath: 'slug' },
                { fieldPath: 'excerpt' },
                { fieldPath: 'image' },
                { fieldPath: 'category' },
                { fieldPath: 'categoryId' },
                { fieldPath: 'publishedCategoryId' },
                { fieldPath: 'tags' },
                { fieldPath: 'author' },
                { fieldPath: 'views' },
                { fieldPath: 'published' },
                { fieldPath: 'publishedAt' },
              ],
            },
          },
        }),
      }
    );

    if (!res.ok) return [];
    const rows = (await res.json()) as Array<{ document?: FirestoreDocResponse }>;
    if (!Array.isArray(rows)) return [];

    const stories: Story[] = [];
    for (const row of rows) {
      const doc = row.document;
      if (!doc?.name || !doc.fields) continue;
      const id = doc.name.split('/').pop();
      if (!id) continue;
      stories.push(mapRestStoryDoc(id, doc));
    }
    return stories;
  } catch {
    return [];
  }
}

export async function getServerCategories(): Promise<Category[]> {
  try {
    const cfg = getFirestoreRestBase();
    if (!cfg) return [];

    const res = await fetch(
      `${cfg.base}/categories?pageSize=200&key=${encodeURIComponent(cfg.apiKey)}`,
      {
        cache: 'no-store',
        signal: AbortSignal.timeout(3000),
      }
    );

    if (!res.ok) return [];
    const data = (await res.json()) as { documents?: FirestoreDocResponse[] };
    if (!Array.isArray(data.documents)) return [];

    const categories: Category[] = [];
    for (const doc of data.documents) {
      if (!doc.name || !doc.fields) continue;
      const visible = doc.fields.visible?.booleanValue ?? true;
      if (!visible) continue;
      const id = doc.name.split('/').pop();
      if (!id) continue;
      categories.push({
        id,
        name: doc.fields.name?.stringValue || id,
        slug: doc.fields.slug?.stringValue || id,
        storyCount:
          Number(doc.fields.storyCount?.integerValue) ||
          Number(doc.fields.storyCount?.doubleValue) ||
          0,
        visible,
        createdAtMs: doc.createTime ? new Date(doc.createTime).getTime() : 0,
        updatedAtMs: doc.updateTime ? new Date(doc.updateTime).getTime() : 0,
      });
    }
    return categories.sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}
