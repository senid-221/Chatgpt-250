'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';
import { Project } from '@/lib/types';
import { createId } from '@/lib/chat-utils';

interface ProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateProject: (project: Project) => void;
}

const PROJECT_COLORS = ['#10A37F', '#2563EB', '#7C3AED', '#D97706', '#DC2626', '#0F766E'];

export default function ProjectModal({ isOpen, onClose, onCreateProject }: ProjectModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [color, setColor] = useState(PROJECT_COLORS[0]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreateProject({
      id: createId('proj'),
      name: name.trim(),
      description: description.trim(),
      instructions: instructions.trim(),
      color,
      createdAt: Date.now(),
    });
    setName('');
    setDescription('');
    setInstructions('');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Create project"
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-white dark:bg-[#212121] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EBEBEB] dark:border-[#2F2F2F]">
          <h2 className="text-base font-semibold text-[#0D0D0D] dark:text-white">
            Create project
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F]"
            aria-label="Close project modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#5D5D5D] dark:text-[#B4B4B4] mb-1">
              Project name *
            </label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Q1 Roadmap, Mobile Redesign"
              className="w-full rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#F9F9F9] dark:bg-[#2A2A2A] px-3 py-2 text-sm text-[#0D0D0D] dark:text-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5D5D5D] dark:text-[#B4B4B4] mb-1">
              Color
            </label>
            <div className="flex items-center gap-2">
              {PROJECT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={`Project color ${c}`}
                  className={`w-6 h-6 rounded-full border-2 ${
                    color === c ? 'border-[#0D0D0D] dark:border-white' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5D5D5D] dark:text-[#B4B4B4] mb-1">
              Project instructions
            </label>
            <textarea
              rows={3}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Shared context or guidelines for all chats in this project..."
              className="w-full rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#F9F9F9] dark:bg-[#2A2A2A] px-3 py-2 text-sm text-[#0D0D0D] dark:text-white focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] text-xs font-medium text-[#0D0D0D] dark:text-[#ECECEC]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#0D0D0D] text-white dark:bg-white dark:text-[#0D0D0D] text-xs font-medium"
            >
              Create project
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
