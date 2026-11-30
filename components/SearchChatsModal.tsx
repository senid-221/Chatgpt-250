'use client';

import React, { useState } from 'react';
import { MessageSquare, Search, SquarePen, X } from 'lucide-react';
import { Conversation } from '@/lib/types';
import { formatRelativeTime, searchConversations } from '@/lib/chat-utils';

interface SearchChatsModalProps {
  isOpen: boolean;
  conversations: Conversation[];
  onClose: () => void;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
}

export default function SearchChatsModal({
  isOpen,
  conversations,
  onClose,
  onSelectConversation,
  onNewChat,
}: SearchChatsModalProps) {
  const [query, setQuery] = useState('');

  if (!isOpen) return null;

  const results = searchConversations(conversations, query);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search chats"
      className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center pt-[12vh] p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-white dark:bg-[#2F2F2F] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#EBEBEB] dark:border-[#3E3E3E]">
          <Search className="w-4 h-4 text-[#737373] dark:text-[#9B9B9B] shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search chats..."
            aria-label="Search conversations"
            className="flex-1 bg-transparent text-sm text-[#0D0D0D] dark:text-white placeholder:text-[#737373] dark:placeholder:text-[#9B9B9B] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-[#737373] hover:text-[#0D0D0D] dark:hover:text-white"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onClose();
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-[#0D0D0D] dark:text-white hover:bg-[#F4F4F4] dark:hover:bg-[#3A3A3A] text-left"
          >
            <SquarePen className="w-4 h-4 text-[#5D5D5D] dark:text-[#B4B4B4]" />
            <span>New chat</span>
          </button>

          {results.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-[#737373] dark:text-[#9B9B9B]">
              No matching conversations found.
            </div>
          ) : (
            results.map((item) => (
              <button
                key={item.conversationId}
                type="button"
                onClick={() => {
                  onSelectConversation(item.conversationId);
                  onClose();
                }}
                className="w-full flex items-start justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-[#F4F4F4] dark:hover:bg-[#3A3A3A] text-left transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <MessageSquare className="w-4 h-4 mt-0.5 text-[#737373] dark:text-[#9B9B9B] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#0D0D0D] dark:text-white truncate">
                      {item.title}
                    </div>
                    <div className="text-xs text-[#737373] dark:text-[#9B9B9B] truncate mt-0.5">
                      {item.snippet}
                    </div>
                  </div>
                </div>
                <span className="text-[11px] text-[#8E8E8E] dark:text-[#8E8E8E] shrink-0 tabular-nums">
                  {formatRelativeTime(item.updatedAt)}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
