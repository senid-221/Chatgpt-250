'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  Check,
  Compass,
  Folder,
  FolderPlus,
  History,
  Images,
  Keyboard,
  MessageSquare,
  MoreHorizontal,
  PanelLeftClose,
  Pencil,
  Pin,
  PinOff,
  Search,
  Settings,
  Share,
  SlidersHorizontal,
  SquarePen,
  Trash2,
  X,
} from 'lucide-react';
import { AppSettings, Conversation, CustomGPT, Project } from '@/lib/types';
import { groupConversationsByDate } from '@/lib/chat-utils';
import { ChatGPTLogo } from './ChatGPTLogo';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  conversations: Conversation[];
  activeConversationId: string | null;
  projects: Project[];
  activeProjectId: string | null;
  gpts: CustomGPT[];
  settings: AppSettings;
  onSelectConversation: (id: string) => void;
  onNewChat: (options?: { projectId?: string | null; gptId?: string | null }) => void;
  onOpenSearch: () => void;
  onOpenExploreGpts: () => void;
  onOpenLibrary: () => void;
  onOpenTaskHistory: () => void;
  onOpenNewProject: () => void;
  onSelectProject: (projectId: string | null) => void;
  onRenameConversation: (id: string, title: string) => void;
  onTogglePin: (id: string) => void;
  onArchiveConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onMoveToProject: (id: string, projectId: string | null) => void;
  onShareConversation: (id: string) => void;
  onOpenSettings: (tab?: 'general' | 'personalization' | 'speech' | 'data' | 'shortcuts') => void;
  hydrated?: boolean;
  subscriberEmail?: string | null;
  onOpenSubscriberAuth?: () => void;
}

