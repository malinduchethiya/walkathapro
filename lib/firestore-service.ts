import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  getFirebaseClient,
  handleFirestoreError,
  isPermissionDeniedError,
  OperationType,
} from './firebase';
import {
  buildExcerpt,
  chunkArray,
  clampString,
  DEFAULT_AUTHOR,
  DEFAULT_SITE_DESCRIPTION,
  DEFAULT_SITE_TITLE,
  FIRESTORE_BATCH_LIMIT,
  generateStoryId,
  normalizeBranches,
  normalizeSeoKeywords,
  normalizeTags,
  sanitizeImageUrl,
  toSafeSlug,
} from './story-utils';
import type { Category, SeoSettings, SiteMetadata, Story, StoryInput } from './types';

async function loadFirestore() {
  const [{ db }, fs] = await Promise.all([
    getFirebaseClient(),
    import('firebase/firestore'),
  ]);
  return { db, fs };
}

function toMillis(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object') {
    if ('toMillis' in val && typeof (val as { toMillis: unknown }).toMillis === 'function') {
      return (val as { toMillis: () => number }).toMillis();
    }
    if ('seconds' in val) {
      return Number((val as { seconds: number }).seconds) * 1000;
    }
  }
  return 0;
}

function mapStoryDoc(id: string, data: DocumentData): Story {
  return {
    id,
    title: String(data.title || ''),
    slug: String(data.slug || id),
    excerpt: String(data.excerpt || ''),
    content: String(data.content || ''),
    image: typeof data.image === 'string' ? data.image : '',
    category: String(data.category || 'General'),
    categoryId: String(data.categoryId || 'general'),
    publishedCategoryId: String(data.publishedCategoryId || ''),
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    branches: Array.isArray(data.branches) ? data.branches : [],
    author: String(data.author || DEFAULT_AUTHOR),
    views: Number(data.views || 0),
    published: Boolean(data.published),
    publishedAt: Number(data.publishedAt || 0),
    createdAtMs: toMillis(data.createdAt) || Number(data.publishedAt || 0),
    updatedAtMs: toMillis(data.updatedAt) || Number(data.publishedAt || 0),
  };
}

