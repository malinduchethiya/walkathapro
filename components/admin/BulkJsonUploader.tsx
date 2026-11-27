'use client';

import React, { useRef, useState } from 'react';
import { CheckCircle2, Download, FileJson, Loader2, Upload } from 'lucide-react';
import { bulkUploadStoriesToFirestore } from '@/lib/firestore-service';
import { parseBulkStoriesJson } from '@/lib/story-utils';
import type { ParsedBulkResult } from '@/lib/types';

interface BulkJsonUploaderProps {
  onComplete: () => Promise<void>;
}

const SAMPLE_JSON = [
  {
    title: 'Sample Story Title',
    image: 'https://example.com/cover.jpg',
    category: 'General',
    tags: ['tag1', 'tag2'],
    author: 'Wal Katha',
    excerpt: 'Short preview shown on the story card.',
    content: 'Opening text of the story.',
    branches: [
      {
        title: 'Part 1',
        content: 'First branch text of the story.',
      },
      {
        title: 'Part 2',
        content: 'Second branch text of the story.',
      },
    ],
  },
];

export default function BulkJsonUploader({ onComplete }: BulkJsonUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedBulkResult | null>(null);
  const [createMissingCategories, setCreateMissingCategories] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<{
    stage: string;
    uploaded: number;
    total: number;
    currentBatch: number;
    totalBatches: number;
  } | null>(null);
  const [resultMessage, setResultMessage] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFile = async (file: File) => {
    setResultMessage(null);
    setUploadError(null);
    setProgress(null);
    setFileName(file.name);

    try {
      const text = await file.text();
      const res = parseBulkStoriesJson(text);
      setParsed(res);
    } catch {
      setUploadError('Unable to read the selected file.');
      setParsed(null);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const handleUpload = async () => {
    if (!parsed || parsed.stories.length === 0 || uploading) return;
    setUploading(true);
    setUploadError(null);
    setResultMessage(null);

    try {
      const summary = await bulkUploadStoriesToFirestore({
        stories: parsed.stories,
        categories: parsed.categories,
        tags: parsed.tags,
        createMissingCategories,
        onProgress: (p) => setProgress(p),
      });
      setResultMessage(
        `Uploaded ${summary.uploadedStories} individual stories to Firestore${
          summary.createdCategories > 0
            ? ` and created ${summary.createdCategories} new categories`
            : ''
        }.`
      );
      setParsed(null);
      setFileName(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      await onComplete();
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? `Bulk upload failed: ${err.message}`
          : 'Bulk upload failed. Check your connection and Firestore permissions.'
      );
    } finally {
      setUploading(false);
    }
  };

  const downloadSample = () => {
    const blob = new Blob([JSON.stringify(SAMPLE_JSON, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'walakatha-stories-template.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const pct =
    progress && progress.total > 0
      ? Math.min(100, Math.round((progress.uploaded / progress.total) * 100))
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-white">Bulk JSON Story Upload</h2>
          <p className="text-sm text-slate-300">
            Upload a JSON file containing 600+ stories (with title, image, content, and story branches).
            Each entry is saved as an individual Firestore document using chunked batch writes.
          </p>
        </div>

        <button
          type="button"
          onClick={downloadSample}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#13254a] hover:bg-[#1b3466] text-xs font-medium text-white whitespace-nowrap transition-colors"
        >
          <Download className="w-4 h-4" />
          Download Sample JSON
        </button>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        className="border border-dashed border-[#294885] rounded-xl bg-[#0b1830] p-8 text-center space-y-4"
      >
        <FileJson className="w-9 h-9 text-sky-400 mx-auto" />
        <div className="space-y-1">
          <p className="text-sm font-medium text-white">
            {fileName ? `Selected: ${fileName}` : 'Drop your stories JSON file here'}
          </p>
          <p className="text-xs text-slate-400">
            Supports root arrays or &#123; &quot;stories&quot;: [...] &#125; with branches, parts, or chapters.
          </p>
        </div>
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="sr-only"
            id="bulk-json-file"
          />
          <label
            htmlFor="bulk-json-file"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#162b54] hover:bg-[#1f3b73] text-sm font-medium text-white cursor-pointer transition-colors"
          >
            <Upload className="w-4 h-4" />
            Choose JSON File
          </label>
        </div>
      </div>

      {uploadError && (
        <div role="alert" className="p-4 rounded-lg bg-rose-950/60 border border-rose-500/40 text-sm text-rose-200">
          {uploadError}
        </div>
      )}

      {resultMessage && (
        <div className="p-4 rounded-lg bg-emerald-950/50 border border-emerald-500/40 text-sm text-emerald-200 flex items-center gap-2.5">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>{resultMessage}</span>
        </div>
      )}

      {/* Parsed Summary & Upload Action */}
      {parsed && (
        <div className="bg-[#0e1c38] border border-[#1a2f59] rounded-xl p-5 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
            <div className="p-3 rounded-lg bg-[#081226]">
              <p className="text-xl font-semibold text-white tabular-nums">{parsed.stories.length}</p>
              <p className="text-xs text-slate-400 mt-0.5">Valid Stories</p>
            </div>
            <div className="p-3 rounded-lg bg-[#081226]">
              <p className="text-xl font-semibold text-white tabular-nums">{parsed.categories.length}</p>
              <p className="text-xs text-slate-400 mt-0.5">Categories</p>
            </div>
            <div className="p-3 rounded-lg bg-[#081226]">
              <p className="text-xl font-semibold text-white tabular-nums">{parsed.tags.length}</p>
              <p className="text-xs text-slate-400 mt-0.5">Unique Tags</p>
            </div>
            <div className="p-3 rounded-lg bg-[#081226]">
              <p className="text-xl font-semibold text-white tabular-nums">{parsed.skipped}</p>
              <p className="text-xs text-slate-400 mt-0.5">Skipped</p>
            </div>
          </div>

          {parsed.errors.length > 0 && (
            <div className="p-3.5 rounded-lg bg-amber-950/40 border border-amber-500/30 text-xs text-amber-200 space-y-1">
              {parsed.errors.map((err, i) => (
                <p key={i}>{err}</p>
              ))}
            </div>
          )}

          {parsed.stories.length > 0 && (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-200">
                  <thead className="border-b border-[#192f59] text-slate-400">
                    <tr>
                      <th className="py-2 pr-4 font-medium">Preview Title</th>
                      <th className="py-2 pr-4 font-medium">Category</th>
                      <th className="py-2 pr-4 font-medium">Branches</th>
                      <th className="py-2 font-medium">Image</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#15284c]">
                    {parsed.stories.slice(0, 8).map((s, idx) => (
                      <tr key={idx}>
                        <td className="py-2.5 pr-4 font-medium text-white max-w-[260px] truncate">
                          {s.title}
                        </td>
                        <td className="py-2.5 pr-4 text-slate-300">{s.category}</td>
                        <td className="py-2.5 pr-4 tabular-nums">{s.branches.length}</td>
                        <td className="py-2.5 text-slate-400">{s.image ? 'Yes' : 'No'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {parsed.stories.length > 8 && (
                  <p className="text-xs text-slate-400 mt-2">
                    Showing first 8 of {parsed.stories.length} stories.
                  </p>
                )}
              </div>

              <label className="inline-flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={createMissingCategories}
                  onChange={(e) => setCreateMissingCategories(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#2563eb]"
                />
                <span>Automatically create missing categories in Firestore</span>
              </label>

              {progress && uploading && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-300 tabular-nums">
                    <span>
                      Stage: {progress.stage} (Batch {progress.currentBatch} of {progress.totalBatches})
                    </span>
                    <span>
                      {progress.uploaded} / {progress.total} ({pct}%)
                    </span>
                  </div>
                  <progress
                    value={pct}
                    max={100}
                    aria-label="Bulk story upload progress"
                    className="w-full h-2 rounded-full overflow-hidden accent-[#2563eb] bg-[#081226]"
                  />
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleUpload}
                  disabled={uploading}
                  className="px-5 py-2.5 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] text-sm font-medium text-white disabled:opacity-60 inline-flex items-center gap-2 transition-colors"
                >
                  {uploading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {uploading
                      ? 'Uploading to Firestore...'
                      : `Upload ${parsed.stories.length} Stories to Firestore`}
                  </span>
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
