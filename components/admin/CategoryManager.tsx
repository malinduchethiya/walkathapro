'use client';

import React, { useState } from 'react';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { createCategory, deleteCategory } from '@/lib/firestore-service';
import { toSafeSlug } from '@/lib/story-utils';
import type { Category } from '@/lib/types';

interface CategoryManagerProps {
  categories: Category[];
  onRefresh: () => Promise<void>;
}

export default function CategoryManager({ categories, onRefresh }: CategoryManagerProps) {
  const [name, setName] = useState('');
  const [customSlug, setCustomSlug] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a category name.');
      return;
    }
    setSubmitting(true);
    try {
      await createCategory(trimmed, customSlug.trim() || undefined);
      setName('');
      setCustomSlug('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create category.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setError(null);
    try {
      await deleteCategory(id);
      setConfirmDeleteId(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete category.');
    } finally {
      setDeletingId(null);
    }
  };

  const previewSlug = name.trim() ? toSafeSlug(customSlug.trim() || name.trim(), 'cat') : '';

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-white">Categories</h2>
        <p className="text-sm text-slate-300 mt-0.5">
          Create custom categories for organizing stories and filtering in the public sidebar.
        </p>
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
          {error}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="bg-[#0e1c38] border border-[#1a2f59] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end"
      >
        <div>
          <label htmlFor="cat-name" className="block text-xs font-medium text-slate-200 mb-1.5">
            Category Name *
          </label>
          <input
            id="cat-name"
            type="text"
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Romance or අම්මා පුතා"
            className="w-full h-11 px-3.5 rounded-lg bg-[#081226] border border-[#1d3461] text-sm text-white focus:outline-none focus:border-sky-400"
          />
        </div>

        <div>
          <label htmlFor="cat-slug" className="block text-xs font-medium text-slate-200 mb-1.5">
            Custom Slug (optional)
          </label>
          <input
            id="cat-slug"
            type="text"
            maxLength={80}
            value={customSlug}
            onChange={(e) => setCustomSlug(e.target.value)}
            placeholder={previewSlug || 'auto-generated'}
            className="w-full h-11 px-3.5 rounded-lg bg-[#081226] border border-[#1d3461] text-sm text-white focus:outline-none focus:border-sky-400"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="h-11 px-4 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] text-sm font-medium text-white disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-colors"
        >
          {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          <span>Add Category</span>
        </button>
      </form>

      {/* Categories List */}
      <div className="bg-[#0e1c38] border border-[#1a2f59] rounded-xl overflow-hidden">
        {categories.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            No custom categories created yet.
          </div>
        ) : (
          <ul className="divide-y divide-[#172b52]">
            {categories.map((cat) => (
              <li
                key={cat.id}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate">{cat.name}</p>
                  <p className="text-xs text-slate-400 font-mono">{cat.slug}</p>
                </div>

                <div className="flex items-center gap-2">
                  {confirmDeleteId === cat.id ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleDelete(cat.id)}
                        disabled={deletingId === cat.id}
                        className="px-3 py-1.5 rounded-md bg-rose-600 hover:bg-rose-500 text-xs font-medium text-white disabled:opacity-60"
                      >
                        {deletingId === cat.id ? 'Deleting...' : 'Confirm Delete'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-3 py-1.5 rounded-md bg-[#162b54] text-xs text-slate-200 hover:text-white"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(cat.id)}
                      aria-label={`Delete category ${cat.name}`}
                      className="h-9 px-3 rounded-md text-xs text-slate-300 hover:text-rose-300 hover:bg-[#152a54] inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
