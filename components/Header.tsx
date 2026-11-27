'use client';

import React from 'react';
import Link from 'next/link';
import { Clock, Heart, Home, LayoutGrid, Menu, Search } from 'lucide-react';

interface HeaderProps {
  activeView: 'home' | 'favorites' | 'recent';
  onResetHome: () => void;
  onToggleFavorites: () => void;
  onShowRecent: () => void;
  onOpenSidebar: (focusSearch?: boolean) => void;
  favoritesCount: number;
}

export default function Header({
  activeView,
  onResetHome,
  onToggleFavorites,
  onShowRecent,
  onOpenSidebar,
  favoritesCount,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-[#081226]/95 backdrop-blur-sm border-b border-[#16284c]">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
        <Link
          href="/"
          onClick={onResetHome}
          className="inline-flex items-center bg-[#040a16] border border-[#1d325b] px-2.5 py-1 sm:px-3.5 sm:py-1.5 text-xs sm:text-base font-medium tracking-[0.14em] sm:tracking-[0.2em] text-white whitespace-nowrap shrink-0 hover:border-[#2e4d8a] transition-colors"
        >
          WALA KATHA
        </Link>

        <nav aria-label="Primary navigation" className="flex items-center gap-0.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onResetHome}
            aria-label="Home"
            title="Home"
            className={`h-10 w-10 inline-flex items-center justify-center rounded-lg transition-colors ${
              activeView === 'home'
                ? 'text-white bg-[#13254a]'
                : 'text-slate-300 hover:text-white hover:bg-[#101f3e]'
            }`}
          >
            <Home className="w-5 h-5" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={onToggleFavorites}
            aria-label={`Saved stories${favoritesCount > 0 ? ` (${favoritesCount})` : ''}`}
            title="Saved stories"
            className={`relative h-10 w-10 inline-flex items-center justify-center rounded-lg transition-colors ${
              activeView === 'favorites'
                ? 'text-white bg-[#13254a]'
                : 'text-slate-300 hover:text-white hover:bg-[#101f3e]'
            }`}
          >
            <Heart className="w-5 h-5" strokeWidth={1.75} />
            {favoritesCount > 0 && (
              <span className="sr-only">{favoritesCount} saved</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onOpenSidebar(false)}
            aria-label="Browse categories"
            title="Categories"
            className="hidden sm:inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-[#101f3e] transition-colors"
          >
            <LayoutGrid className="w-5 h-5" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={onShowRecent}
            aria-label="Latest stories"
            title="Latest stories"
            className={`hidden sm:inline-flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
              activeView === 'recent'
                ? 'text-white bg-[#13254a]'
                : 'text-slate-300 hover:text-white hover:bg-[#101f3e]'
            }`}
          >
            <Clock className="w-5 h-5" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={() => onOpenSidebar(true)}
            aria-label="Search stories"
            title="Search"
            className="h-10 w-10 inline-flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-[#101f3e] transition-colors"
          >
            <Search className="w-5 h-5" strokeWidth={1.75} />
          </button>

          <div className="hidden sm:block w-px h-5 bg-[#1b315c] mx-0.5" aria-hidden="true" />

          <button
            type="button"
            onClick={() => onOpenSidebar(false)}
            aria-label="Open sidebar menu"
            title="Menu"
            className="h-10 w-10 inline-flex items-center justify-center rounded-lg text-white hover:bg-[#13254a] transition-colors"
          >
            <Menu className="w-5 h-5" strokeWidth={1.9} />
          </button>
        </nav>
      </div>
    </header>
  );
}
