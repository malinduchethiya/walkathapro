'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { BadgeCheck, Clock, Eye, Heart, User } from 'lucide-react';
import { formatRelativeTime, formatViews } from '@/lib/story-utils';
import type { Story } from '@/lib/types';

interface StoryCardProps {
  story: Story;
  isFavorite: boolean;
  onToggleFavorite: (storyId: string) => void;
  onSelectCategory: (categoryId: string) => void;
}

export default function StoryCard({
  story,
  isFavorite,
  onToggleFavorite,
  onSelectCategory,
}: StoryCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <article className="relative bg-[#101f3e] border border-[#1a2f59] rounded-xl pt-7 pb-4 px-5 flex flex-col justify-between transition-colors hover:border-[#2a4985]">
      {/* Centered overlapping category label matching the reference screenshot */}
      <button
        type="button"
        onClick={() => onSelectCategory(story.categoryId)}
        title={`Filter by ${story.category}`}
        className="absolute -top-3.5 left-1/2 -translate-x-1/2 max-w-[85%] px-4 py-1 rounded-full bg-[#5b5bd6] hover:bg-[#4e4ec7] text-white text-xs font-medium whitespace-nowrap truncate transition-colors"
      >
        {story.category}
      </button>

      <div>
        {/* Timestamp and Views Row */}
        <div className="flex items-center justify-center gap-4 text-xs text-slate-300 tabular-nums mb-4">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span suppressHydrationWarning>{formatRelativeTime(story.publishedAt || story.createdAtMs)}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>{formatViews(story.views)}</span>
          </span>
        </div>

        {/* Optional Cover Image */}
        {story.image && !imgFailed && (
          <Link
            href={`/story?id=${encodeURIComponent(story.id)}`}
            className="block mb-4 overflow-hidden rounded-lg bg-[#081226] aspect-[16/9]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={story.image}
              alt={story.title}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover transition-transform duration-200 hover:scale-[1.02]"
            />
          </Link>
        )}

        {/* Centered Title */}
        <h2 className="text-center text-base sm:text-lg font-semibold text-white leading-snug line-clamp-2 mb-2.5">
          <Link
            href={`/story?id=${encodeURIComponent(story.id)}`}
            className="hover:text-sky-300 transition-colors"
          >
            {story.title}
          </Link>
        </h2>

        {/* Centered Excerpt */}
        {story.excerpt && (
          <p className="text-center text-xs sm:text-sm text-slate-300 leading-relaxed line-clamp-3">
            {story.excerpt}
          </p>
        )}
      </div>

      {/* Card Footer */}
      <div className="mt-6 pt-3 border-t border-[#182c54] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-full bg-[#081226] border border-[#1f3666] inline-flex items-center justify-center text-slate-300 shrink-0">
            <User className="w-3.5 h-3.5" />
          </span>
          <span className="text-xs sm:text-sm text-slate-200 truncate">{story.author}</span>
          <BadgeCheck className="w-4 h-4 text-white shrink-0" aria-hidden="true" />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onToggleFavorite(story.id)}
            aria-label={isFavorite ? `Remove ${story.title} from saved` : `Save ${story.title}`}
            className={`p-1.5 rounded-md transition-colors ${
              isFavorite ? 'text-rose-400' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Heart className="w-4 h-4" fill={isFavorite ? 'currentColor' : 'none'} />
          </button>
          <Link
            href={`/story?id=${encodeURIComponent(story.id)}`}
            className="text-xs sm:text-sm font-medium text-sky-400 hover:text-sky-300 whitespace-nowrap transition-colors"
          >
            Read More
          </Link>
        </div>
      </div>
    </article>
  );
}