export default function Sidebar({
  isOpen,
  onClose,
  conversations,
  activeConversationId,
  projects,
  activeProjectId,
  gpts,
  settings,
  onSelectConversation,
  onNewChat,
  onOpenSearch,
  onOpenExploreGpts,
  onOpenLibrary,
  onOpenTaskHistory,
  onOpenNewProject,
  onSelectProject,
  onRenameConversation,
  onTogglePin,
  onArchiveConversation,
  onDeleteConversation,
  onMoveToProject,
  onShareConversation,
  onOpenSettings,
  hydrated = true,
  subscriberEmail = null,
  onOpenSubscriberAuth,
}: SidebarProps) {
  const [menuOpenForId, setMenuOpenForId] = useState<string | null>(null);
  const [moveSubmenuId, setMoveSubmenuId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('[data-chat-menu]')) {
        setMenuOpenForId(null);
        setMoveSubmenuId(null);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredConversations = activeProjectId
    ? conversations.filter((c) => c.projectId === activeProjectId)
    : conversations;

  const groups = groupConversationsByDate(filteredConversations);

  const commitRename = (id: string) => {
    const trimmed = renameValue.trim();
    if (trimmed) {
      onRenameConversation(id, trimmed);
    }
    setRenamingId(null);
  };

  const initials = settings.userName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 md:hidden transition-opacity"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Sidebar navigation"
        className={`fixed md:static inset-y-0 left-0 z-40 flex flex-col bg-[#F9F9F9] dark:bg-[#171717] border-r border-[#EBEBEB] dark:border-[#262626] transition-[width,transform] duration-200 ease-out overflow-hidden shrink-0 ${
          isOpen
            ? 'w-[260px] translate-x-0'
            : 'w-[260px] -translate-x-full md:w-0 md:translate-x-0 md:border-r-0'
        }`}
      >
        {/* Top Row Controls */}
        <div className="flex items-center justify-between px-3 pt-3 pb-2 shrink-0">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#ECECEC] dark:hover:bg-[#2A2A2A] hover:text-[#0D0D0D] dark:hover:text-white transition-colors"
              aria-label="Close sidebar"
              title="Close sidebar"
            >
              <PanelLeftClose className="w-5 h-5" />
            </button>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onOpenSearch}
              className="p-2 rounded-lg text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#ECECEC] dark:hover:bg-[#2A2A2A] hover:text-[#0D0D0D] dark:hover:text-white transition-colors"
              aria-label="Search chats"
              title="Search chats (Ctrl+K)"
            >
              <Search className="w-[18px] h-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => onNewChat({ projectId: activeProjectId })}
              className="p-2 rounded-lg text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#ECECEC] dark:hover:bg-[#2A2A2A] hover:text-[#0D0D0D] dark:hover:text-white transition-colors"
              aria-label="New chat"
              title="New chat (Ctrl+Shift+O)"
            >
              <SquarePen className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <nav className="flex-1 overflow-y-auto px-2 pb-3 space-y-4">
          {/* Primary Links */}
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => {
                onSelectProject(null);
                onNewChat({ projectId: null, gptId: null });
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-medium text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#ECECEC] dark:hover:bg-[#2A2A2A] transition-colors whitespace-nowrap"
            >
              <span className="w-6 h-6 rounded-full border border-[#E5E5E5] dark:border-[#383838] bg-white dark:bg-[#212121] flex items-center justify-center shrink-0">
                <ChatGPTLogo className="w-3.5 h-3.5" />
              </span>
              <span>New chat</span>
            </button>

            <button
              type="button"
              onClick={onOpenSearch}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#ECECEC] dark:hover:bg-[#2A2A2A] transition-colors whitespace-nowrap"
            >
              <Search className="w-4 h-4 ml-1 text-[#5D5D5D] dark:text-[#B4B4B4] shrink-0" />
              <span>Search chats</span>
            </button>

            <button
              type="button"
              onClick={onOpenLibrary}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#ECECEC] dark:hover:bg-[#2A2A2A] transition-colors whitespace-nowrap"
            >
              <Images className="w-4 h-4 ml-1 text-[#5D5D5D] dark:text-[#B4B4B4] shrink-0" />
              <span>Library</span>
            </button>

            <button
              type="button"
              onClick={onOpenTaskHistory}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#ECECEC] dark:hover:bg-[#2A2A2A] transition-colors whitespace-nowrap"
            >
              <History className="w-4 h-4 ml-1 text-[#5D5D5D] dark:text-[#B4B4B4] shrink-0" />
              <span>Task History</span>
            </button>

            <button
              type="button"
              onClick={onOpenExploreGpts}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#ECECEC] dark:hover:bg-[#2A2A2A] transition-colors whitespace-nowrap"
            >
              <Compass className="w-4 h-4 ml-1 text-[#5D5D5D] dark:text-[#B4B4B4] shrink-0" />
              <span>Explore GPTs</span>
            </button>
          </div>

          {/* GPTs Quick List */}
          <div>
            <div className="px-2.5 pb-1 text-xs font-medium text-[#737373] dark:text-[#8E8E8E]">
              GPTs
            </div>
            <div className="space-y-0.5">
              {gpts.slice(0, 3).map((gpt) => (
                <button
                  key={gpt.id}
                  type="button"
                  onClick={() => onNewChat({ gptId: gpt.id, projectId: null })}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-sm text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#ECECEC] dark:hover:bg-[#2A2A2A] transition-colors text-left"
                >
                  <span
                    className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-semibold text-white shrink-0"
                    style={{ backgroundColor: gpt.accentColor }}
                  >
                    {gpt.name.slice(0, 1)}
                  </span>
                  <span className="truncate">{gpt.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Projects Section */}
          <div>
            <div className="flex items-center justify-between px-2.5 pb-1">
              <span className="text-xs font-medium text-[#737373] dark:text-[#8E8E8E]">
                Projects
              </span>
              <button
                type="button"
                onClick={onOpenNewProject}
                className="p-1 rounded-md text-[#737373] dark:text-[#8E8E8E] hover:text-[#0D0D0D] dark:hover:text-white hover:bg-[#ECECEC] dark:hover:bg-[#2A2A2A] transition-colors"
                aria-label="New project"
                title="New project"
              >
                <FolderPlus className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-0.5">
              {projects.map((proj) => {
                const isSelected = activeProjectId === proj.id;
                return (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => onSelectProject(isSelected ? null : proj.id)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-sm transition-colors text-left ${
                      isSelected
                        ? 'bg-[#E5E5E5] dark:bg-[#2F2F2F] text-[#0D0D0D] dark:text-white font-medium'
                        : 'text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#ECECEC] dark:hover:bg-[#2A2A2A]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Folder className="w-4 h-4 shrink-0" style={{ color: proj.color }} />
                      <span className="truncate">{proj.name}</span>
                    </span>
                    {isSelected && (
                      <X className="w-3.5 h-3.5 text-[#737373] shrink-0" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chronological Chats */}
          <div className="space-y-4">
            {groups.length === 0 ? (
              hydrated ? (
                <div className="px-2.5 py-3 text-xs text-[#737373] dark:text-[#8E8E8E]">
                  {activeProjectId ? 'No chats in this project yet.' : 'No saved chats yet.'}
                </div>
              ) : null
            ) : (
              groups.map((group) => (
                <div key={group.label}>
                  <div className="px-2.5 pb-1 text-xs font-medium text-[#737373] dark:text-[#8E8E8E]">
                    {group.label}
                  </div>
                  <div className="space-y-0.5">
                    {group.items.map((conv) => {
                      const isActive = conv.id === activeConversationId;
                      const isRenaming = renamingId === conv.id;
                      const isMenuOpen = menuOpenForId === conv.id;

                      return (
                        <div
                          key={conv.id}
                          data-chat-menu
                          className={`group relative flex items-center rounded-lg transition-colors ${
                            isActive
                              ? 'bg-[#E5E5E5] dark:bg-[#2F2F2F]'
                              : 'hover:bg-[#ECECEC] dark:hover:bg-[#2A2A2A]'
                          }`}
                        >
                          {isRenaming ? (
                            <form
                              className="flex-1 flex items-center gap-1 px-2 py-1"
                              onSubmit={(e) => {
                                e.preventDefault();
                                commitRename(conv.id);
                              }}
                            >
                              <input
                                type="text"
                                autoFocus
                                value={renameValue}
                                onChange={(e) => setRenameValue(e.target.value)}
                                onBlur={() => commitRename(conv.id)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Escape') {
                                    setRenamingId(null);
                                  }
                                }}
                                aria-label="Rename conversation"
                                className="w-full bg-white dark:bg-[#212121] border border-[#D4D4D4] dark:border-[#4A4A4A] rounded px-1.5 py-0.5 text-sm text-[#0D0D0D] dark:text-white focus:outline-none"
                              />
                            </form>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => onSelectConversation(conv.id)}
                                className="flex-1 min-w-0 flex items-center gap-2 px-2.5 py-2 text-left text-sm text-[#0D0D0D] dark:text-[#ECECEC]"
                              >
                                {conv.pinned && (
                                  <Pin className="w-3 h-3 text-[#737373] dark:text-[#8E8E8E] shrink-0" />
                                )}
                                <span className="truncate">{conv.title}</span>
                              </button>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setMenuOpenForId(isMenuOpen ? null : conv.id);
                                  setMoveSubmenuId(null);
                                }}
                                className={`mr-1 p-1.5 rounded-md text-[#5D5D5D] dark:text-[#B4B4B4] hover:text-[#0D0D0D] dark:hover:text-white transition-opacity ${
                                  isActive || isMenuOpen
                                    ? 'opacity-100'
                                    : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100'
                                }`}
                                aria-label={`Options for ${conv.title}`}
                              >
                                <MoreHorizontal className="w-4 h-4" />
                              </button>
                            </>
                          )}

                          {isMenuOpen && (
                            <div
                              role="menu"
                              className="absolute right-1 top-9 z-50 w-48 rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-white dark:bg-[#2F2F2F] shadow-lg py-1.5 text-sm text-[#0D0D0D] dark:text-[#ECECEC]"
                            >
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setMenuOpenForId(null);
                                  onShareConversation(conv.id);
                                }}
                                className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#F4F4F4] dark:hover:bg-[#3B3B3B] text-left"
                              >
                                <Share className="w-4 h-4 text-[#5D5D5D] dark:text-[#B4B4B4]" />
                                <span>Share</span>
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setMenuOpenForId(null);
                                  setRenamingId(conv.id);
                                  setRenameValue(conv.title);
                                }}
                                className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#F4F4F4] dark:hover:bg-[#3B3B3B] text-left"
                              >
                                <Pencil className="w-4 h-4 text-[#5D5D5D] dark:text-[#B4B4B4]" />
                                <span>Rename</span>
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setMenuOpenForId(null);
                                  onTogglePin(conv.id);
                                }}
                                className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#F4F4F4] dark:hover:bg-[#3B3B3B] text-left"
                              >
                                {conv.pinned ? (
                                  <>
                                    <PinOff className="w-4 h-4 text-[#5D5D5D] dark:text-[#B4B4B4]" />
                                    <span>Unpin</span>
                                  </>
                                ) : (
                                  <>
                                    <Pin className="w-4 h-4 text-[#5D5D5D] dark:text-[#B4B4B4]" />
                                    <span>Pin chat</span>
                                  </>
                                )}
                              </button>

                              {/* Move to Project */}
                              <div className="relative">
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() =>
                                    setMoveSubmenuId(moveSubmenuId === conv.id ? null : conv.id)
                                  }
                                  className="w-full flex items-center justify-between gap-2 px-3 py-2 hover:bg-[#F4F4F4] dark:hover:bg-[#3B3B3B] text-left"
                                >
                                  <span className="flex items-center gap-2.5">
                                    <Folder className="w-4 h-4 text-[#5D5D5D] dark:text-[#B4B4B4]" />
                                    <span>Move to project</span>
                                  </span>
                                </button>
                                {moveSubmenuId === conv.id && (
                                  <div className="mx-2 my-1 rounded-lg border border-[#E5E5E5] dark:border-[#424242] bg-[#F9F9F9] dark:bg-[#242424] py-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onMoveToProject(conv.id, null);
                                        setMenuOpenForId(null);
                                      }}
                                      className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs hover:bg-[#ECECEC] dark:hover:bg-[#343434]"
                                    >
                                      <span>None</span>
                                      {!conv.projectId && <Check className="w-3.5 h-3.5" />}
                                    </button>
                                    {projects.map((p) => (
                                      <button
                                        key={p.id}
                                        type="button"
                                        onClick={() => {
                                          onMoveToProject(conv.id, p.id);
                                          setMenuOpenForId(null);
                                        }}
                                        className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs hover:bg-[#ECECEC] dark:hover:bg-[#343434]"
                                      >
                                        <span className="truncate">{p.name}</span>
                                        {conv.projectId === p.id && <Check className="w-3.5 h-3.5" />}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>

                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setMenuOpenForId(null);
                                  onArchiveConversation(conv.id);
                                }}
                                className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#F4F4F4] dark:hover:bg-[#3B3B3B] text-left"
                              >
                                <Archive className="w-4 h-4 text-[#5D5D5D] dark:text-[#B4B4B4]" />
                                <span>Archive</span>
                              </button>
                              <div className="my-1 border-t border-[#EBEBEB] dark:border-[#3E3E3E]" />
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setMenuOpenForId(null);
                                  onDeleteConversation(conv.id);
                                }}
                                className="w-full flex items-center gap-2.5 px-3 py-2 text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#3B2323] text-left"
                              >
                                <Trash2 className="w-4 h-4" />
                                <span>Delete</span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </nav>

        {/* Bottom User Profile Bar */}
        <div ref={profileRef} className="relative border-t border-[#EBEBEB] dark:border-[#262626] p-2 shrink-0">
          {profileMenuOpen && (
            <div
              role="menu"
              className="absolute bottom-14 left-2 right-2 z-50 rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-white dark:bg-[#2F2F2F] shadow-xl py-1.5 text-sm text-[#0D0D0D] dark:text-[#ECECEC]"
            >
              <div className="px-3 py-2 border-b border-[#F0F0F0] dark:border-[#3E3E3E]">
                <div className="font-medium truncate">{subscriberEmail ? settings.userName || 'Subscriber' : 'Guest'}</div>
                <div className="text-xs text-[#737373] dark:text-[#9B9B9B] truncate">
                  {subscriberEmail || 'Not signed in'}
                </div>
              </div>
              <button type="button" role="menuitem" onClick={() => { setProfileMenuOpen(false); onOpenSubscriberAuth?.(); }} className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#F4F4F4] dark:hover:bg-[#3B3B3B] text-left">
                <span className="w-4 h-4 rounded-full border border-current flex items-center justify-center text-[10px]">@</span>
                <span>{subscriberEmail ? 'Subscription account' : 'Sign in with Google'}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setProfileMenuOpen(false);
                  onOpenExploreGpts();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#F4F4F4] dark:hover:bg-[#3B3B3B] text-left"
              >
                <Compass className="w-4 h-4 text-[#5D5D5D] dark:text-[#B4B4B4]" />
                <span>My GPTs</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setProfileMenuOpen(false);
                  onOpenSettings('personalization');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#F4F4F4] dark:hover:bg-[#3B3B3B] text-left"
              >
                <SlidersHorizontal className="w-4 h-4 text-[#5D5D5D] dark:text-[#B4B4B4]" />
                <span>Customize Hoziana</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setProfileMenuOpen(false);
                  onOpenSettings('general');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#F4F4F4] dark:hover:bg-[#3B3B3B] text-left"
              >
                <Settings className="w-4 h-4 text-[#5D5D5D] dark:text-[#B4B4B4]" />
                <span>Settings</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setProfileMenuOpen(false);
                  onOpenSettings('shortcuts');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#F4F4F4] dark:hover:bg-[#3B3B3B] text-left"
              >
                <Keyboard className="w-4 h-4 text-[#5D5D5D] dark:text-[#B4B4B4]" />
                <span>Keyboard shortcuts</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setProfileMenuOpen(false);
                  onOpenSettings('data');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#F4F4F4] dark:hover:bg-[#3B3B3B] text-left"
              >
                <MessageSquare className="w-4 h-4 text-[#5D5D5D] dark:text-[#B4B4B4]" />
                <span>Archived chats</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setProfileMenuOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-2.5 px-2 py-2 rounded-xl hover:bg-[#ECECEC] dark:hover:bg-[#2A2A2A] transition-colors text-left"
            aria-label="Open user profile menu"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-[#10A37F] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                {initials || 'U'}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-medium text-[#0D0D0D] dark:text-[#ECECEC] truncate">
                  {settings.userName}
                </div>
                <div className="text-xs text-[#737373] dark:text-[#9B9B9B]">{subscriberEmail ? 'Subscription active' : 'Sign in required'}</div>
              </div>
            </div>
          </button>
        </div>
      </aside>
    </>
  );
}
