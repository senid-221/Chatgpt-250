'use client';

import React, { useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { CustomGPT } from '@/lib/types';
import { createId } from '@/lib/chat-utils';

interface ExploreGptsModalProps {
  isOpen: boolean;
  gpts: CustomGPT[];
  onClose: () => void;
  onSelectGpt: (gptId: string) => void;
  onCreateGpt: (gpt: CustomGPT) => void;
}

const CATEGORIES = ['All', 'Programming', 'Writing', 'Research', 'Productivity', 'Lifestyle', 'Custom'] as const;

export default function ExploreGptsModal({
  isOpen,
  gpts,
  onClose,
  onSelectGpt,
  onCreateGpt,
}: ExploreGptsModalProps) {
  const [tab, setTab] = useState<'explore' | 'create'>('explore');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');

  // Builder fields
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [starter, setStarter] = useState('');
  const [accentColor, setAccentColor] = useState('#10A37F');

  if (!isOpen) return null;

  const filtered = gpts.filter((g) => {
    const matchesCat = category === 'All' || g.category === category;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      g.name.toLowerCase().includes(q) ||
      g.tagline.toLowerCase().includes(q) ||
      g.description.toLowerCase().includes(q);
    return matchesCat && matchesQuery;
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !instructions.trim()) return;
    const newGpt: CustomGPT = {
      id: createId('gpt'),
      name: name.trim(),
      tagline: tagline.trim() || 'Custom personal assistant',
      description: description.trim() || tagline.trim() || 'User-configured custom GPT.',
      category: 'Custom',
      author: 'You',
      systemPrompt: instructions.trim(),
      starterPrompts: starter.trim() ? [starter.trim()] : ['How can you help me today?'],
      accentColor,
      isUserCreated: true,
    };
    onCreateGpt(newGpt);
    setName('');
    setTagline('');
    setDescription('');
    setInstructions('');
    setStarter('');
    setTab('explore');
    onSelectGpt(newGpt.id);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Explore GPTs"
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[85vh] rounded-2xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-white dark:bg-[#212121] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EBEBEB] dark:border-[#2F2F2F]">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-semibold text-[#0D0D0D] dark:text-white">GPTs</h2>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F4F4F4] dark:bg-[#2A2A2A]">
              <button
                type="button"
                onClick={() => setTab('explore')}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                  tab === 'explore'
                    ? 'bg-white dark:bg-[#3A3A3A] text-[#0D0D0D] dark:text-white shadow-xs'
                    : 'text-[#5D5D5D] dark:text-[#B4B4B4]'
                }`}
              >
                Explore
              </button>
              <button
                type="button"
                onClick={() => setTab('create')}
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                  tab === 'create'
                    ? 'bg-white dark:bg-[#3A3A3A] text-[#0D0D0D] dark:text-white shadow-xs'
                    : 'text-[#5D5D5D] dark:text-[#B4B4B4]'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create a GPT</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F]"
            aria-label="Close GPTs modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        {tab === 'explore' ? (
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {/* Search & Categories */}
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-[#737373] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search GPTs by name or capability..."
                  aria-label="Search GPTs"
                  className="w-full rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#F9F9F9] dark:bg-[#2A2A2A] pl-10 pr-4 py-2.5 text-sm text-[#0D0D0D] dark:text-white placeholder:text-[#737373] focus:outline-none focus:border-[#0D0D0D] dark:focus:border-white"
                />
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      category === cat
                        ? 'bg-[#0D0D0D] text-white dark:bg-white dark:text-[#0D0D0D]'
                        : 'bg-[#F4F4F4] dark:bg-[#2A2A2A] text-[#5D5D5D] dark:text-[#B4B4B4] hover:text-[#0D0D0D] dark:hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filtered.map((gpt) => (
                <button
                  key={gpt.id}
                  type="button"
                  onClick={() => {
                    onSelectGpt(gpt.id);
                    onClose();
                  }}
                  className="flex items-start gap-3.5 p-4 rounded-2xl border border-[#EBEBEB] dark:border-[#353535] bg-[#FAFAFA] dark:bg-[#262626] hover:border-[#BDBDBD] dark:hover:border-[#525252] text-left transition-colors"
                >
                  <div
                    className="w-11 h-11 rounded-full flex items-center justify-center text-base font-semibold text-white shrink-0"
                    style={{ backgroundColor: gpt.accentColor }}
                  >
                    {gpt.name.slice(0, 1)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#0D0D0D] dark:text-white truncate">
                      {gpt.name}
                    </div>
                    <div className="text-xs text-[#5D5D5D] dark:text-[#B4B4B4] mt-0.5 line-clamp-2">
                      {gpt.description}
                    </div>
                    <div className="text-[11px] text-[#8E8E8E] dark:text-[#7A7A7A] mt-2">
                      By {gpt.author} · {gpt.category}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreate} className="flex-1 overflow-y-auto p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#5D5D5D] dark:text-[#B4B4B4] mb-1">
                  Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. API Security Reviewer"
                  className="w-full rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#F9F9F9] dark:bg-[#2A2A2A] px-3 py-2 text-sm text-[#0D0D0D] dark:text-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5D5D5D] dark:text-[#B4B4B4] mb-1">
                  Accent color
                </label>
                <div className="flex items-center gap-2 pt-1">
                  {['#10A37F', '#2563EB', '#7C3AED', '#D97706', '#DC2626'].map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setAccentColor(color)}
                      aria-label={`Select color ${color}`}
                      className={`w-7 h-7 rounded-full border-2 ${
                        accentColor === color ? 'border-[#0D0D0D] dark:border-white' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5D5D5D] dark:text-[#B4B4B4] mb-1">
                Tagline
              </label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="Short one-line summary"
                className="w-full rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#F9F9F9] dark:bg-[#2A2A2A] px-3 py-2 text-sm text-[#0D0D0D] dark:text-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5D5D5D] dark:text-[#B4B4B4] mb-1">
                Instructions (System Prompt) *
              </label>
              <textarea
                required
                rows={4}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Describe how this GPT should behave, what format it should use, and any constraints..."
                className="w-full rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#F9F9F9] dark:bg-[#2A2A2A] px-3 py-2 text-sm text-[#0D0D0D] dark:text-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5D5D5D] dark:text-[#B4B4B4] mb-1">
                Conversation starter
              </label>
              <input
                type="text"
                value={starter}
                onChange={(e) => setStarter(e.target.value)}
                placeholder="Optional starter prompt shown on new chat"
                className="w-full rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#F9F9F9] dark:bg-[#2A2A2A] px-3 py-2 text-sm text-[#0D0D0D] dark:text-white focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTab('explore')}
                className="px-4 py-2 rounded-xl text-sm font-medium border border-[#E5E5E5] dark:border-[#3A3A3A] text-[#0D0D0D] dark:text-[#ECECEC]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-sm font-medium bg-[#0D0D0D] text-white dark:bg-white dark:text-[#0D0D0D]"
              >
                Create & Start Chat
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
