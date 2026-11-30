'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  ExternalLink,
  Eye,
  FileCode2,
  FileText,
  Globe,
  KeyRound,
  Loader2,
  Mail,
  MessageCircle,
  Pencil,
  RotateCcw,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AuthenticatedSubscriber,
  CanvasArtifact,
  Conversation,
  MessageNode,
  ModelId,
  VoiceName,
} from '@/lib/types';
import { CHAT_MODELS, getActiveThread, getSiblingInfo } from '@/lib/chat-utils';
import { ChatGPTLogo } from './ChatGPTLogo';
import MarkdownRenderer from './MarkdownRenderer';

interface MessageListProps {
  conversation: Conversation;
  isStreaming: boolean;
  streamingNodeId: string | null;
  showLineNumbers: boolean;
  voice: VoiceName;
  onSwitchBranch: (nodeId: string, direction: 'prev' | 'next') => void;
  onEditUserMessage: (nodeId: string, newContent: string) => void;
  onRegenerateMessage: (assistantNodeId: string, modelId?: ModelId) => void;
  onFeedback: (nodeId: string, feedback: 'up' | 'down' | null) => void;
  onOpenArtifact: (artifactId: string) => void;
  onOpenCodeInCanvas: (code: string, language: string) => void;
  subscriber: AuthenticatedSubscriber | null;
  onOpenSubscriberLogin: (assistantNodeId: string) => void;
  onRunUnlockedTask: (assistantNodeId: string) => void;
}

