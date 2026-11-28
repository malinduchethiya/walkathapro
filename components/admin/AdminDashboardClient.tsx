'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  Edit3,
  ExternalLink,
  FileJson,
  FolderOpen,
  Globe,
  Loader2,
  LogOut,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import AdminAuthGate from './AdminAuthGate';
import StoryEditorModal from './StoryEditorModal';
import BulkJsonUploader from './BulkJsonUploader';
import CategoryManager from './CategoryManager';
import SeoSettingsManager from './SeoSettingsManager';
import {
  createStory,
  deleteStory,
  fetchAllStoriesForAdmin,
  fetchCategories,
  updateStory,
} from '@/lib/firestore-service';
import { formatRelativeTime, formatViews } from '@/lib/story-utils';
import type { Category, Story, StoryInput } from '@/lib/types';

type AdminTab = 'stories' | 'bulk' | 'categories' | 'seo';

function AdminWorkspace({
  adminEmail,
  onSignOut,
}: {
  adminEmail: string;
  onSignOut: () => Promise<void>;
}) {
  const [activeTab, setActiveTab] = useState<AdminTab>('stories');
  const [stories, setStories] = useState<Story[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [lastCursor, setLastCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [search, setSearch] = useState('');
  const [editingStory, setEditingStory] = useState<Story | null | undefined>(undefined);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [storiesRes, catsRes] = await Promise.all([
        fetchAllStoriesForAdmin({ pageSize: 50 }),
        fetchCategories(true),
      ]);
      setStories(storiesRes.stories);
      setLastCursor(storiesRes.lastDoc);
      setHasMore(storiesRes.hasMore);
      setCategories(catsRes);
      if (storiesRes.rulesLocked) {
        setError(
          'Firestore Security Rules in walkathapro-6e6f3 are currently blocking database access. Paste and publish firestore.rules in Firebase Console → Firestore Database → Rules.'
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load Firestore admin data.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchAllStoriesForAdmin({ pageSize: 50 }),
      fetchCategories(true),
    ])
      .then(([storiesRes, catsRes]) => {
        if (!active) return;
        setStories(storiesRes.stories);
        setLastCursor(storiesRes.lastDoc);
        setHasMore(storiesRes.hasMore);
        setCategories(catsRes);
        if (storiesRes.rulesLocked) {
          setError(
            'Firestore Security Rules in walkathapro-6e6f3 are currently blocking database access. Paste and publish firestore.rules in Firebase Console → Firestore Database → Rules.'
          );
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : 'Unable to load Firestore admin data.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLoadMore = async () => {
    if (!hasMore || !lastCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const next = await fetchAllStoriesForAdmin({ pageSize: 50, cursor: lastCursor });
      setStories((prev) => {
        const seen = new Set(prev.map((s) => s.id));
        return [...prev, ...next.stories.filter((s) => !seen.has(s.id))];
      });
      setLastCursor(next.lastDoc);
      setHasMore(next.hasMore);
    } finally {
      setLoadingMore(false);
    }
  };

  const handleSaveStory = async (
    input: StoryInput,
    existingId?: string,
    existingPublishedAt?: number
  ) => {
    if (existingId) {
      await updateStory(existingId, input, existingPublishedAt);
    } else {
      await createStory(input);
    }
    await loadData();
  };

  const handleDeleteStory = async (id: string) => {
    setDeletingId(id);
    setError(null);
    try {
      await deleteStory(id);
      setStories((prev) => prev.filter((s) => s.id !== id));
      setConfirmDeleteId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete story.');
    } finally {
      setDeletingId(null);
    }
  };

  const filteredStories = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return stories;
    return stories.filter((s) =>
      `${s.title} ${s.category} ${s.tags.join(' ')}`.toLowerCase().includes(q)
    );
  }, [stories, search]);

  return (
    <div className="min-h-screen bg-[#081226] text-white flex flex-col">
      {/* Admin Top Header */}
      <header className="sticky top-0 z-30 bg-[#0b1830] border-b border-[#182c54]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="bg-[#040a16] border border-[#1d325b] px-3 py-1 text-xs sm:text-sm font-medium tracking-[0.18em] text-white whitespace-nowrap">
              WALKATHA
            </span>
            <span className="text-xs sm:text-sm text-slate-300 truncate hidden sm:inline">
              Admin Panel
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <span className="text-xs text-slate-400 hidden md:inline">{adminEmail}</span>
            <Link
              href="/"
              className="h-9 px-3 rounded-lg bg-[#13254a] hover:bg-[#1a3366] text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <span>View Site</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
            <button
              type="button"
              onClick={onSignOut}
              className="h-9 px-3 rounded-lg border border-[#1d3461] hover:bg-[#13254a] text-xs font-medium text-slate-200 hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <div className="bg-[#0b1830] border-b border-[#182c54]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center gap-1 overflow-x-auto">
          {(
            [
              { id: 'stories', label: 'Stories', icon: Edit3 },
              { id: 'bulk', label: 'Bulk JSON Upload', icon: FileJson },
              { id: 'categories', label: 'Categories', icon: FolderOpen },
              { id: 'seo', label: 'SEO Keywords', icon: Globe },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-3.5 text-sm font-medium whitespace-nowrap inline-flex items-center gap-2 border-b-2 transition-colors ${
                  active
                    ? 'border-sky-400 text-white'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Workspace Body */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
        {error && (
          <div role="alert" className="mb-6 p-4 rounded-lg bg-rose-950/60 border border-rose-500/40 text-sm text-rose-200">
            {error}
          </div>
        )}

        {activeTab === 'stories' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter loaded stories..."
                  aria-label="Filter stories"
                  className="w-full h-11 pl-10 pr-4 rounded-lg bg-[#0e1c38] border border-[#1d3461] text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
                />
              </div>

              <button
                type="button"
                onClick={() => setEditingStory(null)}
                className="h-11 px-4 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] text-sm font-medium text-white inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Upload Story</span>
              </button>
            </div>

            {loading ? (
              <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-300">
                <Loader2 className="w-5 h-5 animate-spin text-sky-400" />
                <span>Loading stories...</span>
              </div>
            ) : filteredStories.length === 0 ? (
              <div className="bg-[#0e1c38] border border-[#1a2f59] rounded-xl p-10 text-center space-y-3">
                <p className="text-sm text-slate-300">
                  {stories.length === 0
                    ? 'No stories in Firestore yet. Upload a story or import a JSON batch.'
                    : 'No stories match your filter.'}
                </p>
              </div>
            ) : (
              <div className="bg-[#0e1c38] border border-[#1a2f59] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#192f59] text-xs text-slate-400">
                      <tr>
                        <th className="py-3 px-4 font-medium">Title</th>
                        <th className="py-3 px-4 font-medium">Category</th>
                        <th className="py-3 px-4 font-medium">Branches</th>
                        <th className="py-3 px-4 font-medium">Views</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        <th className="py-3 px-4 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#16284c]">
                      {filteredStories.map((story) => (
                        <tr key={story.id} className="hover:bg-[#122447]/60">
                          <td className="py-3.5 px-4 max-w-xs">
                            <p className="font-medium text-white truncate">{story.title}</p>
                            <p className="text-xs text-slate-400">
                              {formatRelativeTime(story.publishedAt || story.createdAtMs)}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-slate-200 whitespace-nowrap">
                            {story.category}
                          </td>
                          <td className="py-3.5 px-4 text-slate-300 tabular-nums">
                            {story.branches.length}
                          </td>
                          <td className="py-3.5 px-4 text-slate-300 tabular-nums">
                            {formatViews(story.views)}
                          </td>
                          <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                            <span
                              className={
                                story.published ? 'text-emerald-300' : 'text-amber-300'
                              }
                            >
                              {story.published ? 'Published' : 'Draft'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            {confirmDeleteId === story.id ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteStory(story.id)}
                                  disabled={deletingId === story.id}
                                  className="px-2.5 py-1.5 rounded-md bg-rose-600 hover:bg-rose-500 text-xs font-medium text-white disabled:opacity-60"
                                >
                                  {deletingId === story.id ? 'Deleting...' : 'Confirm'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2.5 py-1.5 rounded-md bg-[#162b54] text-xs text-slate-200"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setEditingStory(story)}
                                  aria-label={`Edit ${story.title}`}
                                  className="h-9 px-2.5 rounded-md text-xs text-slate-200 hover:text-white hover:bg-[#162b54] inline-flex items-center gap-1"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(story.id)}
                                  aria-label={`Delete ${story.title}`}
                                  className="h-9 px-2.5 rounded-md text-xs text-slate-300 hover:text-rose-300 hover:bg-[#162b54] inline-flex items-center gap-1"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete</span>
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {hasMore && (
                  <div className="p-4 border-t border-[#16284c] flex justify-center">
                    <button
                      type="button"
                      onClick={handleLoadMore}
                      disabled={loadingMore}
                      className="px-4 py-2 rounded-lg bg-[#13254a] hover:bg-[#1a3366] text-xs font-medium text-white inline-flex items-center gap-2"
                    >
                      {loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>{loadingMore ? 'Loading...' : 'Load More Stories'}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'bulk' && <BulkJsonUploader onComplete={loadData} />}

        {activeTab === 'categories' && (
          <CategoryManager categories={categories} onRefresh={loadData} />
        )}

        {activeTab === 'seo' && <SeoSettingsManager />}
      </main>

      {editingStory !== undefined && (
        <StoryEditorModal
          story={editingStory}
          categories={categories}
          onClose={() => setEditingStory(undefined)}
          onSave={handleSaveStory}
        />
      )}
    </div>
  );
}

export default function AdminDashboardClient() {
  return (
    <AdminAuthGate>
      {(user, onSignOut) => (
        <AdminWorkspace adminEmail={user.email || ''} onSignOut={onSignOut} />
      )}
    </AdminAuthGate>
  );
}
