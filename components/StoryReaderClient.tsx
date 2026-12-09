'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Heart,
  Loader2,
  Share2,
  User,
} from 'lucide-react';
import SeoManager from './SeoManager';
import Footer from './Footer';
import VastVideoAd from './VastVideoAd';
import { fetchStoryById } from '@/lib/firestore-service';
import { formatRelativeTime, formatViews } from '@/lib/story-utils';
import type { Story } from '@/lib/types';

const FAVORITES_STORAGE_KEY = 'walkatha_favorites_v1';

interface StoryReaderClientProps {
  initialStory?: Story | null;
}

export default function StoryReaderClient({
  initialStory = null,
}: StoryReaderClientProps) {
  const searchParams = useSearchParams();
  const storyId = searchParams.get('id') || initialStory?.id || '';

  const [story, setStory] = useState<Story | null>(initialStory);
  const [loading, setLoading] = useState(Boolean(storyId) && !initialStory);
  const [error, setError] = useState<string | null>(null);
  const [activeBranchIndex, setActiveBranchIndex] = useState(0);
  const [isFavorite, setIsFavorite] = useState(false);
  const [copied, setCopied] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadStory() {
      if (!storyId) {
        await Promise.resolve();
        if (!active) return;
        setStory(null);
        setLoading(false);
        return;
      }

      try {
        const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setIsFavorite(parsed.includes(storyId));
          }
        }
      } catch {
        // Ignore storage read errors
      }

      if (initialStory && initialStory.id === storyId) {
        return;
      }

      await Promise.resolve();
      if (!active) return;
      setLoading(true);
      setError(null);
      setActiveBranchIndex(0);
      setImgFailed(false);

      try {
        const res = await fetchStoryById(storyId);
        if (!active) return;
        setStory(res);
      } catch {
        if (!active) return;
        setError('Unable to load this story.');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadStory();

    return () => {
      active = false;
    };
  }, [storyId, initialStory]);

  const toggleFavorite = () => {
    if (!storyId) return;
    try {
      const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
      const list: string[] = raw ? JSON.parse(raw) : [];
      const set = new Set(Array.isArray(list) ? list : []);
      if (set.has(storyId)) {
        set.delete(storyId);
        setIsFavorite(false);
      } else {
        set.add(storyId);
        setIsFavorite(true);
      }
      window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(Array.from(set)));
    } catch {
      setIsFavorite((prev) => !prev);
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard permission denial
    }
  };

  const hasBranches = Boolean(story && story.branches && story.branches.length > 0);
  const activeBranch = hasBranches && story ? story.branches[activeBranchIndex] : null;

  return (
    <div className="min-h-screen bg-[#081226] text-white flex flex-col">
      <SeoManager
        pageTitle={story?.title}
        pageDescription={story?.excerpt}
        extraKeywords={story?.tags}
      />

      <header className="sticky top-0 z-30 bg-[#081226]/95 backdrop-blur-sm border-b border-[#16284c]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-slate-200 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Stories</span>
          </Link>

          <Link
            href="/"
            className="bg-[#040a16] border border-[#1d325b] px-3 py-1 text-xs sm:text-sm font-medium tracking-[0.18em] text-white whitespace-nowrap"
          >
            WALKATHA
          </Link>
        </div>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-300">
            <Loader2 className="w-6 h-6 animate-spin text-sky-400" />
            <p className="text-sm">Loading story...</p>
          </div>
        ) : error || !story ? (
          <div className="py-20 text-center space-y-4">
            <h1 className="text-xl font-semibold text-white">
              {error || 'Story not found'}
            </h1>
            <Link
              href="/"
              className="inline-flex items-center px-4 py-2 rounded-lg bg-[#13254a] hover:bg-[#1a3366] text-sm font-medium text-white transition-colors"
            >
              Return Home
            </Link>
          </div>
        ) : (
          <article className="space-y-8">
            {/* Story Header */}
            <header className="space-y-4 text-center">
              <div>
                <span className="inline-block px-4 py-1 rounded-full bg-[#5b5bd6] text-white text-xs font-medium">
                  {story.category}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold text-white leading-tight text-balance">
                {story.title}
              </h1>

              <div className="flex flex-wrap items-center justify-center gap-4 text-xs sm:text-sm text-slate-300 tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <User className="w-4 h-4 text-slate-400" />
                  <span>{story.author}</span>
                  <BadgeCheck className="w-4 h-4 text-white" />
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-slate-400" />
                  <span suppressHydrationWarning>{formatRelativeTime(story.publishedAt || story.createdAtMs)}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Eye className="w-4 h-4 text-slate-400" />
                  <span>{formatViews(story.views)}</span>
                </span>
              </div>

              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={toggleFavorite}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors ${
                    isFavorite
                      ? 'bg-[#172c58] border-rose-400/50 text-rose-300'
                      : 'bg-[#101f3e] border-[#1d3461] text-slate-200 hover:text-white'
                  }`}
                >
                  <Heart className="w-4 h-4" fill={isFavorite ? 'currentColor' : 'none'} />
                  <span>{isFavorite ? 'Saved' : 'Save'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#101f3e] border border-[#1d3461] text-xs font-medium text-slate-200 hover:text-white transition-colors"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
                  <span>{copied ? 'Link Copied' : 'Share'}</span>
                </button>
              </div>
            </header>

            {/* Cover Image */}
            {story.image && !imgFailed && (
              <div className="overflow-hidden rounded-xl border border-[#1a2f59] bg-[#0b1830]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={story.image}
                  alt={story.title}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full max-h-[460px] object-cover"
                />
              </div>
            )}

            {/* Outstream VAST Video Ad */}
            <VastVideoAd />

            {/* Main Story Content */}
            {story.content && (
              <div className="bg-[#0e1c38] border border-[#192e57] rounded-xl p-6 sm:p-8 text-base sm:text-lg leading-relaxed text-slate-100 whitespace-pre-wrap">
                {story.content}
              </div>
            )}

            {/* Story Branches / Parts */}
            {hasBranches && story.branches.length > 0 && (
              <section aria-label="Story branches" className="space-y-5">
                <div className="flex flex-wrap items-center gap-2">
                  {story.branches.map((branch, idx) => (
                    <button
                      key={`${branch.title}-${idx}`}
                      type="button"
                      onClick={() => setActiveBranchIndex(idx)}
                      className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                        activeBranchIndex === idx
                          ? 'bg-[#4f5bd5] text-white'
                          : 'bg-[#101f3e] border border-[#1b315e] text-slate-200 hover:text-white'
                      }`}
                    >
                      {branch.title}
                    </button>
                  ))}
                </div>

                {activeBranch && (
                  <div className="bg-[#0e1c38] border border-[#192e57] rounded-xl p-6 sm:p-8 space-y-5">
                    <h2 className="text-xl font-semibold text-white">{activeBranch.title}</h2>
                    {activeBranch.image && (
                      <div className="overflow-hidden rounded-lg bg-[#081226]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={activeBranch.image}
                          alt={activeBranch.title}
                          referrerPolicy="no-referrer"
                          className="w-full max-h-[420px] object-cover"
                        />
                      </div>
                    )}
                    <div className="text-base sm:text-lg leading-relaxed text-slate-100 whitespace-pre-wrap">
                      {activeBranch.content}
                    </div>

                    {story.branches.length > 1 && (
                      <div className="pt-4 border-t border-[#182c54] flex items-center justify-between gap-4">
                        <button
                          type="button"
                          disabled={activeBranchIndex === 0}
                          onClick={() => setActiveBranchIndex((i) => Math.max(0, i - 1))}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#13254a] text-sm text-white disabled:opacity-40 hover:bg-[#1c3466] transition-colors"
                        >
                          <ChevronLeft className="w-4 h-4" />
                          Previous
                        </button>
                        <span className="text-xs text-slate-300 tabular-nums">
                          {activeBranchIndex + 1} / {story.branches.length}
                        </span>
                        <button
                          type="button"
                          disabled={activeBranchIndex === story.branches.length - 1}
                          onClick={() =>
                            setActiveBranchIndex((i) => Math.min(story.branches.length - 1, i + 1))
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#13254a] text-sm text-white disabled:opacity-40 hover:bg-[#1c3466] transition-colors"
                        >
                          Next
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}

            {/* Tags Footer */}
            {story.tags.length > 0 && (
              <div className="pt-4 border-t border-[#16284c] flex flex-wrap items-center gap-2 text-xs text-slate-300">
                <span className="text-slate-400">Tags:</span>
                {story.tags.map((tag) => (
                  <span key={tag} className="px-2.5 py-1 rounded bg-[#101f3e] text-slate-200">
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </article>
        )}
      </main>

      <Footer />
    </div>
  );
}
