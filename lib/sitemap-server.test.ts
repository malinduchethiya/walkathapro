import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStoriesSitemapXml,
  buildStoryUrl,
  CANONICAL_SITE_URL,
  escapeXml,
} from './sitemap-server';

test('escapeXml escapes all XML special characters', () => {
  assert.equal(
    escapeXml(`https://walkatha.pro/story?id=a&b=<c>"d"'e'`),
    'https://walkatha.pro/story?id=a&amp;b=&lt;c&gt;&quot;d&quot;&apos;e&apos;'
  );
});

test('buildStoryUrl produces canonical walkatha.pro story links', () => {
  assert.equal(
    buildStoryUrl('trip-1-mx05nbmf-1-xwk1lk'),
    `${CANONICAL_SITE_URL}/story?id=trip-1-mx05nbmf-1-xwk1lk`
  );
});

test('buildStoriesSitemapXml renders valid deduplicated XML for all stories', () => {
  const date = new Date('2026-12-03T10:00:00.000Z');
  const stories = [
    { id: 'story-1', lastModified: date },
    { id: 'story-2', lastModified: date },
    { id: 'story-1', lastModified: date }, // duplicate should be skipped
  ];

  const xml = buildStoriesSitemapXml(stories);
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(xml.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
  assert.ok(xml.endsWith('</urlset>'));
  assert.equal((xml.match(/<url>/g) || []).length, 2);
  assert.ok(xml.includes('<loc>https://walkatha.pro/story?id=story-1</loc>'));
  assert.ok(xml.includes('<loc>https://walkatha.pro/story?id=story-2</loc>'));
  assert.ok(xml.includes('<lastmod>2026-12-03T10:00:00.000Z</lastmod>'));
});
