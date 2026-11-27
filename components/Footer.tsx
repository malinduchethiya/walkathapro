import React from 'react';
import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="border-t border-[#16284c] bg-[#081226] text-slate-300">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm">
        <p className="text-slate-400">&copy; {new Date().getFullYear()} Walkatha. All rights reserved.</p>
        <nav aria-label="Legal navigation" className="flex items-center gap-6">
          <Link
            href="/privacy-policy"
            className="text-slate-300 hover:text-white transition-colors whitespace-nowrap"
          >
            Privacy Policy
          </Link>
          <Link
            href="/terms-and-conditions"
            className="text-slate-300 hover:text-white transition-colors whitespace-nowrap"
          >
            Terms and Conditions
          </Link>
        </nav>
      </div>
    </footer>
  );
}
