'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Code2,
  FileText,
  Lightbulb,
  ListChecks,
  PenLine,
} from 'lucide-react';
import {
  AppSettings,
  Attachment,
  AuthenticatedSubscriber,
  Conversation,
  CustomGPT,
  CustomInstructions,
  DeveloperPaymentInfo,
  GeneratedSiteSummary,
  GroundingSource,
  MemoryItem,
  ModelId,
  Project,
} from '@/lib/types';
import {
  appendMessageNode,
  createEditedUserBranch,
  createEmptyConversation,
  createId,
  deriveChatTitle,
  extractCanvasArtifact,
  getActiveThread,
  switchBranch,
  updateMessageNode,
  upsertCanvasArtifact,
} from '@/lib/chat-utils';
import {
  BUILTIN_GPTS,
  createSeedConversations,
  DEFAULT_CUSTOM_INSTRUCTIONS,
  DEFAULT_MEMORIES,
  DEFAULT_SETTINGS,
  SEED_PROJECTS,
} from '@/lib/seed-data';
import { useIsMobile } from '@/hooks/use-mobile';
import {
  clearTaskHistory,
  loadTaskHistory,
  recordTaskHistoryEntry,
  removeTaskHistoryEntry,
  TaskHistoryEntry,
} from '@/lib/task-history-storage';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import ChatComposer from './ChatComposer';
import MessageList from './MessageList';
import CanvasPanel from './CanvasPanel';
import VoiceModeModal from './VoiceModeModal';
import ExploreGptsModal from './ExploreGptsModal';
import SearchChatsModal from './SearchChatsModal';
import SettingsModal, { SettingsTab } from './SettingsModal';
import LibraryModal from './LibraryModal';
import TaskHistoryModal from './TaskHistoryModal';
import ShareModal from './ShareModal';
import ProjectModal from './ProjectModal';
import SubscriberAuthModal from './SubscriberAuthModal';

const STORAGE_KEYS = {
  conversations: 'chatgpt_clone_conversations_v1',
  activeId: 'chatgpt_clone_active_id_v1',
  projects: 'chatgpt_clone_projects_v1',
  customGpts: 'chatgpt_clone_custom_gpts_v1',
  settings: 'chatgpt_clone_settings_v1',
  instructions: 'chatgpt_clone_instructions_v1',
  memories: 'chatgpt_clone_memories_v1',
};

const QUICK_PROMPTS = [
  {
    label: 'Code',
    icon: <Code2 className="w-4 h-4 text-[#2563EB]" />,
    prompt: 'Write a clean TypeScript debounce utility with unit tests.',
  },
  {
    label: 'Summarize text',
    icon: <FileText className="w-4 h-4 text-[#D97706]" />,
    prompt: 'Summarize the key takeaways from this text into 3 crisp bullet points:\n\n',
  },
  {
    label: 'Analyze data',
    icon: <BarChart3 className="w-4 h-4 text-[#10A37F]" />,
    prompt: 'Create a comparison table of SQL vs NoSQL trade-offs for a high-write analytics workload.',
  },
  {
    label: 'Help me write',
    icon: <PenLine className="w-4 h-4 text-[#7C3AED]" />,
    prompt: 'Draft a clear, concise product update email announcing faster search performance.',
  },
  {
    label: 'Brainstorm',
    icon: <Lightbulb className="w-4 h-4 text-[#CA8A04]" />,
    prompt: 'Brainstorm 5 creative onboarding flows for a developer CLI tool.',
  },
  {
    label: 'Make a plan',
    icon: <ListChecks className="w-4 h-4 text-[#0F766E]" />,
    prompt: 'Build a 4-week study plan for mastering distributed consensus algorithms.',
  },
];

type ProviderCatalogItem = {
  id: string;
  name: string;
  configured: boolean;
  freeTier: 'free' | 'limited-credit' | 'paid-or-trial';
  defaultModel: string;
  codingModel: string;
  models: Array<{ id: string; name?: string }>;
};

