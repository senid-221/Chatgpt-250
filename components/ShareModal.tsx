'use client';

import React, { useState } from 'react';
import { Check, Copy, Download, Link2, X } from 'lucide-react';
import { Conversation } from '@/lib/types';
import { exportConversationMarkdown, getActiveThread } from '@/lib/chat-utils';

interface ShareModalProps {
  conversation: Conversation | null;
  onClose: () => void;
}

export default function ShareModal({ conversation, onClose }: ShareModalProps) {
  const [copiedType, setCopiedType] = useState<'link' | 'md' | null>(null);

  if (!conversation) return null;

  const thread = getActiveThread(conversation);
  const previewMsgs = thread.slice(0, 4);

  const handleCopyLink = async () => {
    const shareUrl = `${window.location.origin}/?chat=${encodeURIComponent(conversation.id)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedType('link');
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // ignore
    }
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(exportConversationMarkdown(conversation));
      setCopiedType('md');
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // ignore
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(conversation, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${conversation.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'chat'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share chat"
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-white dark:bg-[#212121] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EBEBEB] dark:border-[#2F2F2F]">
          <h2 className="text-base font-semibold text-[#0D0D0D] dark:text-white">
            Share chat
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F]"
            aria-label="Close share dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="rounded-xl border border-[#EBEBEB] dark:border-[#353535] bg-[#FAFAFA] dark:bg-[#262626] p-4 max-h-52 overflow-y-auto space-y-2.5">
            <div className="text-sm font-semibold text-[#0D0D0D] dark:text-white">
              {conversation.title}
            </div>
            {previewMsgs.map((m) => (
              <div key={m.id} className="text-xs text-[#5D5D5D] dark:text-[#B4B4B4] line-clamp-2">
                <span className="font-semibold text-[#0D0D0D] dark:text-[#ECECEC]">
                  {m.role === 'user' ? 'You: ' : 'ChatGPT: '}
                </span>
                {m.content}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyMarkdown}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] text-xs font-medium text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F]"
              >
                {copiedType === 'md' ? (
                  <Check className="w-3.5 h-3.5 text-[#10A37F]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedType === 'md' ? 'Copied Markdown' : 'Copy Markdown'}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadJson}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] text-xs font-medium text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>JSON</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D0D0D] text-white dark:bg-white dark:text-[#0D0D0D] text-xs font-medium hover:opacity-90"
            >
              {copiedType === 'link' ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Link copied</span>
                </>
              ) : (
                <>
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Copy link</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
