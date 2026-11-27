'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { Loader2, X } from 'lucide-react';
import Header from './Header';
import Sidebar from './Sidebar';
import StoryCard from './StoryCard';
import SeoManager from './SeoManager';
import {
  fetchCategories,
  fetchPublishedStories,
  fetchSiteMetadata,
} from '@/lib/firestore-service';
import { extractUniqueTagsFromStories, filterStories } from '@/lib/story-utils';
import type { Category, Story } from '@/lib/types';

const FAVORITES_STORAGE_KEY = 'walakatha_favorites_v1';

export default function PublicHomeClient() {
  const [stories, setStories] = useState<Story[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [metadataTags, setMetadataTags] = useState<string[]>([]);
  const [lastCursor, setLastCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [focusSearch, setFocusSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<'home' | 'favorites' | 'recent'>('home');
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());

  // Load local favorites (no user account required)
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setFavoriteIds(new Set(parsed.map(String)));
          }
        }
      } catch {
        // Ignore storage access errors
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const toggleFavorite = useCallback((storyId: string) => {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(storyId)) {
        next.delete(storyId);
      } else {
        next.add(storyId);
      }
      try {
        window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(Array.from(next)));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  }, []);

  // Load categories and sidebar tags once on mount
  useEffect(() => {
    let active = true;
    async function loadMeta() {
      try {
        const [cats, meta] = await Promise.all([
          fetchCategories(false),
          fetchSiteMetadata(),
        ]);
        if (!active) return;
        setCategories(cats);
        setMetadataTags(meta.tags);
      } catch {
        // Keep empty metadata if not yet populated
      }
    }
    loadMeta();
    return () => {
      active = false;
    };
  }, []);

  // Load stories whenever selectedCategoryId changes
  useEffect(() => {
    let active = true;
    async function loadStories() {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchPublishedStories({
          pageSize: 24,
          categoryId: selectedCategoryId,
        });
        if (!active) return;
        setStories(result.stories);
        setLastCursor(result.lastDoc);
        setHasMore(result.hasMore);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error
            ? 'Unable to load stories from the database right now.'
            : 'Unable to load stories.'
        );
      } finally {
        if (active) setLoading(false);
      }
    }
    loadStories();
    return () => {
      active = false;
    };
  }, [selectedCategoryId]);

  const handleLoadMore = async () => {
    if (!hasMore || !lastCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const next = await fetchPublishedStories({
        pageSize: 24,
        cursor: lastCursor,
        categoryId: selectedCategoryId,
      });
      setStories((prev) => {
        const existingIds = new Set(prev.map((s) => s.id));
        const fresh = next.stories.filter((s) => !existingIds.has(s.id));
        return [...prev, ...fresh];
      });
      setLastCursor(next.lastDoc);
      setHasMore(next.hasMore);
    } catch {
      setError('Failed to load more stories.');
    } finally {
      setLoadingMore(false);
    }
  };

  const allTags = useMemo(
    () => extractUniqueTagsFromStories(stories, metadataTags),
    [stories, metadataTags]
  );

  const visibleStories = useMemo(() => {
    return filterStories(stories, {
      search: searchQuery,
      categoryId: selectedCategoryId,
      tag: selectedTag,
      favoritesOnly: activeView === 'favorites',
      favoriteIds,
    });
  }, [stories, searchQuery, selectedCategoryId, selectedTag, activeView, favoriteIds]);

  const activeCategoryName = useMemo(() => {
    if (!selectedCategoryId) return null;
    const found = categories.find((c) => c.id === selectedCategoryId);
    if (found) return found.name;
    const fromStory = stories.find((s) => s.categoryId === selectedCategoryId);
    return fromStory?.category || selectedCategoryId;
  }, [selectedCategoryId, categories, stories]);

  const hasActiveFilter = Boolean(
    searchQuery.trim() || selectedCategoryId || selectedTag || activeView === 'favorites'
  );

  const resetAllFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedCategoryId(null);
    setSelectedTag(null);
    setActiveView('home');
  }, []);

  return (
    <div className="min-h-screen bg-[#081226] text-white flex flex-col">
      <SeoManager />

      <Header
        activeView={activeView}
        onResetHome={resetAllFilters}
        onToggleFavorites={() =>
          setActiveView((prev) => (prev === 'favorites' ? 'home' : 'favorites'))
        }
        onShowRecent={() => {
          setSelectedCategoryId(null);
          setSelectedTag(null);
          setActiveView('recent');
        }}
        onOpenSidebar={(shouldFocusSearch = false) => {
          setFocusSearch(shouldFocusSearch);
          setSidebarOpen(true);
        }}
        favoritesCount={favoriteIds.size}
      />

      <Sidebar
        open={sidebarOpen}
        focusSearch={focusSearch}
        onClose={() => setSidebarOpen(false)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        categories={categories}
        selectedCategoryId={selectedCategoryId}
        onSelectCategory={(catId) => {
          setSelectedCategoryId(catId);
          setActiveView('home');
        }}
        tags={allTags}
        selectedTag={selectedTag}
        onSelectTag={(tag) => {
          setSelectedTag(tag);
          setActiveView('home');
        }}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16">
        {/* Active Filter Bar (only visible when filtering) */}
        {hasActiveFilter && (
          <div className="mb-8 flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#16284c]">
            <div className="flex flex-wrap items-center gap-3 text-sm text-slate-200">
              {activeView === 'favorites' && (
                <span className="font-medium text-white">Saved Stories</span>
              )}
              {activeCategoryName && (
                <span>
                  Category: <strong className="text-white">{activeCategoryName}</strong>
                </span>
              )}
              {selectedTag && (
                <span>
                  Tag: <strong className="text-white">{selectedTag}</strong>
                </span>
              )}
              {searchQuery.trim() && (
                <span>
                  Search: <strong className="text-white">{searchQuery.trim()}</strong>
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-400 hover:text-sky-300"
            >
              <X className="w-3.5 h-3.5" />
              Reset filters
            </button>
          </div>
        )}

        {/* Loading State */}
        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-300">
            <Loader2 className="w-6 h-6 animate-spin text-sky-400" />
            <p className="text-sm">Loading stories...</p>
          </div>
        ) : error ? (
          <div className="py-20 text-center max-w-md mx-auto space-y-3">
            <p className="text-sm text-rose-300">{error}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#13254a] hover:bg-[#1a3366] text-sm text-white transition-colors"
            >
              Try again
            </button>
          </div>
        ) : visibleStories.length === 0 ? (
          <div className="py-24 text-center max-w-md mx-auto space-y-3">
            <h1 className="text-lg font-semibold text-white">
              {hasActiveFilter ? 'No matching stories' : 'No stories published yet'}
            </h1>
            <p className="text-sm text-slate-300">
              {hasActiveFilter
                ? 'Try clearing your search or selecting another category from the sidebar.'
                : 'Published stories will appear here automatically once uploaded.'}
            </p>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-2 px-4 py-2 rounded-lg bg-[#13254a] hover:bg-[#1a3366] text-sm font-medium text-white transition-colors"
              >
                Show all stories
              </button>
            )}
          </div>
        ) : (
          <>
            <h1 className="sr-only">Wala Katha Stories</h1>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-6 gap-y-10">
              {visibleStories.map((story) => (
                <StoryCard
                  key={story.id}
                  story={story}
                  isFavorite={favoriteIds.has(story.id)}
                  onToggleFavorite={toggleFavorite}
                  onSelectCategory={(catId) => {
                    setSelectedCategoryId(catId);
                    setActiveView('home');
                  }}
                />
              ))}
            </div>

            {hasMore && !hasActiveFilter && (
              <div className="mt-12 flex justify-center">
                <button
                  type="button"
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                  className="px-6 py-2.5 rounded-lg bg-[#101f3e] border border-[#1d3461] hover:border-[#2e4f8f] text-sm font-medium text-white disabled:opacity-60 inline-flex items-center gap-2 transition-colors"
                >
                  {loadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
                  {loadingMore ? 'Loading...' : 'Load More Stories'}
                </button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
