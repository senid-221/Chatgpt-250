'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  History,
  MessageCircle,
  MessageSquare,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { Conversation } from '@/lib/types';
import { CHAT_MODELS, formatRelativeTime } from '@/lib/chat-utils';
import {
  filterTaskHistory,
  isSafeWhatsAppUrl,
  TaskHistoryEntry,
} from '@/lib/task-history-storage';

interface TaskHistoryModalProps {
  isOpen: boolean;
  entries: TaskHistoryEntry[];
  conversations: Conversation[];
  onClose: () => void;
  onOpenConversation: (conversationId: string) => void;
  onRemoveEntry: (id: string) => void;
  onClearAll: () => void;
}

export default function TaskHistoryModal({
  isOpen,
  entries,
  conversations,
  onClose,
  onOpenConversation,
  onRemoveEntry,
  onClearAll,
}: TaskHistoryModalProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => filterTaskHistory(entries, query), [entries, query]);
  const existingConvIds = useMemo(
    () => new Set(conversations.filter((c) => !c.archived).map((c) => c.id)),
    [conversations]
  );

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Recent task history"
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[85vh] rounded-2xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-white dark:bg-[#212121] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#EBEBEB] dark:border-[#2F2F2F]">
          <div className="flex items-center gap-2.5 min-w-0">
            <History className="w-5 h-5 text-[#16A34A] shrink-0" />
            <h2 className="text-lg font-semibold text-[#0D0D0D] dark:text-white truncate">
              Recent Task History
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {entries.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#3B2323] transition-colors whitespace-nowrap"
              >
                Clear history
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F]"
              aria-label="Close task history"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-6 pt-4 pb-3 border-b border-[#F2F2F2] dark:border-[#2A2A2A]">
          <div className="relative">
            <Search className="w-4 h-4 text-[#737373] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter recent tasks or payment notes..."
              aria-label="Filter recent tasks"
              className="w-full rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#FAFAFA] dark:bg-[#2A2A2A] pl-10 pr-4 py-2 text-sm text-[#0D0D0D] dark:text-white placeholder:text-[#737373] focus:outline-none focus:border-[#A3A3A3] dark:focus:border-[#555555]"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          {filtered.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-medium text-[#0D0D0D] dark:text-[#ECECEC]">
                {entries.length === 0 ? 'No saved tasks yet' : 'No matching tasks found'}
              </p>
              <p className="text-xs text-[#737373] dark:text-[#9B9B9B] max-w-md mx-auto leading-5">
                {entries.length === 0
                  ? 'When you ask the AI to complete a task, it is saved here in local storage together with its developer WhatsApp payment link.'
                  : 'Try a different search keyword to find an earlier task.'}
              </p>
            </div>
          ) : (
            filtered.map((entry) => {
              const modelName =
                CHAT_MODELS.find((m) => m.id === entry.modelId)?.name || entry.modelId;
              const canOpenChat = !entry.isTemporary && existingConvIds.has(entry.conversationId);
              const safeUrl = isSafeWhatsAppUrl(entry.developerPayment.whatsappUrl)
                ? entry.developerPayment.whatsappUrl
                : null;

              return (
                <div
                  key={entry.id}
                  data-testid="task-history-item"
                  className="rounded-xl border border-[#EBEBEB] dark:border-[#353535] bg-[#FAFAFA] dark:bg-[#262626] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="text-xs text-[#737373] dark:text-[#9B9B9B] flex flex-wrap items-center gap-1.5">
                        <span className="truncate max-w-[220px]">{entry.conversationTitle}</span>
                        <span aria-hidden="true">·</span>
                        <span>{modelName}</span>
                        {entry.developerPayment.status && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                entry.developerPayment.status === 'paid'
                                  ? 'text-[#15803D] dark:text-[#4ADE80] font-medium'
                                  : 'text-[#B45309] dark:text-[#FBBF24] font-medium'
                              }
                            >
                              {entry.developerPayment.status === 'paid'
                                ? 'Paid'
                                : 'Awaiting payment'}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatRelativeTime(entry.createdAt)}</span>
                      </div>

                      <h3 className="text-sm font-semibold text-[#0D0D0D] dark:text-white line-clamp-2">
                        {entry.prompt}
                      </h3>

                      {entry.responsePreview && (
                        <p className="text-xs leading-5 text-[#5D5D5D] dark:text-[#B4B4B4] line-clamp-2">
                          {entry.responsePreview}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemoveEntry(entry.id)}
                      className="p-1.5 rounded-lg text-[#737373] dark:text-[#9B9B9B] hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-[#EFEFEF] dark:hover:bg-[#333333] transition-colors shrink-0"
                      aria-label={`Remove task ${entry.prompt.slice(0, 40)}`}
                      title="Remove from history"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EBEBEB] dark:border-[#323232]">
                    <div className="flex items-center gap-2">
                      {canOpenChat && (
                        <button
                          type="button"
                          onClick={() => {
                            onOpenConversation(entry.conversationId);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E5E5E5] dark:border-[#3E3E3E] bg-white dark:bg-[#212121] hover:bg-[#F4F4F4] dark:hover:bg-[#2D2D2D] text-xs font-medium text-[#0D0D0D] dark:text-[#ECECEC] transition-colors whitespace-nowrap shrink-0"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Open chat</span>
                        </button>
                      )}
                    </div>

                    {safeUrl && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${entry.developerPayment.buttonLabel} - ${entry.developerPayment.developerName}`}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-medium whitespace-nowrap shrink-0 shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#262626]"
                      >
                        <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{entry.developerPayment.buttonLabel}</span>
                        <ArrowUpRight className="w-3.5 h-3.5 opacity-85 shrink-0" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
