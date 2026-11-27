'use client';

import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Search, X } from 'lucide-react';
import type { Category } from '@/lib/types';

interface SidebarProps {
  open: boolean;
  focusSearch: boolean;
  onClose: () => void;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  categories: Category[];
  selectedCategoryId: string | null;
  onSelectCategory: (catId: string | null) => void;
  tags: string[];
  selectedTag: string | null;
  onSelectTag: (tag: string | null) => void;
}

export default function Sidebar({
  open,
  focusSearch,
  onClose,
  searchQuery,
  onSearchChange,
  categories,
  selectedCategoryId,
  onSelectCategory,
  tags,
  selectedTag,
  onSelectTag,
}: SidebarProps) {
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open && focusSearch) {
      const id = window.setTimeout(() => searchRef.current?.focus(), 120);
      return () => window.clearTimeout(id);
    }
  }, [open, focusSearch]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Browse sidebar">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#030712]/70"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-sm bg-[#0b1830] border-l border-[#1a2f59] h-full flex flex-col text-white"
          >
            <div className="h-16 px-5 border-b border-[#172b52] flex items-center justify-between">
              <span className="text-sm font-semibold tracking-wide text-white">Browse</span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close sidebar"
                className="h-10 w-10 inline-flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-[#13254a] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-7">
              {/* Search Section */}
              <section aria-label="Search stories">
                <label htmlFor="sidebar-search" className="block text-xs font-semibold text-slate-300 mb-2">
                  Search
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={searchRef}
                    id="sidebar-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder="Search title, category, or tag..."
                    className="w-full h-11 pl-10 pr-9 rounded-lg bg-[#081226] border border-[#1d3461] text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => onSearchChange('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </section>

              {/* Categories Section */}
              <section aria-label="Categories">
                <div className="flex items-center justify-between mb-2.5">
                  <h2 className="text-xs font-semibold text-slate-300">Categories</h2>
                  {selectedCategoryId && (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCategory(null);
                        onClose();
                      }}
                      className="text-xs text-sky-400 hover:text-sky-300"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCategory(null);
                      onClose();
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-lg text-sm transition-colors flex items-center justify-between ${
                      selectedCategoryId === null
                        ? 'bg-[#162b54] text-white font-medium'
                        : 'text-slate-300 hover:bg-[#102040] hover:text-white'
                    }`}
                  >
                    <span className="truncate">All Categories</span>
                  </button>

                  {categories.length === 0 ? (
                    <p className="text-xs text-slate-400 px-3 py-2">
                      No categories created yet.
                    </p>
                  ) : (
                    categories.map((cat) => {
                      const active = selectedCategoryId === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            onSelectCategory(cat.id);
                            onClose();
                          }}
                          className={`w-full text-left px-3 py-2.5 rounded-lg text-sm transition-colors flex items-center justify-between gap-2 ${
                            active
                              ? 'bg-[#162b54] text-white font-medium'
                              : 'text-slate-300 hover:bg-[#102040] hover:text-white'
                          }`}
                        >
                          <span className="truncate">{cat.name}</span>
                        </button>
                      );
                    })
                  )}
                </div>
              </section>

              {/* Tags Section */}
              <section aria-label="Story tags">
                <div className="flex items-center justify-between mb-2.5">
                  <h2 className="text-xs font-semibold text-slate-300">Tags</h2>
                  {selectedTag && (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectTag(null);
                        onClose();
                      }}
                      className="text-xs text-sky-400 hover:text-sky-300"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {tags.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Tags from published stories will appear here.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {tags.map((tag) => {
                      const active = selectedTag?.toLowerCase() === tag.toLowerCase();
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => {
                            onSelectTag(active ? null : tag);
                            onClose();
                          }}
                          className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[#4f5bd5] text-white'
                              : 'bg-[#102040] text-slate-200 hover:bg-[#172d59] hover:text-white'
                          }`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
