'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react';
import Header from './Header';
import Footer from './Footer';
import Sidebar from './Sidebar';
import StoryCard from './StoryCard';
import SeoManager from './SeoManager';
import VastVideoAd from './VastVideoAd';
import {
  fetchCategories,
  fetchPublishedStories,
  fetchSiteMetadata,
} from '@/lib/firestore-service';
import { extractUniqueTagsFromStories, filterStories } from '@/lib/story-utils';
import type { Category, Story } from '@/lib/types';

const FAVORITES_STORAGE_KEY = 'walkatha_favorites_v1';
const STORIES_PER_PAGE = 40; // 10 rows × 4 columns per gallery page

interface PublicHomeClientProps {
  initialStories?: Story[];
  initialCategories?: Category[];
}

export default function PublicHomeClient({
  initialStories = [],
  initialCategories = [],
}: PublicHomeClientProps) {
  const hasInitialStories = initialStories.length > 0;
  const [stories, setStories] = useState<Story[]>(initialStories);
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [metadataTags, setMetadataTags] = useState<string[]>([]);
  const [lastCursor, setLastCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(initialStories.length >= STORIES_PER_PAGE);
  const [currentPage, setCurrentPage] = useState(1);

  const [loading, setLoading] = useState(!hasInitialStories);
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
        if (cats.length > 0) setCategories(cats);
        setMetadataTags(meta.tags);
      } catch {
        // Keep SSR/empty metadata if not yet populated
      }
    }
    loadMeta();
    return () => {
      active = false;
    };
  }, []);

  // Load stories & pagination cursor whenever selectedCategoryId changes
  useEffect(() => {
    let active = true;
    async function loadStories() {
      const showSpinner = Boolean(selectedCategoryId) || !hasInitialStories;
      if (showSpinner) {
        setLoading(true);
      }
      setError(null);
      try {
        const result = await fetchPublishedStories({
          pageSize: STORIES_PER_PAGE,
          categoryId: selectedCategoryId,
        });
        if (!active) return;
        if (result.stories.length > 0 || selectedCategoryId || !hasInitialStories) {
          setStories(result.stories);
        }
        setLastCursor(result.lastDoc);
        setHasMore(result.hasMore);
        setCurrentPage(1);
      } catch (err) {
        if (!active) return;
        if (!hasInitialStories || selectedCategoryId) {
          setError(
            err instanceof Error
              ? 'Unable to load stories from the database right now.'
              : 'Unable to load stories.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadStories();
    return () => {
      active = false;
    };
  }, [selectedCategoryId, hasInitialStories]);

  const allTags = useMemo(
    () => extractUniqueTagsFromStories(stories, metadataTags),
    [stories, metadataTags]
  );

  const filteredStories = useMemo(() => {
    return filterStories(stories, {
      search: searchQuery,
      categoryId: selectedCategoryId,
      tag: selectedTag,
      favoritesOnly: activeView === 'favorites',
      favoriteIds,
    });
  }, [stories, searchQuery, selectedCategoryId, selectedTag, activeView, favoriteIds]);

  const totalLoadedPages = Math.max(1, Math.ceil(filteredStories.length / STORIES_PER_PAGE));
  const safePage = Math.min(currentPage, totalLoadedPages);

  const paginatedStories = useMemo(() => {
    const startIdx = (safePage - 1) * STORIES_PER_PAGE;
    return filteredStories.slice(startIdx, startIdx + STORIES_PER_PAGE);
  }, [filteredStories, safePage]);

  const hasActiveFilter = Boolean(
    searchQuery.trim() || selectedCategoryId || selectedTag || activeView === 'favorites'
  );

  const canGoNext =
    safePage < totalLoadedPages || (!hasActiveFilter && hasMore && Boolean(lastCursor));

  const handleNextPage = async () => {
    if (safePage < totalLoadedPages) {
      setCurrentPage(safePage + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (!hasActiveFilter && hasMore && lastCursor && !loadingMore) {
      setLoadingMore(true);
      try {
        const next = await fetchPublishedStories({
          pageSize: STORIES_PER_PAGE,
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
        if (next.stories.length > 0) {
          setCurrentPage(safePage + 1);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      } catch {
        setError('Failed to load next gallery page.');
      } finally {
        setLoadingMore(false);
      }
    }
  };

  const handlePrevPage = () => {
    if (safePage > 1) {
      setCurrentPage(safePage - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const activeCategoryName = useMemo(() => {
    if (!selectedCategoryId) return null;
    const found = categories.find((c) => c.id === selectedCategoryId);
    if (found) return found.name;
    const fromStory = stories.find((s) => s.categoryId === selectedCategoryId);
    return fromStory?.category || selectedCategoryId;
  }, [selectedCategoryId, categories, stories]);

  const resetAllFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedCategoryId(null);
    setSelectedTag(null);
    setActiveView('home');
    setCurrentPage(1);
  }, []);

  return (
    <div className="min-h-screen bg-[#081226] text-white flex flex-col">
      <SeoManager />

      <Header
        onResetHome={resetAllFilters}
        onOpenSidebar={(shouldFocusSearch = false) => {
          setFocusSearch(shouldFocusSearch);
          setSidebarOpen(true);
        }}
      />

      <Sidebar
        open={sidebarOpen}
        focusSearch={focusSearch}
        onClose={() => setSidebarOpen(false)}
        searchQuery={searchQuery}
        onSearchChange={(q) => {
          setSearchQuery(q);
          setCurrentPage(1);
        }}
        categories={categories}
        selectedCategoryId={selectedCategoryId}
        onSelectCategory={(catId) => {
          setSelectedCategoryId(catId);
          setActiveView('home');
          setCurrentPage(1);
        }}
        tags={allTags}
        selectedTag={selectedTag}
        onSelectTag={(tag) => {
          setSelectedTag(tag);
          setActiveView('home');
          setCurrentPage(1);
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
        ) : paginatedStories.length === 0 ? (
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
            <h1 className="sr-only">Walkatha Stories</h1>
            {/* 4 columns × 10 rows = 40 cards per gallery page */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-10">
              {paginatedStories.map((story) => (
                <StoryCard
                  key={story.id}
                  story={story}
                  isFavorite={favoriteIds.has(story.id)}
                  onToggleFavorite={toggleFavorite}
                  onSelectCategory={(catId) => {
                    setSelectedCategoryId(catId);
                    setActiveView('home');
                    setCurrentPage(1);
                  }}
                />
              ))}
            </div>

            {/* Outstream VAST Video Ad */}
            <VastVideoAd className="mt-10" />

            {/* Gallery Pagination (10 rows / 40 cards per page) */}
            {(totalLoadedPages > 1 || canGoNext || safePage > 1) && (
              <nav
                aria-label="Gallery pagination"
                className="mt-12 pt-6 border-t border-[#16284c] flex items-center justify-center gap-4"
              >
                <button
                  type="button"
                  onClick={handlePrevPage}
                  disabled={safePage <= 1 || loadingMore}
                  className="h-10 px-4 rounded-lg bg-[#101f3e] border border-[#1d3461] hover:border-[#2e4f8f] text-sm font-medium text-white disabled:opacity-40 inline-flex items-center gap-1.5 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Previous</span>
                </button>

                <span className="text-sm text-slate-300 tabular-nums px-2">
                  Page <strong className="text-white">{safePage}</strong>
                </span>

                <button
                  type="button"
                  onClick={handleNextPage}
                  disabled={!canGoNext || loadingMore}
                  className="h-10 px-4 rounded-lg bg-[#101f3e] border border-[#1d3461] hover:border-[#2e4f8f] text-sm font-medium text-white disabled:opacity-40 inline-flex items-center gap-1.5 transition-colors"
                >
                  {loadingMore ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Loading...</span>
                    </>
                  ) : (
                    <>
                      <span>Next</span>
                      <ChevronRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </nav>
            )}
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}
