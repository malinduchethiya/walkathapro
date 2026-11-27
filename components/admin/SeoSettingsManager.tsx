'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Loader2, Save } from 'lucide-react';
import { fetchSeoSettings, saveSeoSettings } from '@/lib/firestore-service';
import { DEFAULT_SITE_DESCRIPTION, DEFAULT_SITE_TITLE, normalizeSeoKeywords } from '@/lib/story-utils';

export default function SeoSettingsManager() {
  const [siteTitle, setSiteTitle] = useState(DEFAULT_SITE_TITLE);
  const [siteDescription, setSiteDescription] = useState(DEFAULT_SITE_DESCRIPTION);
  const [keywords, setKeywords] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchSeoSettings(true)
      .then((seo) => {
        if (!active) return;
        setSiteTitle(seo.siteTitle);
        setSiteDescription(seo.siteDescription);
        setKeywords(seo.keywords);
      })
      .catch(() => {
        if (!active) return;
        setError('Unable to load existing SEO settings.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const parsedKeywords = useMemo(() => normalizeSeoKeywords(keywords), [keywords]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);
    setSaving(true);
    try {
      const updated = await saveSeoSettings({
        siteTitle: siteTitle.trim() || DEFAULT_SITE_TITLE,
        siteDescription: siteDescription.trim(),
        keywords,
      });
      setKeywords(updated.keywords);
      setSavedNotice(true);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('walakatha:seo-updated'));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save SEO settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-300">
        <Loader2 className="w-5 h-5 animate-spin text-sky-400" />
        <span>Loading SEO settings...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-white">SEO Keywords &amp; Metadata</h2>
        <p className="text-sm text-slate-300 mt-0.5">
          Add SEO keywords separated by commas. Saved values are automatically applied directly to the site&apos;s{' '}
          <code className="text-sky-300">&lt;meta name=&quot;keywords&quot;&gt;</code>, OpenGraph tags, and JSON-LD structured data.
        </p>
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
          {error}
        </div>
      )}

      {savedNotice && (
        <div className="p-3.5 rounded-lg bg-emerald-950/50 border border-emerald-500/40 text-sm text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>SEO keywords and metadata saved to Firestore and applied to the site.</span>
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="bg-[#0e1c38] border border-[#1a2f59] rounded-xl p-6 space-y-5"
      >
        <div>
          <label htmlFor="seo-keywords" className="block text-xs font-medium text-slate-200 mb-1.5">
            SEO Keywords (separated by commas)
          </label>
          <textarea
            id="seo-keywords"
            rows={4}
            maxLength={4000}
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
            placeholder="wala katha, sinhala stories, new stories, ..."
            className="w-full p-3.5 rounded-lg bg-[#081226] border border-[#1d3461] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
          />
          <div className="mt-1.5 flex items-center justify-between text-xs text-slate-400 tabular-nums">
            <span>{parsedKeywords.list.length} unique keywords detected</span>
            <span>{parsedKeywords.formatted.length} / 4000 chars</span>
          </div>
        </div>

        {parsedKeywords.list.length > 0 && (
          <div className="p-3.5 rounded-lg bg-[#081226] border border-[#182c54] space-y-2">
            <p className="text-xs font-medium text-slate-300">Applied Meta Tag Preview</p>
            <code className="block text-xs text-sky-300 break-all font-mono">
              &lt;meta name=&quot;keywords&quot; content=&quot;{parsedKeywords.formatted}&quot; /&gt;
            </code>
          </div>
        )}

        <div>
          <label htmlFor="seo-title" className="block text-xs font-medium text-slate-200 mb-1.5">
            Site Title
          </label>
          <input
            id="seo-title"
            type="text"
            maxLength={120}
            value={siteTitle}
            onChange={(e) => setSiteTitle(e.target.value)}
            className="w-full h-11 px-3.5 rounded-lg bg-[#081226] border border-[#1d3461] text-sm text-white focus:outline-none focus:border-sky-400"
          />
        </div>

        <div>
          <label htmlFor="seo-description" className="block text-xs font-medium text-slate-200 mb-1.5">
            Meta Description
          </label>
          <textarea
            id="seo-description"
            rows={3}
            maxLength={320}
            value={siteDescription}
            onChange={(e) => setSiteDescription(e.target.value)}
            className="w-full p-3.5 rounded-lg bg-[#081226] border border-[#1d3461] text-sm text-white focus:outline-none focus:border-sky-400"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] text-sm font-medium text-white disabled:opacity-60 inline-flex items-center gap-2 transition-colors"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>Save SEO Settings</span>
          </button>
        </div>
      </form>
    </div>
  );
}
