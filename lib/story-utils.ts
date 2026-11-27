import type { ParsedBulkResult, Story, StoryBranch, StoryInput } from './types';

export const ADMIN_EMAIL = 'merlinfiverr0@gmail.com';
export const DEFAULT_AUTHOR = 'Wal Katha';
export const DEFAULT_SITE_TITLE = 'Wala Katha';
export const DEFAULT_SITE_DESCRIPTION =
  'Read stories across curated categories on Wala Katha.';
export const FIRESTORE_BATCH_LIMIT = 400;

/**
 * Generates an ASCII, Firestore-safe document ID / slug matching ^[a-zA-Z0-9_\-]+$.
 * Handles Sinhala / non-Latin Unicode labels deterministically via a compact FNV-1a hash fallback.
 */
export function toSafeSlug(input: string, fallbackPrefix = 'item'): string {
  const trimmed = (input || '').trim();
  const ascii = trimmed
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

  if (ascii.length >= 2) {
    return ascii;
  }

  let hash = 2166136261;
  for (let i = 0; i < trimmed.length; i++) {
    hash ^= trimmed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(36);
  return `${fallbackPrefix}-${hex}`;
}

export function generateStoryId(title: string, index = 0): string {
  const base = toSafeSlug(title, 'story').slice(0, 64);
  const rand = Math.random().toString(36).slice(2, 8);
  const stamp = Date.now().toString(36);
  const suffix = index > 0 ? `${stamp}-${index}-${rand}` : `${stamp}-${rand}`;
  return `${base}-${suffix}`.slice(0, 120);
}

/**
 * Strictly allows only http:// or https:// URLs (or empty string) to prevent javascript:/data: XSS.
 */
export function sanitizeImageUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length > 1000) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

export function clampString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function normalizeTags(raw: unknown, maxCount = 20): string[] {
  const list: string[] = [];
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string') {
        const cleaned = item.trim().slice(0, 60);
        if (cleaned) list.push(cleaned);
      }
    }
  } else if (typeof raw === 'string') {
    for (const part of raw.split(',')) {
      const cleaned = part.trim().slice(0, 60);
      if (cleaned) list.push(cleaned);
    }
  }

  const seen = new Set<string>();
  const unique: string[] = [];
  for (const tag of list) {
    const key = tag.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(tag);
      if (unique.length >= maxCount) break;
    }
  }
  return unique;
}

export function normalizeBranches(raw: unknown): StoryBranch[] {
  if (!Array.isArray(raw)) return [];
  const branches: StoryBranch[] = [];

  for (let i = 0; i < raw.length && branches.length < 100; i++) {
    const item = raw[i];
    if (typeof item === 'string') {
      const text = item.trim().slice(0, 50000);
      if (text) {
        branches.push({
          title: `Part ${branches.length + 1}`,
          content: text,
        });
      }
      continue;
    }

    if (item && typeof item === 'object') {
      const record = item as Record<string, unknown>;
      const rawTitle =
        record.title ?? record.name ?? record.part ?? record.heading ?? `Part ${branches.length + 1}`;
      const rawContent =
        record.content ?? record.story ?? record.text ?? record.body ?? '';
      const title = clampString(String(rawTitle), 200) || `Part ${branches.length + 1}`;
      const content = clampString(String(rawContent), 50000);
      const image = sanitizeImageUrl(record.image ?? record.imageUrl ?? record.cover);

      if (content || image) {
        const branch: StoryBranch = { title, content };
        if (image) {
          branch.image = image;
        }
        branches.push(branch);
      }
    }
  }

  return branches;
}

export function buildExcerpt(explicitExcerpt: string, content: string, branches: StoryBranch[]): string {
  const cleanExplicit = clampString(explicitExcerpt, 600);
  if (cleanExplicit) return cleanExplicit;
  const source = content || branches[0]?.content || '';
  const flattened = source.replace(/\s+/g, ' ').trim();
  if (!flattened) return '';
  if (flattened.length <= 160) return flattened;
  return `${flattened.slice(0, 157).trimEnd()}...`;
}

/**
 * Parses and normalizes bulk story JSON uploads (supporting 600+ stories and story branches).
 */
