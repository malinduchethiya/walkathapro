'use client';

import React, { useState } from 'react';
import { Loader2, Plus, Trash2, X } from 'lucide-react';
import { DEFAULT_AUTHOR, normalizeTags, sanitizeImageUrl, toSafeSlug } from '@/lib/story-utils';
import type { Category, Story, StoryBranch, StoryInput } from '@/lib/types';

interface StoryEditorModalProps {
  story: Story | null;
  categories: Category[];
  onClose: () => void;
  onSave: (input: StoryInput, existingId?: string, existingPublishedAt?: number) => Promise<void>;
}

export default function StoryEditorModal({
  story,
  categories,
  onClose,
  onSave,
}: StoryEditorModalProps) {
  const [title, setTitle] = useState(story?.title || '');
  const [categoryId, setCategoryId] = useState(
    story?.categoryId || categories[0]?.id || 'general'
  );
  const [customCategoryName, setCustomCategoryName] = useState(
    story?.category || categories[0]?.name || 'General'
  );
  const [image, setImage] = useState(story?.image || '');
  const [excerpt, setExcerpt] = useState(story?.excerpt || '');
  const [content, setContent] = useState(story?.content || '');
  const [tagsInput, setTagsInput] = useState((story?.tags || []).join(', '));
  const [author, setAuthor] = useState(story?.author || DEFAULT_AUTHOR);
  const [views, setViews] = useState(String(story?.views ?? 0));
  const [published, setPublished] = useState(story ? story.published : true);
  const [branches, setBranches] = useState<StoryBranch[]>(story?.branches || []);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCategoryChange = (nextId: string) => {
    setCategoryId(nextId);
    const found = categories.find((c) => c.id === nextId);
    if (found) {
      setCustomCategoryName(found.name);
    }
  };

  const addBranch = () => {
    setBranches((prev) => [
      ...prev,
      { title: `Part ${prev.length + 1}`, content: '', image: '' },
    ]);
  };

  const updateBranch = (idx: number, field: keyof StoryBranch, value: string) => {
    setBranches((prev) =>
      prev.map((b, i) => (i === idx ? { ...b, [field]: value } : b))
    );
  };

  const removeBranch = (idx: number) => {
    setBranches((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Story title is required.');
      return;
    }

    const cleanBranches = branches
      .map((b, idx) => ({
        title: b.title.trim() || `Part ${idx + 1}`,
        content: b.content.trim(),
        ...(b.image?.trim() ? { image: sanitizeImageUrl(b.image) } : {}),
      }))
      .filter((b) => b.content.length > 0 || Boolean(b.image));

    if (!content.trim() && cleanBranches.length === 0) {
      setError('Please enter story content or add at least one story branch.');
      return;
    }

    if (image.trim() && !sanitizeImageUrl(image)) {
      setError('Cover image URL must start with http:// or https://.');
      return;
    }

    const selectedCat = categories.find((c) => c.id === categoryId);
    const resolvedCategoryName = selectedCat?.name || customCategoryName.trim() || 'General';
    const resolvedCategoryId = selectedCat?.id || toSafeSlug(resolvedCategoryName, 'cat');

    setSaving(true);
    try {
      await onSave(
        {
          title: cleanTitle,
          excerpt: excerpt.trim(),
          content: content.trim(),
          image: sanitizeImageUrl(image),
          category: resolvedCategoryName,
          categoryId: resolvedCategoryId,
          tags: normalizeTags(tagsInput, 20),
          branches: cleanBranches,
          author: author.trim() || DEFAULT_AUTHOR,
          views: Math.max(0, Number.parseInt(views, 10) || 0),
          published,
        },
        story?.id,
        story?.publishedAt
      );
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to save story to Firestore.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#030712]/80 flex items-start justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={story ? 'Edit story' : 'New story'}
    >
      <div className="my-6 w-full max-w-3xl bg-[#0e1c38] border border-[#1d3461] rounded-xl text-white overflow-hidden">
        <div className="px-6 py-4 border-b border-[#192f59] flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">
            {story ? 'Edit Story' : 'Upload New Story'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-[#152a54]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div role="alert" className="p-3 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="story-title" className="block text-xs font-medium text-slate-200 mb-1.5">
                Title *
              </label>
              <input
                id="story-title"
                type="text"
                maxLength={200}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter story title"
                required
                className="w-full h-11 px-3.5 rounded-lg bg-[#081226] border border-[#1d3461] text-sm text-white focus:outline-none focus:border-sky-400"
              />
            </div>

            <div>
              <label htmlFor="story-category" className="block text-xs font-medium text-slate-200 mb-1.5">
                Category
              </label>
              {categories.length > 0 ? (
                <select
                  id="story-category"
                  value={categoryId}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg bg-[#081226] border border-[#1d3461] text-sm text-white focus:outline-none focus:border-sky-400"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="story-category"
                  type="text"
                  maxLength={80}
                  value={customCategoryName}
                  onChange={(e) => {
                    setCustomCategoryName(e.target.value);
                    setCategoryId(toSafeSlug(e.target.value, 'cat'));
                  }}
                  placeholder="Category name"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#081226] border border-[#1d3461] text-sm text-white focus:outline-none focus:border-sky-400"
                />
              )}
            </div>

            <div>
              <label htmlFor="story-image" className="block text-xs font-medium text-slate-200 mb-1.5">
                Cover Image URL (optional)
              </label>
              <input
                id="story-image"
                type="url"
                maxLength={1000}
                value={image}
                onChange={(e) => setImage(e.target.value)}
                placeholder="https://..."
                className="w-full h-11 px-3.5 rounded-lg bg-[#081226] border border-[#1d3461] text-sm text-white focus:outline-none focus:border-sky-400"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="story-excerpt" className="block text-xs font-medium text-slate-200 mb-1.5">
                Short Excerpt (auto-generated if left blank)
              </label>
              <input
                id="story-excerpt"
                type="text"
                maxLength={600}
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                placeholder="Short summary displayed on the card"
                className="w-full h-11 px-3.5 rounded-lg bg-[#081226] border border-[#1d3461] text-sm text-white focus:outline-none focus:border-sky-400"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="story-content" className="block text-xs font-medium text-slate-200 mb-1.5">
                Main Story Content
              </label>
              <textarea
                id="story-content"
                rows={6}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write story text here (or use story branches below)"
                className="w-full p-3.5 rounded-lg bg-[#081226] border border-[#1d3461] text-sm text-white focus:outline-none focus:border-sky-400"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="story-tags" className="block text-xs font-medium text-slate-200 mb-1.5">
                Tags (comma separated)
              </label>
              <input
                id="story-tags"
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="tag1, tag2, tag3"
                className="w-full h-11 px-3.5 rounded-lg bg-[#081226] border border-[#1d3461] text-sm text-white focus:outline-none focus:border-sky-400"
              />
            </div>

            <div>
              <label htmlFor="story-author" className="block text-xs font-medium text-slate-200 mb-1.5">
                Author Name
              </label>
              <input
                id="story-author"
                type="text"
                maxLength={80}
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg bg-[#081226] border border-[#1d3461] text-sm text-white focus:outline-none focus:border-sky-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="story-views" className="block text-xs font-medium text-slate-200 mb-1.5">
                  Views
                </label>
                <input
                  id="story-views"
                  type="number"
                  min={0}
                  value={views}
                  onChange={(e) => setViews(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg bg-[#081226] border border-[#1d3461] text-sm text-white tabular-nums focus:outline-none focus:border-sky-400"
                />
              </div>

              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2.5 cursor-pointer text-sm text-slate-200">
                  <input
                    type="checkbox"
                    checked={published}
                    onChange={(e) => setPublished(e.target.checked)}
                    className="w-4 h-4 rounded border-[#1d3461] bg-[#081226] accent-[#2563eb]"
                  />
                  <span>Published</span>
                </label>
              </div>
            </div>
          </div>

          {/* Story Branches / Parts */}
          <div className="pt-4 border-t border-[#192f59] space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white">Story Branches / Parts</h3>
                <p className="text-xs text-slate-400">
                  Optional multi-part chapters or story branches.
                </p>
              </div>
              <button
                type="button"
                onClick={addBranch}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#162b54] hover:bg-[#1e3a70] text-xs font-medium text-white transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Branch
              </button>
            </div>

            {branches.map((branch, idx) => (
              <div
                key={idx}
                className="p-4 rounded-lg bg-[#081226] border border-[#1a2f59] space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={branch.title}
                    onChange={(e) => updateBranch(idx, 'title', e.target.value)}
                    placeholder={`Part ${idx + 1}`}
                    aria-label={`Branch ${idx + 1} title`}
                    className="flex-1 h-9 px-3 rounded-md bg-[#0e1c38] border border-[#1d3461] text-sm text-white focus:outline-none focus:border-sky-400"
                  />
                  <button
                    type="button"
                    onClick={() => removeBranch(idx)}
                    aria-label={`Remove branch ${idx + 1}`}
                    className="h-9 w-9 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-rose-400 hover:bg-[#152a54]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <input
                  type="url"
                  value={branch.image || ''}
                  onChange={(e) => updateBranch(idx, 'image', e.target.value)}
                  placeholder="Optional branch image URL (https://...)"
                  aria-label={`Branch ${idx + 1} image URL`}
                  className="w-full h-9 px-3 rounded-md bg-[#0e1c38] border border-[#1d3461] text-xs text-white focus:outline-none focus:border-sky-400"
                />

                <textarea
                  rows={3}
                  value={branch.content}
                  onChange={(e) => updateBranch(idx, 'content', e.target.value)}
                  placeholder="Branch story content..."
                  aria-label={`Branch ${idx + 1} content`}
                  className="w-full p-3 rounded-md bg-[#0e1c38] border border-[#1d3461] text-sm text-white focus:outline-none focus:border-sky-400"
                />
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[#192f59] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg bg-[#13254a] hover:bg-[#1a3366] text-sm font-medium text-slate-200 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] text-sm font-medium text-white disabled:opacity-60 inline-flex items-center gap-2 transition-colors"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{story ? 'Save Changes' : 'Publish Story'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
