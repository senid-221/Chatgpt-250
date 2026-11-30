'use client';

import React from 'react';
import { FileCode2, Image as ImageIcon, X } from 'lucide-react';
import { Conversation } from '@/lib/types';
import { formatRelativeTime } from '@/lib/chat-utils';

interface LibraryModalProps {
  isOpen: boolean;
  conversations: Conversation[];
  onClose: () => void;
  onOpenArtifactInChat: (conversationId: string, artifactId: string) => void;
  onOpenConversation: (conversationId: string) => void;
}

export default function LibraryModal({
  isOpen,
  conversations,
  onClose,
  onOpenArtifactInChat,
  onOpenConversation,
}: LibraryModalProps) {
  if (!isOpen) return null;

  const artifacts: {
    conversationId: string;
    conversationTitle: string;
    artifactId: string;
    title: string;
    language: string;
    updatedAt: number;
  }[] = [];

  const images: {
    conversationId: string;
    conversationTitle: string;
    name: string;
    dataUrl: string;
    createdAt: number;
  }[] = [];

  for (const conv of conversations) {
    if (conv.isTemporary || conv.archived) continue;
    for (const art of Object.values(conv.artifacts)) {
      artifacts.push({
        conversationId: conv.id,
        conversationTitle: conv.title,
        artifactId: art.id,
        title: art.title,
        language: art.language,
        updatedAt: art.updatedAt,
      });
    }
    for (const node of Object.values(conv.nodes)) {
      if (node.attachments) {
        for (const att of node.attachments) {
          if (att.kind === 'image' && att.dataUrl) {
            images.push({
              conversationId: conv.id,
              conversationTitle: conv.title,
              name: att.name,
              dataUrl: att.dataUrl,
              createdAt: node.createdAt,
            });
          }
        }
      }
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Library"
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[85vh] rounded-2xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-white dark:bg-[#212121] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EBEBEB] dark:border-[#2F2F2F]">
          <h2 className="text-lg font-semibold text-[#0D0D0D] dark:text-white">Library</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F]"
            aria-label="Close library"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Canvas Artifacts */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#0D0D0D] dark:text-white flex items-center gap-2">
              <FileCode2 className="w-4 h-4 text-[#10A37F]" />
              <span>Canvas Documents & Code ({artifacts.length})</span>
            </h3>
            {artifacts.length === 0 ? (
              <p className="text-xs text-[#737373] dark:text-[#9B9B9B]">
                Canvas files and code artifacts from your chats will appear here.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {artifacts.map((art) => (
                  <button
                    key={`${art.conversationId}_${art.artifactId}`}
                    type="button"
                    onClick={() => {
                      onOpenArtifactInChat(art.conversationId, art.artifactId);
                      onClose();
                    }}
                    className="flex items-start gap-3 p-3.5 rounded-xl border border-[#EBEBEB] dark:border-[#353535] bg-[#FAFAFA] dark:bg-[#262626] hover:border-[#BDBDBD] dark:hover:border-[#525252] text-left transition-colors"
                  >
                    <div className="w-9 h-9 rounded-lg bg-white dark:bg-[#212121] border border-[#E5E5E5] dark:border-[#3A3A3A] flex items-center justify-center shrink-0">
                      <FileCode2 className="w-4 h-4 text-[#10A37F]" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#0D0D0D] dark:text-white truncate">
                        {art.title}
                      </div>
                      <div className="text-xs text-[#737373] dark:text-[#9B9B9B] truncate">
                        {art.conversationTitle} · {art.language} · {formatRelativeTime(art.updatedAt)}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Media Images */}
          <div className="space-y-3 pt-4 border-t border-[#EBEBEB] dark:border-[#2F2F2F]">
            <h3 className="text-sm font-semibold text-[#0D0D0D] dark:text-white flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[#5D5D5D] dark:text-[#B4B4B4]" />
              <span>Images ({images.length})</span>
            </h3>
            {images.length === 0 ? (
              <p className="text-xs text-[#737373] dark:text-[#9B9B9B]">
                Images shared in conversations will appear here.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {images.map((img, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      onOpenConversation(img.conversationId);
                      onClose();
                    }}
                    className="group relative aspect-square rounded-xl overflow-hidden border border-[#EBEBEB] dark:border-[#353535] bg-[#F4F4F4] dark:bg-[#2A2A2A]"
                  >
                    <img
                      src={img.dataUrl}
                      alt={img.name}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-2 text-left">
                      <div className="text-[11px] text-white truncate">{img.conversationTitle}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