function mapCategoryDoc(id: string, data: DocumentData): Category {
  return {
    id,
    name: String(data.name || id),
    slug: String(data.slug || id),
    storyCount: Number(data.storyCount || 0),
    visible: Boolean(data.visible ?? true),
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

export interface PaginatedStoriesResult {
  stories: Story[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
  rulesLocked?: boolean;
}

export async function fetchPublishedStories(options: {
  pageSize?: number;
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
  categoryId?: string | null;
}): Promise<PaginatedStoriesResult> {
  const pageSize = options.pageSize ?? 40;
  const path = 'stories';
  try {
    const { db, fs } = await loadFirestore();
    if (options.categoryId) {
      const q = fs.query(
        fs.collection(db, path),
        fs.where('publishedCategoryId', '==', options.categoryId),
        fs.limit(200)
      );
      const snap = await fs.getDocs(q);
      const stories = snap.docs
        .map((d) => mapStoryDoc(d.id, d.data()))
        .sort((a, b) => b.publishedAt - a.publishedAt);
      return {
        stories,
        lastDoc: null,
        hasMore: false,
      };
    }

    const constraints = [
      fs.where('publishedAt', '>', 0),
      fs.orderBy('publishedAt', 'desc'),
      ...(options.cursor ? [fs.startAfter(options.cursor)] : []),
      fs.limit(pageSize + 1),
    ];

    const snap = await fs.getDocs(fs.query(fs.collection(db, path), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    return {
      stories: docs.map((d) => mapStoryDoc(d.id, d.data())),
      lastDoc: docs.length > 0 ? docs[docs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      return {
        stories: [],
        lastDoc: null,
        hasMore: false,
        rulesLocked: true,
      };
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchStoryById(storyId: string): Promise<Story | null> {
  const path = `stories/${storyId}`;
  try {
    const { db, fs } = await loadFirestore();
    const snap = await fs.getDoc(fs.doc(db, 'stories', storyId));
    if (!snap.exists()) return null;
    return mapStoryDoc(snap.id, snap.data());
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchCategories(includeHidden = false): Promise<Category[]> {
  const path = 'categories';
  try {
    const { db, fs } = await loadFirestore();
    const q = includeHidden
      ? fs.query(fs.collection(db, path))
      : fs.query(fs.collection(db, path), fs.where('visible', '==', true));
    const snap = await fs.getDocs(q);
    return snap.docs
      .map((d) => mapCategoryDoc(d.id, d.data()))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

let cachedSeo: SeoSettings | null = null;
let cachedSeoAt = 0;

export async function fetchSeoSettings(forceRefresh = false): Promise<SeoSettings> {
  const now = Date.now();
  if (!forceRefresh && cachedSeo && now - cachedSeoAt < 60_000) {
    return cachedSeo;
  }
  const path = 'settings/seo';
  const defaults: SeoSettings = {
    keywords: '',
    siteTitle: DEFAULT_SITE_TITLE,
    siteDescription: DEFAULT_SITE_DESCRIPTION,
    updatedAtMs: 0,
  };
  try {
    const { db, fs } = await loadFirestore();
    const snap = await fs.getDoc(fs.doc(db, 'settings', 'seo'));
    if (!snap.exists()) {
      cachedSeo = defaults;
      cachedSeoAt = now;
      return defaults;
    }
    const data = snap.data();
    const result: SeoSettings = {
      keywords: String(data.keywords || ''),
      siteTitle: String(data.siteTitle || DEFAULT_SITE_TITLE),
      siteDescription: String(data.siteDescription || DEFAULT_SITE_DESCRIPTION),
      updatedAtMs: toMillis(data.updatedAt),
    };
    cachedSeo = result;
    cachedSeoAt = now;
    return result;
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      cachedSeo = defaults;
      cachedSeoAt = now;
      return defaults;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchSiteMetadata(): Promise<SiteMetadata> {
  const path = 'settings/metadata';
  try {
    const { db, fs } = await loadFirestore();
    const snap = await fs.getDoc(fs.doc(db, 'settings', 'metadata'));
    if (!snap.exists()) {
      return { tags: [], totalStories: 0, updatedAtMs: 0 };
    }
    const data = snap.data();
    return {
      tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
      totalStories: Number(data.totalStories || 0),
      updatedAtMs: toMillis(data.updatedAt),
    };
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      return { tags: [], totalStories: 0, updatedAtMs: 0 };
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchAllStoriesForAdmin(options: {
  pageSize?: number;
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
}): Promise<PaginatedStoriesResult> {
  const pageSize = options.pageSize ?? 50;
  const path = 'stories';
  try {
    const { db, fs } = await loadFirestore();
    const constraints = [
      fs.orderBy('createdAt', 'desc'),
      ...(options.cursor ? [fs.startAfter(options.cursor)] : []),
      fs.limit(pageSize + 1),
    ];
    const snap = await fs.getDocs(fs.query(fs.collection(db, path), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    return {
      stories: docs.map((d) => mapStoryDoc(d.id, d.data())),
      lastDoc: docs.length > 0 ? docs[docs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      return {
        stories: [],
        lastDoc: null,
        hasMore: false,
        rulesLocked: true,
      };
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function buildSanitizedStoryPayload(input: StoryInput, storyId: string, nowEpoch: number) {
  const title = clampString(input.title, 200);
  const content = clampString(input.content, 200000);
  const branches = normalizeBranches(input.branches);
  const excerpt = buildExcerpt(input.excerpt, content, branches);
  const image = sanitizeImageUrl(input.image);
  const category = clampString(input.category || 'General', 80) || 'General';
  const categoryId = toSafeSlug(input.categoryId || category, 'cat');
  const tags = normalizeTags(input.tags, 20);
  const author = clampString(input.author || DEFAULT_AUTHOR, 80) || DEFAULT_AUTHOR;
  const views = Number.isFinite(input.views) && input.views >= 0 ? Math.floor(input.views) : 0;
  const published = Boolean(input.published);
  const publishedAt = published ? Math.max(1, nowEpoch) : 0;
  const publishedCategoryId = published ? categoryId : '';
  const slug = toSafeSlug(title, 'story').slice(0, 220) || storyId;

  return {
    title,
    slug,
    excerpt,
    content,
    image,
    category,
    categoryId,
    publishedCategoryId,
    tags,
    branches,
    author,
    views,
    published,
    publishedAt,
  };
}

export async function createStory(input: StoryInput): Promise<string> {
  const storyId = generateStoryId(input.title);
  const path = `stories/${storyId}`;
  try {
    const { db, fs } = await loadFirestore();
    const payload = buildSanitizedStoryPayload(input, storyId, Date.now());
    await fs.setDoc(fs.doc(db, 'stories', storyId), {
      ...payload,
      createdAt: fs.serverTimestamp(),
      updatedAt: fs.serverTimestamp(),
    });
    if (payload.tags.length > 0) {
      await mergeMetadataTags(payload.tags, 1);
    }
    return storyId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateStory(
  storyId: string,
  input: StoryInput,
  existingPublishedAt = 0
): Promise<void> {
  const path = `stories/${storyId}`;
  try {
    const { db, fs } = await loadFirestore();
    const nowEpoch = existingPublishedAt > 0 ? existingPublishedAt : Date.now();
    const payload = buildSanitizedStoryPayload(input, storyId, nowEpoch);
    await fs.updateDoc(fs.doc(db, 'stories', storyId), {
      ...payload,
      updatedAt: fs.serverTimestamp(),
    });
    if (payload.tags.length > 0) {
      await mergeMetadataTags(payload.tags, 0);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStory(storyId: string): Promise<void> {
  const path = `stories/${storyId}`;
  try {
    const { db, fs } = await loadFirestore();
    await fs.deleteDoc(fs.doc(db, 'stories', storyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCategory(name: string, customSlug?: string): Promise<Category> {
  const cleanName = clampString(name, 80);
  if (!cleanName) {
    throw new Error('Category name is required.');
  }
  const slug = toSafeSlug(customSlug?.trim() || cleanName, 'cat');
  const path = `categories/${slug}`;
  try {
    const { db, fs } = await loadFirestore();
    await fs.setDoc(fs.doc(db, 'categories', slug), {
      name: cleanName,
      slug,
      storyCount: 0,
      visible: true,
      createdAt: fs.serverTimestamp(),
      updatedAt: fs.serverTimestamp(),
    });
    return {
      id: slug,
      name: cleanName,
      slug,
      storyCount: 0,
      visible: true,
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCategory(categoryId: string): Promise<void> {
  const path = `categories/${categoryId}`;
  try {
    const { db, fs } = await loadFirestore();
    await fs.deleteDoc(fs.doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveSeoSettings(input: {
  keywords: string;
  siteTitle: string;
  siteDescription: string;
}): Promise<SeoSettings> {
  const path = 'settings/seo';
  const { formatted } = normalizeSeoKeywords(input.keywords);
  const siteTitle = clampString(input.siteTitle || DEFAULT_SITE_TITLE, 120) || DEFAULT_SITE_TITLE;
  const siteDescription = clampString(input.siteDescription, 320);

  try {
    const { db, fs } = await loadFirestore();
    await fs.setDoc(fs.doc(db, 'settings', 'seo'), {
      keywords: formatted,
      siteTitle,
      siteDescription,
      updatedAt: fs.serverTimestamp(),
    });
    cachedSeo = {
      keywords: formatted,
      siteTitle,
      siteDescription,
      updatedAtMs: Date.now(),
    };
    cachedSeoAt = Date.now();
    return cachedSeo;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

async function mergeMetadataTags(newTags: string[], storyDelta: number): Promise<void> {
  try {
    const { db, fs } = await loadFirestore();
    const current = await fetchSiteMetadata();
    const merged = normalizeTags([...current.tags, ...newTags], 100);
    const totalStories = Math.max(0, current.totalStories + storyDelta);
    await fs.setDoc(fs.doc(db, 'settings', 'metadata'), {
      tags: merged,
      totalStories,
      updatedAt: fs.serverTimestamp(),
    });
  } catch {
    // Non-fatal metadata aggregation update
  }
}

export async function bulkUploadStoriesToFirestore(params: {
  stories: StoryInput[];
  categories: { id: string; name: string }[];
  tags: string[];
  createMissingCategories: boolean;
  onProgress?: (progress: {
    stage: 'categories' | 'stories' | 'metadata' | 'done';
    uploaded: number;
    total: number;
    currentBatch: number;
    totalBatches: number;
  }) => void;
}): Promise<{ uploadedStories: number; createdCategories: number }> {
  const { db, fs } = await loadFirestore();
  let createdCategories = 0;

  if (params.createMissingCategories && params.categories.length > 0) {
    const existingCats = await fetchCategories(true);
    const existingIds = new Set(existingCats.map((c) => c.id));
    const missing = params.categories.filter((c) => !existingIds.has(c.id));

    if (missing.length > 0) {
      const catChunks = chunkArray(missing, FIRESTORE_BATCH_LIMIT);
      for (let idx = 0; idx < catChunks.length; idx++) {
        params.onProgress?.({
          stage: 'categories',
          uploaded: createdCategories,
          total: missing.length,
          currentBatch: idx + 1,
          totalBatches: catChunks.length,
        });
        const batch = fs.writeBatch(db);
        for (const cat of catChunks[idx]) {
          batch.set(fs.doc(db, 'categories', cat.id), {
            name: clampString(cat.name, 80),
            slug: cat.id,
            storyCount: 0,
            visible: true,
            createdAt: fs.serverTimestamp(),
            updatedAt: fs.serverTimestamp(),
          });
        }
        try {
          await batch.commit();
          createdCategories += catChunks[idx].length;
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, 'categories');
        }
      }
    }
  }

  const storyChunks = chunkArray(params.stories, FIRESTORE_BATCH_LIMIT);
  let uploadedStories = 0;
  const baseEpoch = Date.now();

  for (let idx = 0; idx < storyChunks.length; idx++) {
    const chunk = storyChunks[idx];
    params.onProgress?.({
      stage: 'stories',
      uploaded: uploadedStories,
      total: params.stories.length,
      currentBatch: idx + 1,
      totalBatches: storyChunks.length,
    });

    const batch = fs.writeBatch(db);
    for (let j = 0; j < chunk.length; j++) {
      const globalIndex = idx * FIRESTORE_BATCH_LIMIT + j;
      const item = chunk[j];
      const storyId = generateStoryId(item.title, globalIndex + 1);
      const payload = buildSanitizedStoryPayload(item, storyId, baseEpoch - globalIndex);
      batch.set(fs.doc(db, 'stories', storyId), {
        ...payload,
        createdAt: fs.serverTimestamp(),
        updatedAt: fs.serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      uploadedStories += chunk.length;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'stories');
    }
  }

  params.onProgress?.({
    stage: 'metadata',
    uploaded: uploadedStories,
    total: params.stories.length,
    currentBatch: storyChunks.length,
    totalBatches: storyChunks.length,
  });

  if (uploadedStories > 0) {
    await mergeMetadataTags(params.tags, uploadedStories);
  }

  params.onProgress?.({
    stage: 'done',
    uploaded: uploadedStories,
    total: params.stories.length,
    currentBatch: storyChunks.length,
    totalBatches: storyChunks.length,
  });

  return { uploadedStories, createdCategories };
}
