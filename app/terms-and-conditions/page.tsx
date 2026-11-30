import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import Footer from '@/components/Footer';

export const metadata: Metadata = {
  title: 'Terms and Conditions',
  description: 'Terms and Conditions governing the use of the Walkatha website and published story content.',
  alternates: {
    canonical: 'https://walkatha.pro/terms-and-conditions',
  },
  openGraph: {
    title: 'Terms and Conditions | Walkatha',
    description: 'Terms and Conditions governing the use of the Walkatha website and published story content.',
    url: 'https://walkatha.pro/terms-and-conditions',
    type: 'website',
  },
};

export default function TermsAndConditionsPage() {
  return (
    <div className="min-h-screen bg-[#081226] text-white flex flex-col">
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
        <article className="space-y-8">
          <header className="space-y-2 pb-6 border-b border-[#16284c]">
            <h1 className="text-2xl sm:text-3xl font-bold text-white">Terms and Conditions</h1>
            <p className="text-xs sm:text-sm text-slate-400">Last updated: November 27, 2026</p>
          </header>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-white">1. Acceptance of Terms</h2>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              By accessing or using Walkatha, you agree to be bound by these Terms and Conditions.
              If you do not agree with any part of these terms, please discontinue using the site.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-white">2. Content &amp; Intellectual Property</h2>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              All stories, text, and curated materials published on Walkatha are provided for
              personal, non-commercial reading. You may not copy, republish, scrape, or redistribute
              content from Walkatha without prior permission from the site administrator or rightful
              copyright holder.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-white">3. Acceptable Use</h2>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              You agree not to misuse Walkatha, attempt unauthorized access to administrative routes
              or database services, disrupt site availability, or run automated scraping tools
              against the site.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-white">4. Disclaimer &amp; Availability</h2>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              Walkatha is provided on an &quot;as is&quot; and &quot;as available&quot; basis. We do
              not guarantee uninterrupted availability and reserve the right to update, edit, or
              remove published stories or site features at any time without notice.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-white">5. Changes to These Terms</h2>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              Walkatha may revise these Terms and Conditions at any time. Continued use of the site
              after changes are posted constitutes acceptance of the updated terms.
            </p>
          </section>
        </article>
      </main>

      <Footer />
    </div>
  );
}