export default function MessageList({
  conversation,
  isStreaming,
  streamingNodeId,
  showLineNumbers,
  voice,
  onSwitchBranch,
  onEditUserMessage,
  onRegenerateMessage,
  onFeedback,
  onOpenArtifact,
  onOpenCodeInCanvas,
  subscriber,
  onOpenSubscriberLogin,
  onRunUnlockedTask,
}: MessageListProps) {
  const thread = getActiveThread(conversation);
  const bottomRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedThoughts, setExpandedThoughts] = useState<Record<string, boolean>>({});
  const [expandedSourcesId, setExpandedSourcesId] = useState<string | null>(null);
  const [regenMenuId, setRegenMenuId] = useState<string | null>(null);
  const [openedWhatsAppMap, setOpenedWhatsAppMap] = useState<Record<string, boolean>>({});
  const [emailInputs, setEmailInputs] = useState<Record<string, string>>({});
  const [emailErrors, setEmailErrors] = useState<Record<string, string>>({});

  // TTS audio playback state
  const [playingNodeId, setPlayingNodeId] = useState<string | null>(null);
  const [loadingTtsId, setLoadingTtsId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const lastHasPayment = Boolean(thread[thread.length - 1]?.developerPayment);
  const prevConvIdRef = useRef<string>(conversation.id);
  const prevLenRef = useRef<number>(thread.length);
  const prevHasPaymentRef = useRef<boolean>(lastHasPayment);

  useEffect(() => {
    const convChanged = prevConvIdRef.current !== conversation.id;
    const grew = thread.length > prevLenRef.current;
    const paymentAppeared = !prevHasPaymentRef.current && lastHasPayment;
    prevConvIdRef.current = conversation.id;
    prevLenRef.current = thread.length;
    prevHasPaymentRef.current = lastHasPayment;

    if (convChanged) {
      if (thread.length > 2) {
        bottomRef.current?.scrollIntoView({ behavior: 'auto' });
      } else if (containerRef.current) {
        containerRef.current.scrollTop = 0;
      }
      return;
    }

    if (isStreaming || grew || paymentAppeared) {
      bottomRef.current?.scrollIntoView({ behavior: isStreaming ? 'auto' : 'smooth' });
    }
  }, [conversation.id, thread.length, isStreaming, lastHasPayment]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleReadAloud = async (node: MessageNode) => {
    if (playingNodeId === node.id) {
      audioRef.current?.pause();
      audioRef.current = null;
      setPlayingNodeId(null);
      return;
    }

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    setLoadingTtsId(node.id);
    try {
      const resp = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: node.content, voice }),
      });
      const data = (await resp.json()) as { audioBase64?: string; error?: string };
      if (!data.audioBase64) {
        setLoadingTtsId(null);
        return;
      }
      const audio = new Audio(`data:audio/wav;base64,${data.audioBase64}`);
      audioRef.current = audio;
      setPlayingNodeId(node.id);
      audio.onended = () => {
        setPlayingNodeId(null);
        audioRef.current = null;
      };
      audio.onerror = () => {
        setPlayingNodeId(null);
        audioRef.current = null;
      };
      await audio.play();
    } catch {
      setPlayingNodeId(null);
    } finally {
      setLoadingTtsId(null);
    }
  };

  return (
    <div ref={containerRef} className="flex-1 overflow-y-auto px-4 md:px-6 py-4">
      <div className="max-w-[768px] mx-auto space-y-6 pb-8">
        {thread.map((node) => {
          const sibling = getSiblingInfo(conversation, node.id);
          const isUser = node.role === 'user';
          const isNodeStreaming = isStreaming && streamingNodeId === node.id;
          const artifact: CanvasArtifact | undefined = node.canvasArtifactId
            ? conversation.artifacts[node.canvasArtifactId]
            : undefined;

          if (isUser) {
            const isEditing = editingId === node.id;
            return (
              <div key={node.id} className="group flex flex-col items-end">
                {node.attachments && node.attachments.length > 0 && (
                  <div className="flex flex-wrap justify-end gap-2 mb-2 max-w-[85%]">
                    {node.attachments.map((att) =>
                      att.kind === 'image' && att.dataUrl ? (
                        <img
                          key={att.id}
                          src={att.dataUrl}
                          alt={att.name}
                          className="max-h-48 rounded-2xl border border-[#E5E5E5] dark:border-[#3A3A3A] object-cover"
                        />
                      ) : (
                        <div
                          key={att.id}
                          className="flex items-center gap-2 px-3 py-2 rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#F9F9F9] dark:bg-[#2A2A2A] text-xs"
                        >
                          <FileText className="w-4 h-4 text-[#5D5D5D] dark:text-[#B4B4B4]" />
                          <span className="truncate max-w-[180px]">{att.name}</span>
                        </div>
                      )
                    )}
                  </div>
                )}

                {isEditing ? (
                  <div className="w-full rounded-2xl border border-[#D4D4D4] dark:border-[#4A4A4A] bg-[#F4F4F4] dark:bg-[#2F2F2F] p-3">
                    <textarea
                      value={editDraft}
                      onChange={(e) => setEditDraft(e.target.value)}
                      rows={3}
                      aria-label="Edit message text"
                      className="w-full resize-none bg-transparent text-[15px] leading-6 text-[#0D0D0D] dark:text-[#ECECEC] focus:outline-none"
                    />
                    <div className="flex justify-end gap-2 mt-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-white dark:bg-[#212121] border border-[#E5E5E5] dark:border-[#424242] text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#F9F9F9]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (editDraft.trim()) {
                            onEditUserMessage(node.id, editDraft.trim());
                            setEditingId(null);
                          }
                        }}
                        className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-[#0D0D0D] text-white dark:bg-white dark:text-[#0D0D0D] hover:opacity-90"
                      >
                        Send
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="max-w-[85%] sm:max-w-[75%] rounded-[24px] bg-[#F4F4F4] dark:bg-[#2F2F2F] px-5 py-3 text-[15.5px] leading-[1.6] text-[#0D0D0D] dark:text-[#ECECEC] whitespace-pre-wrap">
                      {node.content}
                    </div>

                    <div className="flex items-center gap-1 mt-1.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                      {sibling.total > 1 && (
                        <div className="flex items-center gap-0.5 mr-1 text-xs text-[#5D5D5D] dark:text-[#B4B4B4] tabular-nums">
                          <button
                            type="button"
                            disabled={sibling.index <= 1}
                            onClick={() => onSwitchBranch(node.id, 'prev')}
                            className="p-1 rounded hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] disabled:opacity-30"
                            aria-label="Previous message version"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                          <span>
                            {sibling.index} / {sibling.total}
                          </span>
                          <button
                            type="button"
                            disabled={sibling.index >= sibling.total}
                            onClick={() => onSwitchBranch(node.id, 'next')}
                            className="p-1 rounded hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] disabled:opacity-30"
                            aria-label="Next message version"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => handleCopy(node.id, node.content)}
                        className="p-1.5 rounded-lg text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] hover:text-[#0D0D0D] dark:hover:text-white"
                        aria-label="Copy message"
                        title="Copy"
                      >
                        {copiedId === node.id ? (
                          <Check className="w-4 h-4 text-[#10A37F]" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(node.id);
                          setEditDraft(node.content);
                        }}
                        className="p-1.5 rounded-lg text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] hover:text-[#0D0D0D] dark:hover:text-white"
                        aria-label="Edit message"
                        title="Edit message"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          }

          // Assistant turn
          const showThoughtBlock = Boolean(node.thought && node.thought.trim().length > 0);
          const thoughtOpen = expandedThoughts[node.id] ?? isNodeStreaming;

          return (
            <div key={node.id} className="group flex items-start gap-4">
              <div className="w-8 h-8 rounded-full border border-[#E5E5E5] dark:border-[#3A3A3A] bg-white dark:bg-[#212121] flex items-center justify-center shrink-0 mt-0.5">
                <ChatGPTLogo className="w-[18px] h-[18px] text-[#0D0D0D] dark:text-[#ECECEC]" />
              </div>

              <div className="flex-1 min-w-0">
                {/* Collapsible Reasoning / Thought Trace */}
                {showThoughtBlock && (
                  <div className="mb-3">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedThoughts((prev) => ({ ...prev, [node.id]: !thoughtOpen }))
                      }
                      aria-expanded={thoughtOpen}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5D5D5D] dark:text-[#B4B4B4] hover:text-[#0D0D0D] dark:hover:text-white py-1"
                    >
                      <span>
                        {isNodeStreaming && !node.content
                          ? 'Thinking...'
                          : `Thought for ${node.thoughtDurationSec ?? 2} seconds`}
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform ${
                          thoughtOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {thoughtOpen && (
                      <div className="mt-1.5 rounded-xl border border-[#EBEBEB] dark:border-[#353535] bg-[#FAFAFA] dark:bg-[#1B1B1B] px-3.5 py-2.5 text-xs leading-5 text-[#5D5D5D] dark:text-[#A3A3A3] whitespace-pre-wrap">
                        {node.thought}
                      </div>
                    )}
                  </div>
                )}

                {/* Main Response */}
                {isNodeStreaming && !node.content && !showThoughtBlock ? (
                  <div className="flex items-center gap-2 py-2 text-sm text-[#737373] dark:text-[#9B9B9B]">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Thinking...</span>
                  </div>
                ) : node.isError ? (
                  <div className="rounded-xl border border-[#FCA5A5] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2C1515] px-4 py-3 text-sm text-[#B91C1C] dark:text-[#FCA5A5]">
                    {node.content}
                  </div>
                ) : (
                  <MarkdownRenderer
                    content={node.content}
                    showLineNumbers={showLineNumbers}
                    onOpenCodeInCanvas={onOpenCodeInCanvas}
                  />
                )}

                {/* Inline Canvas Artifact Card */}
                {artifact && (
                  <button
                    type="button"
                    onClick={() => onOpenArtifact(artifact.id)}
                    className="mt-3 w-full max-w-md flex items-center justify-between gap-3 rounded-2xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#F9F9F9] dark:bg-[#2A2A2A] hover:bg-[#F2F2F2] dark:hover:bg-[#323232] px-4 py-3 text-left transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#212121] border border-[#E5E5E5] dark:border-[#3A3A3A] flex items-center justify-center shrink-0">
                        <FileCode2 className="w-4 h-4 text-[#10A37F]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#0D0D0D] dark:text-white truncate">
                          {artifact.title}
                        </div>
                        <div className="text-xs text-[#737373] dark:text-[#9B9B9B]">
                          Canvas · {artifact.language} · Click to open
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#737373] shrink-0" />
                  </button>
                )}

                {/* Built Website Preview & Editor Cards */}
                {!isNodeStreaming &&
                  !node.isError &&
                  node.generatedSites &&
                  node.generatedSites.length > 0 && (
                    <div className="mt-3 space-y-2.5">
                      {node.generatedSites.map((site) => {
                        const copyFullUrl = (keySuffix: string, path: string) => {
                          const fullUrl =
                            typeof window !== 'undefined'
                              ? `${window.location.origin}${path}`
                              : path;
                          void handleCopy(`${node.id}-${site.siteId}-${keySuffix}`, fullUrl);
                        };
                        const previewCopyId = `${node.id}-${site.siteId}-preview`;
                        const editorCopyId = `${node.id}-${site.siteId}-editor`;

                        return (
                          <div
                            key={site.siteId}
                            data-testid="generated-site-card"
                            className="rounded-2xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#F9F9F9] dark:bg-[#262626] p-4 space-y-3"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-start gap-3 min-w-0">
                                <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#212121] border border-[#E5E5E5] dark:border-[#3A3A3A] flex items-center justify-center shrink-0">
                                  <Globe className="w-4 h-4 text-[#10A37F]" />
                                </div>
                                <div className="min-w-0">
                                  <div className="text-sm font-semibold text-[#0D0D0D] dark:text-white truncate">
                                    {site.title}
                                  </div>
                                  {site.description && (
                                    <p className="text-xs text-[#5D5D5D] dark:text-[#B4B4B4] mt-0.5 line-clamp-2">
                                      {site.description}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-white dark:bg-[#212121] px-3 py-2">
                                <a
                                  href={site.previewPath}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  data-testid="generated-site-preview-link"
                                  className="flex items-center gap-2 min-w-0 text-xs font-medium text-[#15803D] dark:text-[#4ADE80] hover:underline"
                                >
                                  <Eye className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate">Open Live Preview</span>
                                  <ArrowUpRight className="w-3 h-3 shrink-0" />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => copyFullUrl('preview', site.previewPath)}
                                  className="p-1 rounded-lg text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] shrink-0"
                                  aria-label="Copy preview URL"
                                  title="Copy full preview link"
                                >
                                  {copiedId === previewCopyId ? (
                                    <Check className="w-3.5 h-3.5 text-[#10A37F]" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </div>

                              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-white dark:bg-[#212121] px-3 py-2">
                                <a
                                  href={site.editorPath}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  data-testid="generated-site-editor-link"
                                  className="flex items-center gap-2 min-w-0 text-xs font-medium text-[#0D0D0D] dark:text-[#ECECEC] hover:underline"
                                >
                                  <Code2 className="w-3.5 h-3.5 shrink-0 text-[#0969DA] dark:text-[#60A5FA]" />
                                  <span className="truncate">Open Code Editor</span>
                                  <ArrowUpRight className="w-3 h-3 shrink-0" />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => copyFullUrl('editor', site.editorPath)}
                                  className="p-1 rounded-lg text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] shrink-0"
                                  aria-label="Copy editor URL"
                                  title="Copy full editor link"
                                >
                                  {copiedId === editorCopyId ? (
                                    <Check className="w-3.5 h-3.5 text-[#10A37F]" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </div>
                            </div>

                            <div className="text-[11px] font-mono text-[#737373] dark:text-[#9B9B9B] space-y-0.5 truncate">
                              <div className="truncate">Preview: {site.previewPath}</div>
                              <div className="truncate">Editor: {site.editorPath}</div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                {/* Developer Annual Subscription Gate (50,000 FRW / year + User ID Login) */}
                {!isNodeStreaming &&
                  !node.isError &&
                  node.developerPayment &&
                  (node.developerPayment.whatsappUrl.startsWith('https://wa.me/') ||
                    node.developerPayment.whatsappUrl.startsWith('https://api.whatsapp.com/')) &&
                  (node.developerPayment.status === 'paid' ? (
                    <div
                      data-testid="developer-payment-paid-receipt"
                      className="mt-4 rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#FAFAFA] dark:bg-[#262626] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2 text-xs text-[#5D5D5D] dark:text-[#B4B4B4] min-w-0">
                        <Check className="w-4 h-4 text-[#16A34A] shrink-0" />
                        <span className="font-medium text-[#0D0D0D] dark:text-[#ECECEC] truncate">
                          {node.developerPayment.paidLabel ||
                            `Annual access active · ${node.developerPayment.developerName}`}
                        </span>
                      </div>
                      <a
                        href={node.developerPayment.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#15803D] dark:text-[#4ADE80] hover:underline whitespace-nowrap shrink-0"
                      >
                        <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>Support on WhatsApp</span>
                        <ArrowUpRight className="w-3 h-3 shrink-0" />
                      </a>
                    </div>
                  ) : subscriber ? (
                    <div
                      data-testid="developer-payment-unlocked-card"
                      className="mt-4 rounded-2xl border border-[#BBF7D0] dark:border-[#166534] bg-[#F0FDF4] dark:bg-[#14291D] p-4 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="text-xs text-[#15803D] dark:text-[#4ADE80] font-medium">
                        Signed in as <span className="font-mono">{subscriber.userId}</span> ({subscriber.email})
                      </div>
                      <button
                        type="button"
                        data-testid="run-unlocked-task-btn"
                        disabled={isStreaming}
                        onClick={() => onRunUnlockedTask(node.id)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-medium whitespace-nowrap shrink-0"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Run this task now</span>
                      </button>
                    </div>
                  ) : (
                    (() => {
                      const typedEmail = (emailInputs[node.id] || '').trim();
                      let computedWhatsAppUrl = node.developerPayment.whatsappUrl;
                      if (typedEmail) {
                        try {
                          const parsed = new URL(node.developerPayment.whatsappUrl);
                          if (
                            parsed.protocol === 'https:' &&
                            (parsed.hostname === 'wa.me' || parsed.hostname === 'api.whatsapp.com')
                          ) {
                            const existingText = parsed.searchParams.get('text') || '';
                            parsed.searchParams.set(
                              'text',
                              `${existingText} Email: ${typedEmail}`.slice(0, 400)
                            );
                            computedWhatsAppUrl = parsed.toString();
                          }
                        } catch {
                          computedWhatsAppUrl = node.developerPayment.whatsappUrl;
                        }
                      }

                      return (
                        <div
                          data-testid="developer-payment-card"
                          className="mt-4 rounded-2xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#F9F9F9] dark:bg-[#262626] p-4 space-y-3.5"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="text-sm font-semibold text-[#0D0D0D] dark:text-[#ECECEC]">
                              {node.developerPayment.title}
                            </div>
                            <p className="text-xs leading-5 text-[#5D5D5D] dark:text-[#B4B4B4]">
                              {node.developerPayment.description}
                            </p>
                          </div>

                          <div className="space-y-2">
                            <label
                              htmlFor={`req-email-${node.id}`}
                              className="block text-xs font-medium text-[#0D0D0D] dark:text-[#ECECEC]"
                            >
                              Your email (sent to developer to create your User ID &amp; Password)
                            </label>
                            <div className="relative">
                              <Mail className="w-4 h-4 text-[#737373] absolute left-3 top-1/2 -translate-y-1/2" />
                              <input
                                id={`req-email-${node.id}`}
                                type="email"
                                value={emailInputs[node.id] || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setEmailInputs((prev) => ({ ...prev, [node.id]: val }));
                                  if (emailErrors[node.id]) {
                                    setEmailErrors((prev) => ({ ...prev, [node.id]: '' }));
                                  }
                                }}
                                placeholder="name@example.com"
                                className="w-full rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-white dark:bg-[#212121] pl-9 pr-3.5 py-2 text-xs sm:text-sm text-[#0D0D0D] dark:text-white placeholder:text-[#8E8E8E] focus:outline-none focus:border-[#16A34A]"
                              />
                            </div>
                            {emailErrors[node.id] && (
                              <p className="text-xs text-[#DC2626] dark:text-[#F87171]">
                                {emailErrors[node.id]}
                              </p>
                            )}
                            {openedWhatsAppMap[node.id] &&
                              node.developerPayment.whatsappOpenedHint && (
                                <p className="flex items-center gap-1.5 text-xs font-medium text-[#15803D] dark:text-[#4ADE80]">
                                  <Check className="w-3.5 h-3.5 shrink-0" />
                                  <span>{node.developerPayment.whatsappOpenedHint}</span>
                                </p>
                              )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2.5">
                            <a
                              href={computedWhatsAppUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => {
                                const emailVal = (emailInputs[node.id] || '').trim();
                                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
                                  e.preventDefault();
                                  setEmailErrors((prev) => ({
                                    ...prev,
                                    [node.id]:
                                      'Enter your email address first so the developer can issue your User ID and Password.',
                                  }));
                                  return;
                                }
                                setOpenedWhatsAppMap((prev) => ({ ...prev, [node.id]: true }));
                                void fetch('/api/access-requests', {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json' },
                                  keepalive: true,
                                  body: JSON.stringify({
                                    email: emailVal,
                                    taskSummary: node.developerPayment?.taskSummary || '',
                                  }),
                                }).catch(() => {
                                  // ignore network error while WhatsApp opens
                                });
                              }}
                              aria-label={`${node.developerPayment.buttonLabel} - ${node.developerPayment.developerName}`}
                              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] active:scale-[0.99] text-white text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#262626]"
                            >
                              <MessageCircle className="w-4 h-4 shrink-0" />
                              <span>{node.developerPayment.buttonLabel}</span>
                              <ArrowUpRight className="w-3.5 h-3.5 opacity-85 shrink-0" />
                            </a>

                            <button
                              type="button"
                              data-testid="open-subscriber-login-btn"
                              onClick={() => onOpenSubscriberLogin(node.id)}
                              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#D4D4D4] dark:border-[#4A4A4A] bg-white dark:bg-[#212121] text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#F4F4F4] dark:hover:bg-[#2D2D2D] text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D0D0D] dark:focus-visible:ring-white"
                            >
                              <KeyRound className="w-4 h-4 shrink-0" />
                              <span>
                                {node.developerPayment.loginButtonLabel ||
                                  'Sign in with User ID & Password'}
                              </span>
                            </button>
                          </div>
                        </div>
                      );
                    })()
                  ))}

                {/* Web Search Grounding Sources */}
                {node.sources && node.sources.length > 0 && (
                  <div className="mt-3">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedSourcesId(expandedSourcesId === node.id ? null : node.id)
                      }
                      className="inline-flex items-center gap-2 rounded-full border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#F9F9F9] dark:bg-[#2A2A2A] px-3 py-1 text-xs font-medium text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#F0F0F0] dark:hover:bg-[#333333] transition-colors"
                    >
                      <Globe className="w-3.5 h-3.5 text-[#0969DA] dark:text-[#60A5FA]" />
                      <span>Sources ({node.sources.length})</span>
                    </button>

                    {expandedSourcesId === node.id && (
                      <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {node.sources.map((src, idx) => (
                          <a
                            key={idx}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-between gap-2 rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-white dark:bg-[#262626] px-3 py-2 text-xs hover:border-[#BDBDBD] dark:hover:border-[#525252] transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="font-medium text-[#0D0D0D] dark:text-[#ECECEC] truncate">
                                {src.title}
                              </div>
                              <div className="text-[#737373] dark:text-[#9B9B9B] truncate">
                                {src.domain}
                              </div>
                            </div>
                            <ExternalLink className="w-3.5 h-3.5 text-[#737373] shrink-0" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Assistant Action Bar */}
                {!isNodeStreaming &&
                  node.developerPayment?.status !== 'payment_required' &&
                  node.developerPayment?.status !== 'subscription_required' && (
                  <div className="relative flex items-center gap-1 mt-2 text-[#5D5D5D] dark:text-[#B4B4B4]">
                    {sibling.total > 1 && (
                      <div className="flex items-center gap-0.5 mr-1 text-xs tabular-nums">
                        <button
                          type="button"
                          disabled={sibling.index <= 1}
                          onClick={() => onSwitchBranch(node.id, 'prev')}
                          className="p-1 rounded hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] disabled:opacity-30"
                          aria-label="Previous response version"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <span>
                          {sibling.index} / {sibling.total}
                        </span>
                        <button
                          type="button"
                          disabled={sibling.index >= sibling.total}
                          onClick={() => onSwitchBranch(node.id, 'next')}
                          className="p-1 rounded hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] disabled:opacity-30"
                          aria-label="Next response version"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => handleCopy(node.id, node.content)}
                      className="p-1.5 rounded-lg hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] hover:text-[#0D0D0D] dark:hover:text-white transition-colors"
                      aria-label="Copy response"
                      title="Copy"
                    >
                      {copiedId === node.id ? (
                        <Check className="w-4 h-4 text-[#10A37F]" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onFeedback(node.id, node.feedback === 'up' ? null : 'up')
                      }
                      aria-pressed={node.feedback === 'up'}
                      className={`p-1.5 rounded-lg hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] transition-colors ${
                        node.feedback === 'up' ? 'text-[#0D0D0D] dark:text-white' : ''
                      }`}
                      aria-label="Good response"
                      title="Good response"
                    >
                      <ThumbsUp className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onFeedback(node.id, node.feedback === 'down' ? null : 'down')
                      }
                      aria-pressed={node.feedback === 'down'}
                      className={`p-1.5 rounded-lg hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] transition-colors ${
                        node.feedback === 'down' ? 'text-[#0D0D0D] dark:text-white' : ''
                      }`}
                      aria-label="Bad response"
                      title="Bad response"
                    >
                      <ThumbsDown className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleReadAloud(node)}
                      disabled={loadingTtsId === node.id}
                      className="p-1.5 rounded-lg hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] hover:text-[#0D0D0D] dark:hover:text-white transition-colors"
                      aria-label={playingNodeId === node.id ? 'Stop reading aloud' : 'Read aloud'}
                      title={playingNodeId === node.id ? 'Stop reading' : 'Read aloud'}
                    >
                      {loadingTtsId === node.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : playingNodeId === node.id ? (
                        <VolumeX className="w-4 h-4 text-[#10A37F]" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                    </button>

                    {/* Regenerate / Switch Model */}
                    <div className="relative flex items-center">
                      <button
                        type="button"
                        onClick={() => onRegenerateMessage(node.id)}
                        className="p-1.5 rounded-lg hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] hover:text-[#0D0D0D] dark:hover:text-white transition-colors"
                        aria-label="Regenerate response"
                        title="Try again"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRegenMenuId(regenMenuId === node.id ? null : node.id)
                        }
                        className="p-1 rounded-lg hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] hover:text-[#0D0D0D] dark:hover:text-white transition-colors"
                        aria-label="Switch model to regenerate"
                        title="Switch model"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>

                      {regenMenuId === node.id && (
                        <div
                          role="menu"
                          className="absolute left-0 bottom-8 z-40 w-48 rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-white dark:bg-[#2F2F2F] shadow-lg p-1 text-xs"
                        >
                          <div className="px-2.5 py-1 text-[#737373] dark:text-[#9B9B9B]">
                            Try again with model
                          </div>
                          {CHAT_MODELS.map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setRegenMenuId(null);
                                onRegenerateMessage(node.id, m.id);
                              }}
                              className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#F4F4F4] dark:hover:bg-[#3A3A3A]"
                            >
                              <span className="font-medium">{m.name}</span>
                              {node.modelId === m.id && <Check className="w-3.5 h-3.5" />}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {node.modelId && (
                      <span className="ml-1 text-[11px] text-[#8E8E8E] dark:text-[#737373] select-none">
                        {CHAT_MODELS.find((m) => m.id === node.modelId)?.name}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
