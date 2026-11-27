'use client';

import React from 'react';
import Link from 'next/link';
import { Menu } from 'lucide-react';

interface HeaderProps {
  onResetHome: () => void;
  onOpenSidebar: (focusSearch?: boolean) => void;
}

export default function Header({
  onResetHome,
  onOpenSidebar,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-[#081226]/95 backdrop-blur-sm border-b border-[#16284c]">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
        <Link
          href="/"
          onClick={onResetHome}
          className="inline-flex items-center bg-[#040a16] border border-[#1d325b] px-2.5 py-1 sm:px-3.5 sm:py-1.5 text-xs sm:text-base font-medium tracking-[0.14em] sm:tracking-[0.2em] text-white whitespace-nowrap shrink-0 hover:border-[#2e4d8a] transition-colors"
        >
          WALKATHA
        </Link>

        <nav aria-label="Primary navigation" className="flex items-center shrink-0">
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
