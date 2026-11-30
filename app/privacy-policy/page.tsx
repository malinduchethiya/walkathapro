import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import Footer from '@/components/Footer';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'Privacy Policy for Walkatha explaining how visitor information and browser storage are handled.',
  alternates: {
    canonical: 'https://walkatha.pro/privacy-policy',
  },
  openGraph: {
    title: 'Privacy Policy | Walkatha',
    description: 'Privacy Policy for Walkatha explaining how visitor information and browser storage are handled.',
    url: 'https://walkatha.pro/privacy-policy',
    type: 'website',
  },
};

export default function PrivacyPolicyPage() {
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
            <h1 className="text-2xl sm:text-3xl font-bold text-white">Privacy Policy</h1>
            <p className="text-xs sm:text-sm text-slate-400">Last updated: November 27, 2026</p>
          </header>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-white">1. Public Access Without Accounts</h2>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              Walkatha is a public reading website. Visitors are not required to create an account,
              sign in, or submit personal information such as a name, email address, or phone number
              in order to browse or read stories.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-white">2. Local Browser Storage</h2>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              When you save a story for quick access, your saved list is stored locally in your
              browser&apos;s storage. This data stays on your device and is not tied to any personal
              profile. You can clear it at any time through your browser settings.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-white">3. Server &amp; Hosting Logs</h2>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              Standard technical logs (such as IP address, browser type, requested URL, and response
              timestamps) may be processed automatically by our hosting and database infrastructure
              providers to maintain security, prevent abuse, and ensure reliable site delivery.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-white">4. External Links &amp; Media</h2>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              Stories published on Walkatha may display images hosted by third-party services or
              link to external websites. Walkatha is not responsible for the privacy practices or
              content of external websites.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-white">5. Policy Updates</h2>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              We may update this Privacy Policy periodically to reflect operational or legal changes.
              Any updates will be posted directly on this page with a revised effective date.
            </p>
          </section>
        </article>
      </main>

      <Footer />
    </div>
  );
}
