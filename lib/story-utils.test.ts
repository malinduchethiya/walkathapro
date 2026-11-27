import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chunkArray,
  extractUniqueTagsFromStories,
  filterStories,
  formatRelativeTime,
  formatViews,
  normalizeSeoKeywords,
  parseBulkStoriesJson,
  sanitizeImageUrl,
  toSafeSlug,
} from './story-utils';
import type { Story } from './types';

test('toSafeSlug handles ASCII and Sinhala Unicode deterministically', () => {
  assert.equal(toSafeSlug('Wife Stories 2026!'), 'wife-stories-2026');
  const sinhalaSlug = toSafeSlug('අම්මා පුතා', 'cat');
  assert.match(sinhalaSlug, /^[a-zA-Z0-9_\-]+$/);
  assert.equal(sinhalaSlug, toSafeSlug('අම්මා පුතා', 'cat'));
});

test('sanitizeImageUrl allows https/http and blocks unsafe schemes', () => {
  assert.equal(sanitizeImageUrl('https://example.com/pic.jpg'), 'https://example.com/pic.jpg');
  assert.equal(sanitizeImageUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeImageUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeImageUrl(''), '');
});

test('parseBulkStoriesJson handles 650+ stories with branches and chunking', () => {
  const payload = Array.from({ length: 650 }, (_, i) => ({
    title: `Story ${i + 1}`,
    image: i % 2 === 0 ? `https://cdn.example.com/s-${i + 1}.jpg` : '',
    category: i % 3 === 0 ? 'Romance' : 'Mystery',
    tags: ['featured', `tag-${i % 5}`],
    branches: [
      { title: 'Part 1', content: `Opening chapter of story ${i + 1}.` },
      { title: 'Part 2', content: `Second branch of story ${i + 1}.` },
    ],
  }));

  const result = parseBulkStoriesJson(JSON.stringify(payload));
  assert.equal(result.stories.length, 650);
  assert.equal(result.skipped, 0);
  assert.equal(result.categories.length, 2);
  assert.equal(result.stories[0].branches.length, 2);
  assert.ok(result.stories[0].excerpt.includes('Opening chapter'));

  const chunks = chunkArray(result.stories, 400);
  assert.equal(chunks.length, 2);
  assert.equal(chunks[0].length, 400);
  assert.equal(chunks[1].length, 250);
});

test('parseBulkStoriesJson skips invalid items and rejects malformed JSON', () => {
  const bad = parseBulkStoriesJson('{ not valid json');
  assert.equal(bad.stories.length, 0);
  assert.ok(bad.errors.length > 0);

  const mixed = parseBulkStoriesJson(
    JSON.stringify({
      stories: [
        { title: 'Valid Story', story: 'Body text here', tags: 'alpha, beta' },
        { title: '', story: 'Missing title' },
        { title: 'No content or branches' },
      ],
    })
  );
  assert.equal(mixed.stories.length, 1);
  assert.equal(mixed.skipped, 2);
  assert.deepEqual(mixed.stories[0].tags, ['alpha', 'beta']);
});

test('normalizeSeoKeywords trims, deduplicates, and formats comma-separated list', () => {
  const res = normalizeSeoKeywords('  wala katha, sinhala stories , WALA KATHA,  night tales , ');
  assert.equal(res.formatted, 'wala katha, sinhala stories, night tales');
  assert.deepEqual(res.list, ['wala katha', 'sinhala stories', 'night tales']);
});

test('formatViews and formatRelativeTime produce clean human output', () => {
  assert.equal(formatViews(91), '91');
  assert.equal(formatViews(2840), '2.8K');
  assert.equal(formatViews(1200000), '1.2M');

  const now = 1_700_000_000_000;
  assert.equal(formatRelativeTime(now - 47 * 60 * 1000, now), '47 minutes ago');
  assert.equal(formatRelativeTime(now - 18 * 3600 * 1000, now), '18 hours ago');
  assert.equal(formatRelativeTime(now - 2 * 86400 * 1000, now), '2 days ago');
});

test('filterStories and extractUniqueTagsFromStories filter accurately', () => {
  const sample: Story[] = [
    {
      id: 's1',
      title: 'Midnight Rain',
      slug: 'midnight-rain',
      excerpt: 'Quiet street in Colombo',
      content: 'Full body',
      image: '',
      category: 'Drama',
      categoryId: 'drama',
      publishedCategoryId: 'drama',
      tags: ['Colombo', 'Rain'],
      branches: [],
      author: 'Wal Katha',
      views: 100,
      published: true,
      publishedAt: 1000,
      createdAtMs: 1000,
      updatedAtMs: 1000,
    },
    {
      id: 's2',
      title: 'Coastal Breeze',
      slug: 'coastal-breeze',
      excerpt: 'Galle Fort evening',
      content: 'Full body 2',
      image: '',
      category: 'Travel',
      categoryId: 'travel',
      publishedCategoryId: 'travel',
      tags: ['Galle', 'rain'],
      branches: [],
      author: 'Wal Katha',
      views: 250,
      published: true,
      publishedAt: 2000,
      createdAtMs: 2000,
      updatedAtMs: 2000,
    },
  ];

  assert.equal(filterStories(sample, { search: 'galle' }).length, 1);
  assert.equal(filterStories(sample, { categoryId: 'drama' }).length, 1);
  assert.equal(filterStories(sample, { tag: 'rain' }).length, 2);
  assert.equal(
    filterStories(sample, { favoritesOnly: true, favoriteIds: new Set(['s2']) }).length,
    1
  );
  assert.deepEqual(extractUniqueTagsFromStories(sample), ['Colombo', 'Rain', 'Galle']);
});