export default function ChatWorkspace() {
  const isMobile = useIsMobile();

  // Persistent state
  const [hydrated, setHydrated] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [projects, setProjects] = useState<Project[]>(SEED_PROJECTS);
  const [userGpts, setUserGpts] = useState<CustomGPT[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [customInstructions, setCustomInstructions] = useState<CustomInstructions>(
    DEFAULT_CUSTOM_INSTRUCTIONS
  );
  const [memories, setMemories] = useState<MemoryItem[]>(DEFAULT_MEMORIES);
  const [taskHistory, setTaskHistory] = useState<TaskHistoryEntry[]>([]);
  const memorySyncRef = useRef<string | null>(null);

  // Active workspace state
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const sidebarOpen = isMobile ? mobileSidebarOpen : desktopSidebarOpen;
  const setSidebarOpen = useCallback(
    (updater: boolean | ((prev: boolean) => boolean)) => {
      if (isMobile) {
        setMobileSidebarOpen(updater);
      } else {
        setDesktopSidebarOpen(updater);
      }
    },
    [isMobile]
  );
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [temporaryConv, setTemporaryConv] = useState<Conversation | null>(null);
  const [selectedModel, setSelectedModel] = useState<ModelId>('gpt-4o');
  const [providerCatalog, setProviderCatalog] = useState<ProviderCatalogItem[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<string | null>(null);
  const [selectedProviderModel, setSelectedProviderModel] = useState<string | null>(null);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeGptId, setActiveGptId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/ai/providers', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload) => {
        if (active && Array.isArray(payload?.providers)) {
          setProviderCatalog(payload.providers as ProviderCatalogItem[]);
        }
      })
      .catch(() => {
        // The chat continues to use automatic provider selection if the catalog is unavailable.
      });
    return () => {
      active = false;
    };
  }, []);

  // Composer state
  const [composerValue, setComposerValue] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [webSearch, setWebSearch] = useState(false);
  const [reasonMode, setReasonMode] = useState(false);
  const [deepResearch, setDeepResearch] = useState(false);
  const [canvasMode, setCanvasMode] = useState(false);

  // Streaming state
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingNodeId, setStreamingNodeId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Canvas & Modals
  const [activeArtifactId, setActiveArtifactId] = useState<string | null>(null);
  const [canvasOpen, setCanvasOpen] = useState(false);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [exploreGptsOpen, setExploreGptsOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [taskHistoryOpen, setTaskHistoryOpen] = useState(false);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [shareConversationId, setShareConversationId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('general');
  const [googleUser, setGoogleUser] = useState<{ id: string; name: string; email: string; picture: string | null } | null>(null);
  const [subscriberAuthModalOpen, setSubscriberAuthModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/google/session', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload) => {
        if (active) setGoogleUser(payload?.user ?? null);
      })
      .catch(() => {
        if (active) setGoogleUser(null);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const authError = params.get('googleAuthError');
    if (authError) {
      window.alert(authError);
      params.delete('googleAuthError');
    }
    if (params.get('subscriberSignIn') === '1') {
      queueMicrotask(() => setSubscriberAuthModalOpen(true));
      params.delete('subscriberSignIn');
    }
    const query = params.toString();
    window.history.replaceState({}, '', query ? `${window.location.pathname}?${query}` : window.location.pathname);
  }, []);

  const handleGoogleSignIn = useCallback(() => {
    window.location.assign('/api/auth/google');
  }, []);

  const handleGoogleSignOut = useCallback(async () => {
    try {
      await fetch('/api/auth/google/logout', { method: 'POST' });
    } finally {
      setGoogleUser(null);
    }
  }, []);

  // Subscriber authentication held strictly in JS/React memory (never localStorage)
  const [subscriberSession, setSubscriberSession] = useState<{
    token: string;
    user: AuthenticatedSubscriber;
  } | null>(null);
  const [pendingUnlockNodeId, setPendingUnlockNodeId] = useState<string | null>(null);

  // Restore the signed-in subscriber after refresh or when opening another tab.
  useEffect(() => {
    let cancelled = false;
    void fetch('/api/auth/session', { cache: 'no-store', credentials: 'same-origin' })
      .then(async (response) => {
        if (!response.ok) return null;
        return response.json() as Promise<{
          authenticated?: boolean;
          token?: string;
          user?: AuthenticatedSubscriber;
        }>;
      })
      .then((data) => {
        if (!cancelled && data?.authenticated && data.token && data.user) {
          setSubscriberSession({ token: data.token, user: data.user });
        }
      })
      .catch(() => {
        // A missing/expired cookie simply leaves the subscriber signed out.
      });
    return () => { cancelled = true; };
  }, []);

  // Hydrate from localStorage asynchronously once on mount
  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        const savedConvs = localStorage.getItem(STORAGE_KEYS.conversations);
        const savedProjects = localStorage.getItem(STORAGE_KEYS.projects);
        const savedGpts = localStorage.getItem(STORAGE_KEYS.customGpts);
        const savedSettings = localStorage.getItem(STORAGE_KEYS.settings);
        const savedInst = localStorage.getItem(STORAGE_KEYS.instructions);
        const savedMem = localStorage.getItem(STORAGE_KEYS.memories);

        if (savedConvs) {
          setConversations((JSON.parse(savedConvs) as Conversation[]).filter((conversation) => !conversation.id.startsWith('conv_seed_')));
        } else {
          setConversations(createSeedConversations());
        }
        if (savedProjects) setProjects((JSON.parse(savedProjects) as Project[]).filter((project) => !['proj_q4_launch', 'proj_engineering'].includes(project.id)));
        if (savedGpts) setUserGpts(JSON.parse(savedGpts) as CustomGPT[]);
        if (savedSettings) {
          const saved = { ...DEFAULT_SETTINGS, ...JSON.parse(savedSettings) };
          if (saved.userName === 'Vincent Iraguha' && saved.userEmail === 'vincentiraguha066@akaziconnect.com') {
            saved.userName = '';
            saved.userEmail = '';
            saved.plan = 'Free';
          }
          setSettings(saved);
        }
        if (savedInst)
          setCustomInstructions({ ...DEFAULT_CUSTOM_INSTRUCTIONS, ...JSON.parse(savedInst) });
        if (savedMem) setMemories((JSON.parse(savedMem) as MemoryItem[]).filter((memory) => memory.id !== 'mem_1' && memory.text !== 'Prefers concise, production-ready TypeScript examples with strict types.'));
        setTaskHistory(loadTaskHistory());

        const params = new URLSearchParams(window.location.search);
        const chatParam = params.get('chat');
        const savedActiveId = localStorage.getItem(STORAGE_KEYS.activeId);
        if (chatParam) {
          setActiveConversationId(chatParam);
        } else if (savedActiveId) {
          setActiveConversationId(savedActiveId);
        }
      } catch {
        setConversations(createSeedConversations());
      }
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist to localStorage
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEYS.conversations, JSON.stringify(conversations));
    } catch {
      // ignore quota errors
    }
  }, [conversations, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    if (activeConversationId) {
      localStorage.setItem(STORAGE_KEYS.activeId, activeConversationId);
    } else {
      localStorage.removeItem(STORAGE_KEYS.activeId);
    }
  }, [activeConversationId, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEYS.projects, JSON.stringify(projects));
  }, [projects, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEYS.customGpts, JSON.stringify(userGpts));
  }, [userGpts, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
  }, [settings, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEYS.instructions, JSON.stringify(customInstructions));
  }, [customInstructions, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEYS.memories, JSON.stringify(memories));
  }, [memories, hydrated]);

  // Import existing browser conversations/projects into the account memory once after sign-in.
  // This preserves earlier project context when the user moves to another device.
  useEffect(() => {
    if (!hydrated || !subscriberSession?.token || memorySyncRef.current === subscriberSession.user.userId) return;
    memorySyncRef.current = subscriberSession.user.userId;
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${subscriberSession.token}`,
    };
    const sync = async () => {
      try {
        await Promise.all([
          ...projects.map((project) => fetch('/api/memory', {
            method: 'POST',
            headers,
            body: JSON.stringify({
              kind: 'project',
              projectId: project.id,
              projectName: project.name,
              summary: project.instructions || project.description || '',
            }),
          })),
          ...conversations.map((conversation) => {
            const transcript = Object.values(conversation.nodes)
              .sort((a, b) => a.createdAt - b.createdAt)
              .slice(-16)
              .map((node) => ({ role: node.role, content: node.content.slice(0, 1800) }));
            const summary = transcript
              .map((node) => `${node.role === 'user' ? 'User' : 'Hoziana'}: ${node.content}`)
              .join('\\n')
              .slice(0, 7500);
            return fetch('/api/memory', {
              method: 'POST',
              headers,
              body: JSON.stringify({
                kind: 'conversation',
                conversationId: conversation.id,
                projectId: conversation.projectId || null,
                title: conversation.title,
                summary,
                keyFacts: [],
                openLoops: [],
                lastMessageAt: conversation.updatedAt,
              }),
            });
          }),
          ...conversations.filter((conversation) => Boolean(conversation.projectId)).map((conversation) => {
            const transcript = Object.values(conversation.nodes)
              .sort((a, b) => a.createdAt - b.createdAt)
              .slice(-12)
              .map((node) => `${node.role === 'user' ? 'User' : 'Hoziana'}: ${node.content.slice(0, 1200)}`)
              .join('\\n');
            return fetch('/api/memory', {
              method: 'POST',
              headers,
              body: JSON.stringify({
                kind: 'task',
                taskId: `task_${subscriberSession.user.userId}_import_${conversation.id}`,
                conversationId: conversation.id,
                projectId: conversation.projectId,
                title: conversation.title || 'Imported project task',
                summary: transcript.slice(0, 3500),
                status: 'paused',
                progress: 0,
                currentStep: 'Iyi task yakuwe mu biganiro byabanje; Hoziana igomba kubanza gusuzuma aho yari igeze.',
                nextSteps: ['Soma amateka y’iki kiganiro', 'Emeza intambwe ikurikira mbere yo guhindura files'],
                context: { importedFromHistory: true },
                startedAt: conversation.createdAt,
              }),
            });
          }),
        ]);
      } catch (error) {
        memorySyncRef.current = null;
        console.error('Unable to import existing Hoziana history:', error);
      }
    };
    void sync();
  }, [hydrated, subscriberSession, projects, conversations]);

  // Apply theme class to <html>
  useEffect(() => {
    const applyTheme = () => {
      const prefersDark =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      const isDark =
        settings.theme === 'dark' || (settings.theme === 'system' && prefersDark);
      document.documentElement.classList.toggle('dark', isDark);
    };
    applyTheme();
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    mql.addEventListener('change', applyTheme);
    return () => mql.removeEventListener('change', applyTheme);
  }, [settings.theme]);

  const allGpts = useMemo(() => [...userGpts, ...BUILTIN_GPTS], [userGpts]);

  const activeConversation = useMemo(() => {
    if (temporaryConv) return temporaryConv;
    if (!activeConversationId) return null;
    return conversations.find((c) => c.id === activeConversationId) ?? null;
  }, [temporaryConv, activeConversationId, conversations]);

  const isTemporary = Boolean(temporaryConv);

  const effectiveModelId: ModelId = activeConversation?.modelId ?? selectedModel;
  const effectiveProjectId = activeConversation?.projectId ?? activeProjectId;
  const effectiveGptId = activeConversation?.gptId ?? activeGptId;

  const activeProject = useMemo(
    () => projects.find((p) => p.id === effectiveProjectId) ?? null,
    [projects, effectiveProjectId]
  );

  const activeGpt = useMemo(
    () => allGpts.find((g) => g.id === effectiveGptId) ?? null,
    [allGpts, effectiveGptId]
  );

  const activeThread = useMemo(
    () => (activeConversation ? getActiveThread(activeConversation) : []),
    [activeConversation]
  );

  const artifactList = activeConversation ? Object.values(activeConversation.artifacts) : [];
  const activeArtifact =
    activeConversation && activeArtifactId
      ? activeConversation.artifacts[activeArtifactId] ?? null
      : artifactList[0] ?? null;

  const updateTargetConversation = useCallback(
    (convId: string, isTemp: boolean, updater: (prev: Conversation) => Conversation) => {
      if (isTemp) {
        setTemporaryConv((prev) => (prev && prev.id === convId ? updater(prev) : prev));
      } else {
        setConversations((prev) => prev.map((c) => (c.id === convId ? updater(c) : c)));
      }
    },
    []
  );

  const handleNewChat = useCallback(
    (options?: { projectId?: string | null; gptId?: string | null }) => {
      abortRef.current?.abort();
      setIsStreaming(false);
      setStreamingNodeId(null);
      setTemporaryConv(null);
      setActiveConversationId(null);
      setCanvasOpen(false);
      setActiveArtifactId(null);
      if (options?.projectId !== undefined) setActiveProjectId(options.projectId);
      if (options?.gptId !== undefined) setActiveGptId(options.gptId);
      if (isMobile) setSidebarOpen(false);
    },
    [isMobile, setSidebarOpen]
  );

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      if (e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchModalOpen((v) => !v);
      } else if (e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        handleNewChat();
      } else if (e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        setSidebarOpen((v) => !v);
      } else if (e.key === '/') {
        e.preventDefault();
        setSettingsTab('shortcuts');
        setSettingsOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNewChat, setSidebarOpen]);

  const handleToggleTemporary = () => {
    if (isTemporary) {
      setTemporaryConv(null);
      setActiveConversationId(null);
    } else {
      abortRef.current?.abort();
      setIsStreaming(false);
      setStreamingNodeId(null);
      setActiveConversationId(null);
      setCanvasOpen(false);
      setTemporaryConv(
        createEmptyConversation({
          title: 'Temporary Chat',
          modelId: selectedModel,
          isTemporary: true,
        })
      );
    }
  };

  const streamAssistantReply = async (
    targetConv: Conversation,
    userNodeId: string,
    overrideModelId?: ModelId,
    options?: {
      forceCanvas?: boolean;
      canvasEditTargetId?: string;
      authTokenOverride?: string;
      replaceAssistantNodeId?: string;
    }
  ) => {
    const isTemp = Boolean(targetConv.isTemporary);
    const modelToUse = overrideModelId ?? targetConv.modelId ?? selectedModel;
    const assistantNodeId = options?.replaceAssistantNodeId ?? createId('msg');
    const artifactId = options?.canvasEditTargetId ?? createId('art');
    const startTime = Date.now();

    let convWithPlaceholder: Conversation;
    if (options?.replaceAssistantNodeId) {
      convWithPlaceholder = updateMessageNode(targetConv, assistantNodeId, (n) => ({
        ...n,
        content: '',
        thought: undefined,
        thoughtDurationSec: undefined,
        sources: undefined,
        developerPayment: undefined,
        generatedSites: undefined,
        isError: false,
        modelId: modelToUse,
      }));
    } else {
      // Append empty assistant placeholder node
      convWithPlaceholder = appendMessageNode(targetConv, userNodeId, {
        id: assistantNodeId,
        role: 'assistant',
        content: '',
        modelId: modelToUse,
        createdAt: startTime,
      });
    }

    if (isTemp) {
      setTemporaryConv(convWithPlaceholder);
    } else {
      setConversations((prev) => {
        const exists = prev.some((c) => c.id === convWithPlaceholder.id);
        return exists
          ? prev.map((c) => (c.id === convWithPlaceholder.id ? convWithPlaceholder : c))
          : [convWithPlaceholder, ...prev];
      });
    }

    const threadForApi = getActiveThread(convWithPlaceholder)
      .filter((n) => n.id !== assistantNodeId)
      .map((n) => ({
        role: n.role,
        content: n.content,
        attachments: n.attachments,
      }));

    const controller = new AbortController();
    abortRef.current = controller;
    setIsStreaming(true);
    setStreamingNodeId(assistantNodeId);

    const proj = projects.find((p) => p.id === targetConv.projectId) ?? null;
    const gpt = allGpts.find((g) => g.id === targetConv.gptId) ?? null;
    const canvasContext =
      options?.canvasEditTargetId && targetConv.artifacts[options.canvasEditTargetId]
        ? {
            title: targetConv.artifacts[options.canvasEditTargetId].title,
            language: targetConv.artifacts[options.canvasEditTargetId].language,
            content: targetConv.artifacts[options.canvasEditTargetId].content,
          }
        : null;

    let rawContent = '';
    let latestCleanText = '';
    let rawThought = '';
    let thoughtStartTs: number | null = null;
    let thoughtDurationSec: number | undefined;
    let sources: GroundingSource[] = [];
    let receivedPayment: DeveloperPaymentInfo | null = null;
    let generatedSites: GeneratedSiteSummary[] = [];
    let openedArtifactOnce = false;

    try {
      const authToken = options?.authTokenOverride ?? subscriberSession?.token;
      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        signal: controller.signal,
        body: JSON.stringify({
          messages: threadForApi,
          modelId: modelToUse,
          providerId: selectedProvider || undefined,
          providerModel: selectedProviderModel || undefined,
          webSearch,
          reasonMode,
          deepResearch,
          canvasMode: canvasMode || Boolean(options?.forceCanvas),
          canvasEditContext: canvasContext,
          customInstructions: isTemp ? undefined : customInstructions,
          memories:
            !isTemp && settings.memoryEnabled ? memories.map((m) => m.text) : [],
          projectInstructions: proj?.instructions || null,
          gptSystemPrompt: gpt?.systemPrompt || null,
          conversationId: targetConv.id,
          projectId: proj?.id || null,
          projectName: proj?.name || null,
        }),
      });

      if (!resp.ok || !resp.body) {
        throw new Error(`Request failed (${resp.status})`);
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let sseBuffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        sseBuffer += decoder.decode(value, { stream: true });
        const events = sseBuffer.split('\n\n');
        sseBuffer = events.pop() || '';

        for (const ev of events) {
          if (!ev.startsWith('data: ')) continue;
          const payload = JSON.parse(ev.slice(6)) as {
            type: string;
            text?: string;
            sources?: GroundingSource[];
            payment?: DeveloperPaymentInfo;
            site?: GeneratedSiteSummary;
            error?: string;
          };

          if (payload.type === 'thought' && payload.text) {
            if (!thoughtStartTs) thoughtStartTs = Date.now();
            rawThought += payload.text;
            updateTargetConversation(targetConv.id, isTemp, (prev) =>
              updateMessageNode(prev, assistantNodeId, (n) => ({
                ...n,
                thought: rawThought,
              }))
            );
          } else if (payload.type === 'delta' && payload.text) {
            if (thoughtStartTs && thoughtDurationSec === undefined) {
              thoughtDurationSec = Math.max(
                1,
                Math.round((Date.now() - thoughtStartTs) / 1000)
              );
            }
            rawContent += payload.text;
            const extracted = extractCanvasArtifact(rawContent);
            latestCleanText = extracted.cleanText;

            updateTargetConversation(targetConv.id, isTemp, (prev) => {
              let next = updateMessageNode(prev, assistantNodeId, (n) => ({
                ...n,
                content: extracted.cleanText || (extracted.artifact ? 'Updated Canvas.' : ''),
                thoughtDurationSec,
                canvasArtifactId: extracted.artifact ? artifactId : n.canvasArtifactId,
              }));

              if (extracted.artifact) {
                next = upsertCanvasArtifact(
                  next,
                  artifactId,
                  {
                    title: extracted.artifact.title,
                    language: extracted.artifact.language,
                    content: extracted.artifact.content,
                  },
                  extracted.artifact.isComplete
                );
              }
              return next;
            });

            if (extracted.artifact && !openedArtifactOnce) {
              openedArtifactOnce = true;
              setActiveArtifactId(artifactId);
              setCanvasOpen(true);
              setDesktopSidebarOpen(false);
            }
          } else if (payload.type === 'sources' && payload.sources) {
            sources = payload.sources;
            updateTargetConversation(targetConv.id, isTemp, (prev) =>
              updateMessageNode(prev, assistantNodeId, (n) => ({
                ...n,
                sources,
              }))
            );
          } else if (payload.type === 'developer_payment' && payload.payment) {
            const paymentInfo = payload.payment;
            receivedPayment = paymentInfo;
            updateTargetConversation(targetConv.id, isTemp, (prev) =>
              updateMessageNode(prev, assistantNodeId, (n) => ({
                ...n,
                developerPayment: paymentInfo,
              }))
            );
          } else if (payload.type === 'generated_site' && payload.site) {
            const siteSummary = payload.site;
            const existingIdx = generatedSites.findIndex((s) => s.siteId === siteSummary.siteId);
            if (existingIdx >= 0) {
              generatedSites = generatedSites.map((s, idx) => (idx === existingIdx ? siteSummary : s));
            } else {
              generatedSites = [...generatedSites, siteSummary];
            }
            const nextSites = generatedSites;
            updateTargetConversation(targetConv.id, isTemp, (prev) =>
              updateMessageNode(prev, assistantNodeId, (n) => ({
                ...n,
                generatedSites: nextSites,
              }))
            );
          } else if (payload.type === 'error' && payload.error) {
            throw new Error(payload.error);
          }
        }
      }

      if (receivedPayment && (latestCleanText || rawContent).trim()) {
        const promptText = targetConv.nodes[userNodeId]?.content || '';
        const updatedHistory = recordTaskHistoryEntry({
          id: createId('task'),
          conversationId: targetConv.id,
          conversationTitle: targetConv.title,
          userNodeId,
          assistantNodeId,
          prompt: promptText,
          responsePreview: (latestCleanText || rawContent).trim().slice(0, 220),
          modelId: modelToUse,
          isTemporary: isTemp,
          developerPayment: receivedPayment,
          createdAt: Date.now(),
        });
        setTaskHistory(updatedHistory);
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        // Keep whatever was streamed before stopping
      } else {
        const msg = err instanceof Error
          ? err.message
          : 'Hoziana AI could not complete this request. Your original prompt is still saved in this chat.';
        updateTargetConversation(targetConv.id, isTemp, (prev) =>
          updateMessageNode(prev, assistantNodeId, (n) => ({
            ...n,
            content: n.content ? `${n.content}\n\n${msg}` : msg,
            isError: true,
          }))
        );
      }
    } finally {
      setIsStreaming(false);
      setStreamingNodeId(null);
      abortRef.current = null;
    }
  };

  const handleSendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? composerValue).trim();
    if (!text && attachments.length === 0) return;
    if (isStreaming) return;

    const currentAttachments = [...attachments];
    if (!overrideText) {
      setComposerValue('');
      setAttachments([]);
    }

    const userNodeId = createId('msg');
    const now = Date.now();

    let baseConv: Conversation;
    let parentId: string | null = null;

    if (activeConversation) {
      baseConv = activeConversation;
      const thread = getActiveThread(baseConv);
      parentId = thread.length > 0 ? thread[thread.length - 1].id : null;
    } else {
      const newConv = createEmptyConversation({
        title: deriveChatTitle(text || currentAttachments[0]?.name || 'New chat'),
        modelId: selectedModel,
        projectId: activeProjectId,
        gptId: activeGptId,
        isTemporary: false,
        now,
      });
      baseConv = newConv;
      setActiveConversationId(newConv.id);
    }

    if (baseConv.rootNodeIds.length === 0 && !baseConv.isTemporary) {
      baseConv = {
        ...baseConv,
        title: deriveChatTitle(text || currentAttachments[0]?.name || 'New chat'),
      };
    }

    const updatedConv = appendMessageNode(baseConv, parentId, {
      id: userNodeId,
      role: 'user',
      content: text,
      attachments: currentAttachments.length > 0 ? currentAttachments : undefined,
      createdAt: now,
    });

    await streamAssistantReply(updatedConv, userNodeId);
  };

  const handleEditUserMessage = async (nodeId: string, newContent: string) => {
    if (!activeConversation || isStreaming) return;
    const { conversation: branched, newNodeId } = createEditedUserBranch(
      activeConversation,
      nodeId,
      newContent
    );
    await streamAssistantReply(branched, newNodeId);
  };

  const handleRegenerateMessage = async (assistantNodeId: string, modelOverride?: ModelId) => {
    if (!activeConversation || isStreaming) return;
    const node = activeConversation.nodes[assistantNodeId];
    if (!node || !node.parentId) return;
    await streamAssistantReply(activeConversation, node.parentId, modelOverride);
  };

  const handleRunUnlockedTask = async (
    assistantNodeId: string,
    authTokenOverride?: string
  ) => {
    if (!activeConversation || isStreaming) return;
    const node = activeConversation.nodes[assistantNodeId];
    if (!node || !node.parentId) return;
    await streamAssistantReply(activeConversation, node.parentId, node.modelId, {
      authTokenOverride,
      replaceAssistantNodeId: assistantNodeId,
    });
  };

  const handleSwitchBranch = (nodeId: string, direction: 'prev' | 'next') => {
    if (!activeConversation) return;
    updateTargetConversation(activeConversation.id, isTemporary, (prev) =>
      switchBranch(prev, nodeId, direction)
    );
  };

  const handleFeedback = (nodeId: string, feedback: 'up' | 'down' | null) => {
    if (!activeConversation) return;
    updateTargetConversation(activeConversation.id, isTemporary, (prev) =>
      updateMessageNode(prev, nodeId, (n) => ({ ...n, feedback }))
    );
  };

  const handleOpenCodeInCanvas = (code: string, language: string) => {
    if (!activeConversation) return;
    const artId = createId('art');
    const title = `Snippet.${language === 'typescript' ? 'ts' : language || 'txt'}`;
    updateTargetConversation(activeConversation.id, isTemporary, (prev) =>
      upsertCanvasArtifact(prev, artId, { title, language, content: code }, true)
    );
    setActiveArtifactId(artId);
    setCanvasOpen(true);
    setDesktopSidebarOpen(false);
  };

  const handleAskCanvasEdit = async (instruction: string) => {
    if (!activeConversation || !activeArtifact || isStreaming) return;
    const thread = getActiveThread(activeConversation);
    const parentId = thread.length > 0 ? thread[thread.length - 1].id : null;
    const userNodeId = createId('msg');
    const updatedConv = appendMessageNode(activeConversation, parentId, {
      id: userNodeId,
      role: 'user',
      content: instruction,
      createdAt: Date.now(),
    });
    await streamAssistantReply(updatedConv, userNodeId, undefined, {
      forceCanvas: true,
      canvasEditTargetId: activeArtifact.id,
    });
  };

  const handleSelectModel = (modelId: ModelId) => {
    setSelectedProvider(null);
    setSelectedProviderModel(null);
    setSelectedModel(modelId);
    if (activeConversation) {
      updateTargetConversation(activeConversation.id, isTemporary, (prev) => ({
        ...prev,
        modelId,
      }));
    }
  };

  const handleVoiceAppendTurn = (userText: string, assistantText: string) => {
    const now = Date.now();
    const uId = createId('msg');
    const aId = createId('msg');

    if (activeConversation) {
      const thread = getActiveThread(activeConversation);
      const parentId = thread.length > 0 ? thread[thread.length - 1].id : null;
      updateTargetConversation(activeConversation.id, isTemporary, (prev) => {
        let next = appendMessageNode(prev, parentId, {
          id: uId,
          role: 'user',
          content: userText,
          createdAt: now,
        });
        next = appendMessageNode(next, uId, {
          id: aId,
          role: 'assistant',
          content: assistantText,
          modelId: effectiveModelId,
          createdAt: now + 100,
        });
        return next;
      });
    } else {
      let conv = createEmptyConversation({
        title: deriveChatTitle(userText),
        modelId: selectedModel,
        projectId: activeProjectId,
        gptId: activeGptId,
        now,
      });
      conv = appendMessageNode(conv, null, {
        id: uId,
        role: 'user',
        content: userText,
        createdAt: now,
      });
      conv = appendMessageNode(conv, uId, {
        id: aId,
        role: 'assistant',
        content: assistantText,
        modelId: selectedModel,
        createdAt: now + 100,
      });
      setConversations((prev) => [conv, ...prev]);
      setActiveConversationId(conv.id);
    }
  };

  const shareTarget = shareConversationId
    ? conversations.find((c) => c.id === shareConversationId) ?? null
    : null;

  const archivedConversations = conversations.filter((c) => c.archived);

  return (
    <div className="h-screen w-full flex overflow-hidden bg-white dark:bg-[#212121] text-[#0D0D0D] dark:text-[#ECECEC]">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        conversations={conversations}
        activeConversationId={activeConversation?.id ?? null}
        projects={projects}
        activeProjectId={activeProjectId}
        gpts={allGpts}
        settings={settings}
        onSelectConversation={(id) => {
          setTemporaryConv(null);
          setActiveConversationId(id);
          setCanvasOpen(false);
          setActiveArtifactId(null);
          if (isMobile) setSidebarOpen(false);
        }}
        onNewChat={handleNewChat}
        onOpenSearch={() => setSearchModalOpen(true)}
        onOpenExploreGpts={() => setExploreGptsOpen(true)}
        onOpenLibrary={() => setLibraryOpen(true)}
        onOpenTaskHistory={() => setTaskHistoryOpen(true)}
        onOpenNewProject={() => setProjectModalOpen(true)}
        onSelectProject={(projId) => {
          setActiveProjectId(projId);
          setActiveConversationId(null);
          setTemporaryConv(null);
        }}
        onRenameConversation={(id, title) =>
          setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, title } : c)))
        }
        onTogglePin={(id) =>
          setConversations((prev) =>
            prev.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c))
          )
        }
        onArchiveConversation={(id) => {
          setConversations((prev) =>
            prev.map((c) => (c.id === id ? { ...c, archived: true } : c))
          );
          if (activeConversationId === id) setActiveConversationId(null);
        }}
        onDeleteConversation={(id) => {
          setConversations((prev) => prev.filter((c) => c.id !== id));
          if (activeConversationId === id) setActiveConversationId(null);
        }}
        onMoveToProject={(id, projectId) =>
          setConversations((prev) =>
            prev.map((c) => (c.id === id ? { ...c, projectId } : c))
          )
        }
        onShareConversation={(id) => setShareConversationId(id)}
        onOpenSettings={(tab) => {
          if (tab) setSettingsTab(tab);
          setSettingsOpen(true);
        }}
        googleUser={googleUser}
        onGoogleSignIn={handleGoogleSignIn}
        onGoogleSignOut={() => void handleGoogleSignOut()}
        hydrated={hydrated}
      />

      {/* Main Content + Optional Split Canvas */}
      <div className="flex-1 flex min-w-0 h-full overflow-hidden">
        <main className="flex-1 flex flex-col min-w-0 h-full">
          <TopBar
            sidebarOpen={sidebarOpen}
            onOpenSidebar={() => setSidebarOpen(true)}
            onNewChat={() => handleNewChat()}
            selectedModel={effectiveModelId}
            onSelectModel={handleSelectModel}
            providerOptions={providerCatalog}
            selectedProvider={selectedProvider}
            selectedProviderModel={selectedProviderModel}
            onSelectProvider={(providerId, modelId) => {
              setSelectedProvider(providerId);
              setSelectedProviderModel(modelId);
            }}
            isTemporary={isTemporary}
            onToggleTemporary={handleToggleTemporary}
            hasMessages={activeThread.length > 0}
            onOpenShare={() => {
              if (activeConversation && !isTemporary) {
                setShareConversationId(activeConversation.id);
              }
            }}
            hasArtifact={artifactList.length > 0}
            canvasOpen={canvasOpen}
            onToggleCanvas={() => {
              if (!activeArtifactId && artifactList[0]) {
                setActiveArtifactId(artifactList[0].id);
              }
              setCanvasOpen((v) => {
                const next = !v;
                if (next) setDesktopSidebarOpen(false);
                return next;
              });
            }}
            activeGpt={activeGpt}
            activeProject={activeProject}
            subscriber={subscriberSession?.user ?? null}
            onOpenSubscriberAuth={() => {
              setPendingUnlockNodeId(null);
              setSubscriberAuthModalOpen(true);
            }}
          />

          {activeThread.length === 0 ? (
            /* Empty / Welcome State */
            <div className="flex-1 flex flex-col items-center justify-center px-4 pb-12">
              <div className="w-full max-w-[768px] space-y-6">
                {isTemporary ? (
                  <div className="text-center space-y-2 max-w-md mx-auto">
                    <h1 className="text-[28px] font-semibold tracking-tight text-[#0D0D0D] dark:text-white">
                      Temporary Chat
                    </h1>
                    <p className="text-sm text-[#5D5D5D] dark:text-[#B4B4B4]">
                      This chat won&apos;t appear in your history, use or update Hoziana&apos;s
                      memory, or be used to train our models.
                    </p>
                  </div>
                ) : activeGpt ? (
                  <div className="text-center space-y-2 max-w-lg mx-auto">
                    <div
                      className="w-12 h-12 rounded-full mx-auto flex items-center justify-center text-lg font-semibold text-white"
                      style={{ backgroundColor: activeGpt.accentColor }}
                    >
                      {activeGpt.name.slice(0, 1)}
                    </div>
                    <h1 className="text-2xl font-semibold tracking-tight text-[#0D0D0D] dark:text-white">
                      {activeGpt.name}
                    </h1>
                    <p className="text-sm text-[#5D5D5D] dark:text-[#B4B4B4]">
                      {activeGpt.description}
                    </p>
                  </div>
                ) : (
                  <h1 className="text-center text-[28px] sm:text-[32px] font-semibold tracking-tight text-[#0D0D0D] dark:text-white">
                    {activeProject ? activeProject.name : 'What can I help with?'}
                  </h1>
                )}

                <ChatComposer
                  value={composerValue}
                  onChange={setComposerValue}
                  attachments={attachments}
                  onAddAttachments={(atts) => setAttachments((prev) => [...prev, ...atts])}
                  onRemoveAttachment={(id) =>
                    setAttachments((prev) => prev.filter((a) => a.id !== id))
                  }
                  webSearch={webSearch}
                  onToggleWebSearch={() => setWebSearch((v) => !v)}
                  reasonMode={reasonMode}
                  onToggleReasonMode={() => setReasonMode((v) => !v)}
                  deepResearch={deepResearch}
                  onToggleDeepResearch={() => setDeepResearch((v) => !v)}
                  canvasMode={canvasMode}
                  onToggleCanvasMode={() => setCanvasMode((v) => !v)}
                  isStreaming={isStreaming}
                  onSend={() => void handleSendMessage()}
                  onStop={() => abortRef.current?.abort()}
                  onOpenVoiceMode={() => setVoiceModalOpen(true)}
                  centered
                />

                {/* Starter Prompts */}
                {settings.showFollowUpSuggestions && (
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    {activeGpt
                      ? activeGpt.starterPrompts.map((sp) => (
                          <button
                            key={sp}
                            type="button"
                            onClick={() => void handleSendMessage(sp)}
                            className="px-3.5 py-2 rounded-full border border-[#E5E5E5] dark:border-[#3A3A3A] bg-white dark:bg-[#262626] hover:bg-[#F7F7F7] dark:hover:bg-[#303030] text-xs font-medium text-[#5D5D5D] dark:text-[#D4D4D4] transition-colors"
                          >
                            {sp}
                          </button>
                        ))
                      : QUICK_PROMPTS.map((qp) => (
                          <button
                            key={qp.label}
                            type="button"
                            onClick={() => setComposerValue(qp.prompt)}
                            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-[#E5E5E5] dark:border-[#3A3A3A] bg-white dark:bg-[#262626] hover:bg-[#F7F7F7] dark:hover:bg-[#303030] text-xs font-medium text-[#5D5D5D] dark:text-[#D4D4D4] transition-colors whitespace-nowrap"
                          >
                            {qp.icon}
                            <span>{qp.label}</span>
                          </button>
                        ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Active Conversation Thread */
            <>
              <MessageList
                conversation={activeConversation!}
                isStreaming={isStreaming}
                streamingNodeId={streamingNodeId}
                showLineNumbers={settings.showCodeLineNumbers}
                voice={settings.voice}
                onSwitchBranch={handleSwitchBranch}
                onEditUserMessage={(id, text) => void handleEditUserMessage(id, text)}
                onRegenerateMessage={(id, modelId) =>
                  void handleRegenerateMessage(id, modelId)
                }
                onFeedback={handleFeedback}
                onOpenArtifact={(artId) => {
                  setActiveArtifactId(artId);
                  setCanvasOpen(true);
                  setDesktopSidebarOpen(false);
                }}
                onOpenCodeInCanvas={handleOpenCodeInCanvas}
                subscriber={subscriberSession?.user ?? null}
                onOpenSubscriberLogin={(id) => {
                  setPendingUnlockNodeId(id);
                  setSubscriberAuthModalOpen(true);
                }}
                onRunUnlockedTask={(id) => void handleRunUnlockedTask(id)}
              />

              <div className="px-4 pb-3 pt-1 shrink-0 bg-white dark:bg-[#212121]">
                <ChatComposer
                  value={composerValue}
                  onChange={setComposerValue}
                  attachments={attachments}
                  onAddAttachments={(atts) => setAttachments((prev) => [...prev, ...atts])}
                  onRemoveAttachment={(id) =>
                    setAttachments((prev) => prev.filter((a) => a.id !== id))
                  }
                  webSearch={webSearch}
                  onToggleWebSearch={() => setWebSearch((v) => !v)}
                  reasonMode={reasonMode}
                  onToggleReasonMode={() => setReasonMode((v) => !v)}
                  deepResearch={deepResearch}
                  onToggleDeepResearch={() => setDeepResearch((v) => !v)}
                  canvasMode={canvasMode}
                  onToggleCanvasMode={() => setCanvasMode((v) => !v)}
                  isStreaming={isStreaming}
                  onSend={() => void handleSendMessage()}
                  onStop={() => abortRef.current?.abort()}
                  onOpenVoiceMode={() => setVoiceModalOpen(true)}
                />
                <p className="text-center text-[11.5px] text-[#737373] dark:text-[#9B9B9B] mt-2">
                  Hoziana can make mistakes. Check important info.
                </p>
              </div>
            </>
          )}
        </main>

        {/* Split-Pane Canvas Editor */}
        {canvasOpen && activeArtifact && activeConversation && (
          <CanvasPanel
            artifact={activeArtifact}
            isStreaming={isStreaming}
            onUpdateContent={(newContent) => {
              updateTargetConversation(activeConversation.id, isTemporary, (prev) =>
                upsertCanvasArtifact(
                  prev,
                  activeArtifact.id,
                  {
                    title: activeArtifact.title,
                    language: activeArtifact.language,
                    content: newContent,
                  },
                  false
                )
              );
            }}
            onStepVersion={(dir) => {
              updateTargetConversation(activeConversation.id, isTemporary, (prev) => {
                const art = prev.artifacts[activeArtifact.id];
                if (!art) return prev;
                const nextIdx =
                  dir === 'undo'
                    ? Math.max(0, art.versionIndex - 1)
                    : Math.min(art.versions.length - 1, art.versionIndex + 1);
                return {
                  ...prev,
                  artifacts: {
                    ...prev.artifacts,
                    [art.id]: {
                      ...art,
                      versionIndex: nextIdx,
                      content: art.versions[nextIdx],
                    },
                  },
                };
              });
            }}
            onAskEdit={(inst) => void handleAskCanvasEdit(inst)}
            onClose={() => setCanvasOpen(false)}
          />
        )}
      </div>

      {/* Modals */}
      {voiceModalOpen && (
        <VoiceModeModal
          isOpen={voiceModalOpen}
          voice={settings.voice}
          modelId={effectiveModelId}
          onClose={() => setVoiceModalOpen(false)}
          onAppendTurn={handleVoiceAppendTurn}
        />
      )}

      <ExploreGptsModal
        isOpen={exploreGptsOpen}
        gpts={allGpts}
        onClose={() => setExploreGptsOpen(false)}
        onSelectGpt={(gptId) => handleNewChat({ gptId, projectId: null })}
        onCreateGpt={(gpt) => setUserGpts((prev) => [gpt, ...prev])}
      />

      <SearchChatsModal
        isOpen={searchModalOpen}
        conversations={conversations}
        onClose={() => setSearchModalOpen(false)}
        onSelectConversation={(id) => {
          setTemporaryConv(null);
          setActiveConversationId(id);
        }}
        onNewChat={() => handleNewChat()}
      />

      <LibraryModal
        isOpen={libraryOpen}
        conversations={conversations}
        onClose={() => setLibraryOpen(false)}
        onOpenArtifactInChat={(convId, artId) => {
          setTemporaryConv(null);
          setActiveConversationId(convId);
          setActiveArtifactId(artId);
          setCanvasOpen(true);
        }}
        onOpenConversation={(convId) => {
          setTemporaryConv(null);
          setActiveConversationId(convId);
        }}
      />

      <TaskHistoryModal
        isOpen={taskHistoryOpen}
        entries={taskHistory}
        conversations={conversations}
        onClose={() => setTaskHistoryOpen(false)}
        onOpenConversation={(convId) => {
          setTemporaryConv(null);
          setActiveConversationId(convId);
        }}
        onRemoveEntry={(id) => setTaskHistory(removeTaskHistoryEntry(id))}
        onClearAll={() => setTaskHistory(clearTaskHistory())}
      />

      <ProjectModal
        isOpen={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        onCreateProject={(proj) => {
          setProjects((prev) => [proj, ...prev]);
          setActiveProjectId(proj.id);
          setActiveConversationId(null);
        }}
      />

      <ShareModal
        conversation={shareTarget}
        onClose={() => setShareConversationId(null)}
      />

      <SettingsModal
        isOpen={settingsOpen}
        activeTab={settingsTab}
        onChangeTab={setSettingsTab}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
        customInstructions={customInstructions}
        onUpdateCustomInstructions={setCustomInstructions}
        memories={memories}
        onAddMemory={(item) => setMemories((prev) => [item, ...prev])}
        onDeleteMemory={(id) => setMemories((prev) => prev.filter((m) => m.id !== id))}
        archivedConversations={archivedConversations}
        onUnarchiveConversation={(id) =>
          setConversations((prev) =>
            prev.map((c) => (c.id === id ? { ...c, archived: false } : c))
          )
        }
        onDeleteConversation={(id) =>
          setConversations((prev) => prev.filter((c) => c.id !== id))
        }
        onExportAllChats={() => {
          const blob = new Blob([JSON.stringify(conversations, null, 2)], {
            type: 'application/json',
          });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'hoziana-conversations-export.json';
          a.click();
          URL.revokeObjectURL(url);
        }}
        onClearAllChats={() => {
          setConversations([]);
          setActiveConversationId(null);
        }}
        selectedModel={effectiveModelId}
        onSelectModel={handleSelectModel}
        providerOptions={providerCatalog}
        selectedProvider={selectedProvider}
        selectedProviderModel={selectedProviderModel}
        onSelectProvider={(providerId, modelId) => {
          setSelectedProvider(providerId);
          setSelectedProviderModel(modelId);
        }}
      />

      <SubscriberAuthModal
        isOpen={subscriberAuthModalOpen}
        googleUser={googleUser}
        onGoogleSignIn={handleGoogleSignIn}
        subscriber={subscriberSession?.user ?? null}
        pendingTaskNotice={Boolean(pendingUnlockNodeId)}
        onClose={() => {
          setSubscriberAuthModalOpen(false);
          setPendingUnlockNodeId(null);
        }}
        onAuthenticated={({ token, user }) => {
          setSubscriberSession({ token, user });
          const targetNodeId = pendingUnlockNodeId;
          setPendingUnlockNodeId(null);
          if (targetNodeId) {
            void handleRunUnlockedTask(targetNodeId, token);
          }
        }}
        onSignOut={() => {
          setSubscriberSession(null);
          setPendingUnlockNodeId(null);
          void fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
        }}
      />
    </div>
  );
}
