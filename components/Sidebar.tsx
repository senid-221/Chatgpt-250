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
  Store,
  Code2,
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
  onOpenSettings: (tab?: 'general' | 'personalization' | 'speech' | 'data' | 'shortcuts' | 'models' | 'providers') => void;
  hydrated?: boolean;
  googleUser?: { name: string; email: string; picture: string | null } | null;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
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
  googleUser = null,
  onGoogleSignIn,
  onGoogleSignOut,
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
        {/* Simplified Hoziana navigation */}
        <div className="flex items-center justify-between px-3 pt-3 pb-2 shrink-0">
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#ECECEC] dark:hover:bg-[#2A2A2A]" aria-label="Close sidebar"><PanelLeftClose className="w-5 h-5" /></button>
          <span className="text-sm font-semibold text-[#0D0D0D] dark:text-[#ECECEC]">Hoziana</span>
          <span className="w-9" />
        </div>
        <nav className="flex-1 overflow-y-auto px-2 pb-3 space-y-1">
          <button type="button" onClick={() => { onSelectProject(null); onNewChat({ projectId: null, gptId: null }); }} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#ECECEC] dark:hover:bg-[#2A2A2A]"><SquarePen className="w-4 h-4" /> New Task</button>
          <button type="button" onClick={onOpenTaskHistory} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#ECECEC] dark:hover:bg-[#2A2A2A]"><History className="w-4 h-4" /> Chat History</button>
          <button type="button" onClick={() => onOpenSettings('general')} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#ECECEC] dark:hover:bg-[#2A2A2A]"><Settings className="w-4 h-4" /> Settings</button>
          <button type="button" onClick={() => onOpenSettings('models')} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#ECECEC] dark:hover:bg-[#2A2A2A]"><SlidersHorizontal className="w-4 h-4" /> Models</button>
          <button type="button" onClick={() => onOpenSettings('providers')} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#ECECEC] dark:hover:bg-[#2A2A2A]"><Compass className="w-4 h-4" /> Providers</button>
          <a href="/sites/templates" className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#ECECEC] dark:hover:bg-[#2A2A2A]"><Code2 className="w-4 h-4" /> Website Studio</a>
          <a href="/sites/planner" className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#ECECEC] dark:hover:bg-[#2A2A2A]"><Code2 className="w-4 h-4" /> Project Planner</a>
          <a href="/marketplace" className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#ECECEC] dark:hover:bg-[#2A2A2A]"><Compass className="w-4 h-4" /> Marketplace</a>
          <a href="/marketplace/seller" className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#ECECEC] dark:hover:bg-[#2A2A2A]"><Store className="w-4 h-4" /> Become a Seller</a>
          <button type="button" onClick={onOpenTaskHistory} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#ECECEC] dark:hover:bg-[#2A2A2A]"><History className="w-4 h-4" /> Payment History</button>
          <a href="https://github.com/senid-221/Chatgpt-250/issues/new" target="_blank" rel="noreferrer" className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#ECECEC] dark:hover:bg-[#2A2A2A]"><span className="w-4 h-4 rounded-full border border-current text-[10px] leading-[14px] text-center font-semibold">?</span> Report a Problem</a>
          <div className="pt-3 pb-1 px-3 text-xs font-medium text-[#737373] dark:text-[#8E8E8E]">Recent chats</div>
          {groups.length === 0 ? (hydrated ? <div className="px-3 py-3 text-xs text-[#737373] dark:text-[#8E8E8E]">No chat history yet.</div> : null) : groups.map((group) => (
            <div key={group.label} className="space-y-0.5">
              <div className="px-3 pt-2 pb-1 text-xs text-[#737373] dark:text-[#8E8E8E]">{group.label}</div>
              {group.items.map((conv) => {
                const isActive = conv.id === activeConversationId;
                const isRenaming = renamingId === conv.id;
                const isMenuOpen = menuOpenForId === conv.id;
                return (
                  <div key={conv.id} data-chat-menu className={`group relative flex items-center rounded-lg ${isActive ? 'bg-[#E5E5E5] dark:bg-[#2F2F2F]' : 'hover:bg-[#ECECEC] dark:hover:bg-[#2A2A2A]'}`}>
                    {isRenaming ? <form className="flex-1 flex items-center gap-1 px-2 py-1" onSubmit={(e) => { e.preventDefault(); commitRename(conv.id); }}><input type="text" autoFocus value={renameValue} onChange={(e) => setRenameValue(e.target.value)} onBlur={() => commitRename(conv.id)} onKeyDown={(e) => { if (e.key === 'Escape') setRenamingId(null); }} aria-label="Rename conversation" className="w-full bg-white dark:bg-[#212121] border border-[#D4D4D4] dark:border-[#4A4A4A] rounded px-1.5 py-0.5 text-sm text-[#0D0D0D] dark:text-white focus:outline-none" /></form> : <>
                      <button type="button" onClick={() => onSelectConversation(conv.id)} className="flex-1 min-w-0 flex items-center gap-2 px-3 py-2 text-left text-sm text-[#0D0D0D] dark:text-[#ECECEC]">{conv.pinned && <Pin className="w-3 h-3 text-[#737373] shrink-0" />}<span className="truncate">{conv.title}</span></button>
                      <button type="button" onClick={(ev) => { ev.stopPropagation(); setMenuOpenForId(isMenuOpen ? null : conv.id); setMoveSubmenuId(null); }} className={`mr-1 p-1.5 rounded-md text-[#5D5D5D] dark:text-[#B4B4B4] transition-opacity ${isActive || isMenuOpen ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100'}`} aria-label={`Options for ${conv.title}`}><MoreHorizontal className="w-4 h-4" /></button>
                    </>}
                    {isMenuOpen && <div role="menu" className="absolute right-1 top-9 z-50 w-48 rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-white dark:bg-[#2F2F2F] shadow-lg py-1.5 text-sm text-[#0D0D0D] dark:text-[#ECECEC]">
                      <button type="button" role="menuitem" onClick={() => { setMenuOpenForId(null); onShareConversation(conv.id); }} className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#F4F4F4] text-left"><Share className="w-4 h-4" /> Share</button>
                      <button type="button" role="menuitem" onClick={() => { setMenuOpenForId(null); setRenamingId(conv.id); setRenameValue(conv.title); }} className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#F4F4F4] text-left"><Pencil className="w-4 h-4" /> Rename</button>
                      <button type="button" role="menuitem" onClick={() => { setMenuOpenForId(null); onTogglePin(conv.id); }} className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#F4F4F4] text-left">{conv.pinned ? <PinOff className="w-4 h-4" /> : <Pin className="w-4 h-4" />} {conv.pinned ? 'Unpin' : 'Pin chat'}</button>
                      <button type="button" role="menuitem" onClick={() => { setMenuOpenForId(null); onArchiveConversation(conv.id); }} className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#F4F4F4] text-left"><Archive className="w-4 h-4" /> Archive</button>
                      <button type="button" role="menuitem" onClick={() => { setMenuOpenForId(null); onDeleteConversation(conv.id); }} className="w-full flex items-center gap-2.5 px-3 py-2 text-red-600 hover:bg-red-50 text-left"><Trash2 className="w-4 h-4" /> Delete</button>
                    </div>}
                  </div>
                );
              })}
            </div>
          ))}
        </nav>
        {/* Google sign-in area pinned at the bottom */}
        <div ref={profileRef} className="relative border-t border-[#EBEBEB] dark:border-[#262626] p-2 shrink-0">
          {profileMenuOpen && <div role="menu" className="absolute bottom-14 left-2 right-2 z-50 rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-white dark:bg-[#2F2F2F] shadow-xl py-1.5 text-sm text-[#0D0D0D] dark:text-[#ECECEC]">
            <div className="px-3 py-2 border-b border-[#F0F0F0] dark:border-[#3E3E3E]"><div className="font-medium truncate">{googleUser?.name || settings.userName}</div><div className="text-xs text-[#737373] dark:text-[#9B9B9B] truncate">{googleUser?.email || settings.userEmail || 'Not signed in'}</div></div>
            <button type="button" role="menuitem" onClick={() => { setProfileMenuOpen(false); onOpenSettings('general'); }} className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#F4F4F4] text-left"><Settings className="w-4 h-4" /> Settings</button>{googleUser ? <button type="button" role="menuitem" onClick={() => { setProfileMenuOpen(false); onGoogleSignOut(); }} className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#F4F4F4] text-left">Sign out of Google</button> : <button type="button" role="menuitem" onClick={() => { setProfileMenuOpen(false); onGoogleSignIn(); }} className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#F4F4F4] text-left">Continue with Google</button>}
          </div>}
          <button type="button" onClick={() => setProfileMenuOpen((v) => !v)} className="w-full flex items-center justify-between gap-2.5 px-2 py-2 rounded-xl hover:bg-[#ECECEC] dark:hover:bg-[#2A2A2A] transition-colors text-left" aria-label="Google account menu">
            <div className="flex items-center gap-2.5 min-w-0"><div className="w-8 h-8 rounded-full bg-[#4285F4] text-white text-xs font-semibold flex items-center justify-center shrink-0 overflow-hidden">{googleUser?.picture ? <img src={googleUser.picture} alt="" className="w-full h-full object-cover" /> : 'G'}</div><div className="min-w-0"><div className="text-sm font-medium text-[#0D0D0D] dark:text-[#ECECEC] truncate">{googleUser ? googleUser.name : 'Google sign-in'}</div><div className="text-xs text-[#737373] dark:text-[#9B9B9B] truncate">{googleUser?.email || 'Sign in to your account'}</div></div></div>
          </button>
        </div>
      </aside>
    </>
  );
}