export function parseBulkStoriesJson(rawJson: string): ParsedBulkResult {
  const errors: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    return {
      stories: [],
      categories: [],
      tags: [],
      skipped: 0,
      errors: [`Invalid JSON format: ${err instanceof Error ? err.message : 'Unable to parse file'}`],
    };
  }

  let items: unknown[] = [];
  if (Array.isArray(parsed)) {
    items = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    const candidate = obj.stories ?? obj.data ?? obj.items ?? obj.posts;
    if (Array.isArray(candidate)) {
      items = candidate;
    } else {
      return {
        stories: [],
        categories: [],
        tags: [],
        skipped: 0,
        errors: ['JSON must be an array of stories or an object containing a "stories" array.'],
      };
    }
  } else {
    return {
      stories: [],
      categories: [],
      tags: [],
      skipped: 0,
      errors: ['JSON root must be an array or object containing a "stories" array.'],
    };
  }

  const stories: StoryInput[] = [];
  const categoryMap = new Map<string, string>();
  const tagSet = new Map<string, string>();
  let skipped = 0;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item || typeof item !== 'object') {
      skipped++;
      continue;
    }

    const rec = item as Record<string, unknown>;
    const title = clampString(rec.title ?? rec.name ?? rec.headline, 200);
    if (!title) {
      skipped++;
      if (errors.length < 10) {
        errors.push(`Item #${i + 1} skipped: missing "title".`);
      }
      continue;
    }

    const rawBranches = rec.branches ?? rec.storyBranches ?? rec.parts ?? rec.chapters ?? [];
    const branches = normalizeBranches(rawBranches);
    const content = clampString(rec.content ?? rec.story ?? rec.body ?? rec.text ?? '', 200000);

    if (!content && branches.length === 0) {
      skipped++;
      if (errors.length < 10) {
        errors.push(`Item #${i + 1} ("${title}") skipped: missing story content or branches.`);
      }
      continue;
    }

    const categoryName = clampString(rec.category ?? rec.categoryName ?? 'General', 80) || 'General';
    const categoryId = toSafeSlug(categoryName, 'cat');
    if (!categoryMap.has(categoryId)) {
      categoryMap.set(categoryId, categoryName);
    }

    const tags = normalizeTags(rec.tags ?? rec.keywords ?? [], 20);
    for (const t of tags) {
      const k = t.toLowerCase();
      if (!tagSet.has(k)) tagSet.set(k, t);
    }

    const image = sanitizeImageUrl(rec.image ?? rec.imageUrl ?? rec.cover ?? rec.thumbnail);
    const excerpt = buildExcerpt(
      typeof rec.excerpt === 'string'
        ? rec.excerpt
        : typeof rec.summary === 'string'
          ? rec.summary
          : typeof rec.description === 'string'
            ? rec.description
            : '',
      content,
      branches
    );
    const author = clampString(rec.author, 80) || DEFAULT_AUTHOR;
    const rawViews = Number(rec.views ?? 0);
    const views = Number.isFinite(rawViews) && rawViews >= 0 ? Math.floor(rawViews) : 0;
    const published = rec.published === undefined ? true : Boolean(rec.published);

    stories.push({
      title,
      excerpt,
      content,
      image,
      category: categoryName,
      categoryId,
      tags,
      branches,
      author,
      views,
      published,
    });
  }

  return {
    stories,
    categories: Array.from(categoryMap.entries()).map(([id, name]) => ({ id, name })),
    tags: Array.from(tagSet.values()).slice(0, 100),
    skipped,
    errors,
  };
}

export function chunkArray<T>(items: T[], chunkSize = FIRESTORE_BATCH_LIMIT): T[][] {
  if (chunkSize <= 0) return [items];
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    chunks.push(items.slice(i, i + chunkSize));
  }
  return chunks;
}

export function normalizeSeoKeywords(raw: string): {
  formatted: string;
  list: string[];
} {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const segment of (raw || '').split(',')) {
    const cleaned = segment.trim().replace(/\s+/g, ' ');
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      list.push(cleaned);
    }
  }
  const formatted = list.join(', ').slice(0, 4000);
  return { formatted, list };
}

export function formatViews(views: number): string {
  const n = Math.max(0, Math.floor(views || 0));
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(n);
}

export function formatRelativeTime(timestampMs: number, nowMs = Date.now()): string {
  if (!timestampMs || timestampMs <= 0) return 'Just now';
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} ${diffMin === 1 ? 'minute' : 'minutes'} ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} ${diffHr === 1 ? 'hour' : 'hours'} ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay} ${diffDay === 1 ? 'day' : 'days'} ago`;
  const diffMo = Math.floor(diffDay / 30);
  if (diffMo < 12) return `${diffMo} ${diffMo === 1 ? 'month' : 'months'} ago`;
  const diffYr = Math.floor(diffDay / 365);
  return `${diffYr} ${diffYr === 1 ? 'year' : 'years'} ago`;
}

export function filterStories(
  stories: Story[],
  options: {
    search?: string;
    categoryId?: string | null;
    tag?: string | null;
    favoritesOnly?: boolean;
    favoriteIds?: Set<string>;
  }
): Story[] {
  const q = (options.search || '').trim().toLowerCase();
  const catId = options.categoryId || null;
  const tagLower = options.tag ? options.tag.trim().toLowerCase() : null;

  return stories.filter((story) => {
    if (options.favoritesOnly && options.favoriteIds && !options.favoriteIds.has(story.id)) {
      return false;
    }
    if (catId && story.categoryId !== catId) {
      return false;
    }
    if (tagLower && !story.tags.some((t) => t.toLowerCase() === tagLower)) {
      return false;
    }
    if (q) {
      const hay = `${story.title} ${story.excerpt} ${story.category} ${story.tags.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function extractUniqueTagsFromStories(stories: Story[], extraTags: string[] = []): string[] {
  const seen = new Map<string, string>();
  for (const tag of extraTags) {
    const cleaned = tag.trim();
    if (cleaned && !seen.has(cleaned.toLowerCase())) {
      seen.set(cleaned.toLowerCase(), cleaned);
    }
  }
  for (const story of stories) {
    for (const tag of story.tags || []) {
      const cleaned = tag.trim();
      if (cleaned && !seen.has(cleaned.toLowerCase())) {
        seen.set(cleaned.toLowerCase(), cleaned);
      }
    }
  }
  return Array.from(seen.values()).slice(0, 60);
}
