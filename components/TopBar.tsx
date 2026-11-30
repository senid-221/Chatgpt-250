'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  FileCode2,
  KeyRound,
  MessageSquareDashed,
  PanelLeftOpen,
  Share,
  ShieldCheck,
  SquarePen,
} from 'lucide-react';
import { CHAT_MODELS } from '@/lib/chat-utils';
import { AuthenticatedSubscriber, CustomGPT, ModelId, Project } from '@/lib/types';

interface TopBarProps {
  sidebarOpen: boolean;
  onOpenSidebar: () => void;
  onNewChat: () => void;
  selectedModel: ModelId;
  onSelectModel: (modelId: ModelId) => void;
  isTemporary: boolean;
  onToggleTemporary: () => void;
  hasMessages: boolean;
  onOpenShare: () => void;
  hasArtifact: boolean;
  canvasOpen: boolean;
  onToggleCanvas: () => void;
  activeGpt: CustomGPT | null;
  activeProject: Project | null;
  subscriber: AuthenticatedSubscriber | null;
  onOpenSubscriberAuth: () => void;
}

export default function TopBar({
  sidebarOpen,
  onOpenSidebar,
  onNewChat,
  selectedModel,
  onSelectModel,
  isTemporary,
  onToggleTemporary,
  hasMessages,
  onOpenShare,
  hasArtifact,
  canvasOpen,
  onToggleCanvas,
  activeGpt,
  activeProject,
  subscriber,
  onOpenSubscriberAuth,
}: TopBarProps) {
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setModelMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const currentModel = CHAT_MODELS.find((m) => m.id === selectedModel) || CHAT_MODELS[0];

  return (
    <header className="h-14 px-3 md:px-4 flex items-center justify-between gap-4 shrink-0 bg-white dark:bg-[#212121]">
      {/* Left Zone: Sidebar toggle + New chat + Model selector */}
      <div className="flex items-center gap-1.5 min-w-0">
        {!sidebarOpen && (
          <>
            <button
              type="button"
              onClick={onOpenSidebar}
              className="p-2 rounded-lg text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] hover:text-[#0D0D0D] dark:hover:text-white transition-colors"
              aria-label="Open sidebar"
              title="Open sidebar"
            >
              <PanelLeftOpen className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onNewChat}
              className="p-2 rounded-lg text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] hover:text-[#0D0D0D] dark:hover:text-white transition-colors"
              aria-label="New chat"
              title="New chat"
            >
              <SquarePen className="w-5 h-5" />
            </button>
          </>
        )}

        {/* Model Selector Dropdown */}
        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setModelMenuOpen((v) => !v)}
            aria-expanded={modelMenuOpen}
            aria-label={`Select model, current ${currentModel.name}`}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[17px] font-semibold text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] transition-colors whitespace-nowrap"
          >
            <span>{activeGpt ? activeGpt.name : 'Hoziana'}</span>
            <span className="text-sm font-medium text-[#737373] dark:text-[#9B9B9B]">
              {currentModel.id === 'gpt-4o' ? '4o' : currentModel.shortName}
            </span>
            <ChevronDown className="w-4 h-4 text-[#737373] dark:text-[#9B9B9B]" />
          </button>

          {modelMenuOpen && (
            <div
              role="menu"
              className="absolute left-0 top-11 z-50 w-80 rounded-2xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-white dark:bg-[#2F2F2F] shadow-xl p-2 text-left"
            >
              <div className="px-2.5 py-1.5 text-xs font-medium text-[#737373] dark:text-[#9B9B9B]">
                Model
              </div>
              <div className="space-y-1">
                {CHAT_MODELS.map((model) => {
                  const selected = model.id === selectedModel;
                  return (
                    <button
                      key={model.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onSelectModel(model.id);
                        setModelMenuOpen(false);
                      }}
                      className={`w-full flex items-start justify-between gap-3 px-3 py-2.5 rounded-xl transition-colors text-left ${
                        selected
                          ? 'bg-[#F4F4F4] dark:bg-[#3A3A3A]'
                          : 'hover:bg-[#F7F7F7] dark:hover:bg-[#363636]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[#0D0D0D] dark:text-white">
                            {model.name}
                          </span>
                          {model.badge && (
                            <span className="text-[11px] font-medium text-[#5D5D5D] dark:text-[#B4B4B4]">
                              · {model.badge}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#5D5D5D] dark:text-[#B4B4B4] mt-0.5">
                          {model.tagline}
                        </div>
                      </div>
                      {selected && (
                        <Check className="w-4 h-4 text-[#0D0D0D] dark:text-white shrink-0 mt-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {activeProject && (
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-[#5D5D5D] dark:text-[#B4B4B4] truncate max-w-[160px]">
            <span aria-hidden="true">/</span>
            <span className="truncate">{activeProject.name}</span>
          </span>
        )}
      </div>

      {/* Right Zone: Canvas toggle, Share, Temporary Chat */}
      <div className="flex items-center gap-2 shrink-0">
        {hasArtifact && (
          <button
            type="button"
            onClick={onToggleCanvas}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-medium border transition-colors whitespace-nowrap ${
              canvasOpen
                ? 'border-[#0D0D0D] dark:border-white bg-[#0D0D0D] text-white dark:bg-white dark:text-[#0D0D0D]'
                : 'border-[#E5E5E5] dark:border-[#3A3A3A] text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F]'
            }`}
            aria-label={canvasOpen ? 'Close Canvas' : 'Open Canvas'}
          >
            <FileCode2 className="w-4 h-4" />
            <span className="hidden sm:inline">Canvas</span>
          </button>
        )}

        {hasMessages && !isTemporary && (
          <button
            type="button"
            onClick={onOpenShare}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-medium border border-[#E5E5E5] dark:border-[#3A3A3A] text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] transition-colors whitespace-nowrap"
            aria-label="Share chat"
          >
            <Share className="w-4 h-4" />
            <span className="hidden sm:inline">Share</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenSubscriberAuth}
          data-testid="topbar-auth-btn"
          aria-label={subscriber ? `Account ${subscriber.userId}` : 'Sign in with User ID'}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-medium border transition-colors whitespace-nowrap shrink-0 ${
            subscriber
              ? 'border-[#BBF7D0] dark:border-[#166534] bg-[#F0FDF4] dark:bg-[#14291D] text-[#15803D] dark:text-[#4ADE80]'
              : 'border-[#E5E5E5] dark:border-[#3A3A3A] text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F]'
          }`}
        >
          {subscriber ? (
            <>
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline font-mono text-xs">{subscriber.userId}</span>
            </>
          ) : (
            <>
              <KeyRound className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Sign in</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleTemporary}
          aria-pressed={isTemporary}
          aria-label={isTemporary ? 'Exit temporary chat' : 'Temporary chat'}
          title={
            isTemporary
              ? 'Temporary chat active (click to switch to saved chat)'
              : 'Turn on temporary chat'
          }
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-medium border transition-colors whitespace-nowrap shrink-0 ${
            isTemporary
              ? 'border-[#0D0D0D] dark:border-white bg-[#0D0D0D] text-white dark:bg-white dark:text-[#0D0D0D]'
              : 'border-transparent text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] hover:text-[#0D0D0D] dark:hover:text-white'
          }`}
        >
          <MessageSquareDashed className="w-4 h-4" />
          <span className="hidden sm:inline">Temporary</span>
        </button>
      </div>
    </header>
  );
}
