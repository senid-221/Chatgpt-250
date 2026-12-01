'use client';

import React, { useState } from 'react';
import {
  ArchiveRestore,
  Check,
  Database,
  Keyboard,
  Loader2,
  Plus,
  Settings as SettingsIcon,
  SlidersHorizontal,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  AppSettings,
  Conversation,
  CustomInstructions,
  MemoryItem,
  ThemePreference,
  VoiceName,
  ModelId,
} from '@/lib/types';
import { CHAT_MODELS, createId } from '@/lib/chat-utils';

export type SettingsTab = 'general' | 'personalization' | 'speech' | 'data' | 'shortcuts' | 'models' | 'providers';

interface SettingsModalProps {
  isOpen: boolean;
  activeTab: SettingsTab;
  onChangeTab: (tab: SettingsTab) => void;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  customInstructions: CustomInstructions;
  onUpdateCustomInstructions: (ci: CustomInstructions) => void;
  memories: MemoryItem[];
  onAddMemory: (item: MemoryItem) => void;
  onDeleteMemory: (id: string) => void;
  archivedConversations: Conversation[];
  onUnarchiveConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onExportAllChats: () => void;
  onClearAllChats: () => void;
  selectedModel: ModelId;
  onSelectModel: (model: ModelId) => void;
  providerOptions: Array<{ id: string; name: string; configured: boolean; defaultModel: string; models: Array<{ id: string; name?: string }> }>;
  selectedProvider: string | null;
  selectedProviderModel: string | null;
  onSelectProvider: (providerId: string | null, modelId: string | null) => void;
}

const VOICES: { name: VoiceName; description: string }[] = [
  { name: 'Kore', description: 'Calm, balanced, and articulate' },
  { name: 'Puck', description: 'Upbeat, bright, and conversational' },
  { name: 'Charon', description: 'Deep, steady, and grounded' },
  { name: 'Fenrir', description: 'Expressive and energetic' },
  { name: 'Zephyr', description: 'Warm, clear, and thoughtful' },
];

export default function SettingsModal({
  isOpen,
  activeTab,
  onChangeTab,
  onClose,
  settings,
  onUpdateSettings,
  customInstructions,
  onUpdateCustomInstructions,
  memories,
  onAddMemory,
  onDeleteMemory,
  archivedConversations,
  onUnarchiveConversation,
  onDeleteConversation,
  onExportAllChats,
  onClearAllChats,
  selectedModel,
  onSelectModel,
  providerOptions,
  selectedProvider,
  selectedProviderModel,
  onSelectProvider,
}: SettingsModalProps) {
  const [newMemoryText, setNewMemoryText] = useState('');
  const [previewingVoice, setPreviewingVoice] = useState<VoiceName | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  if (!isOpen) return null;

  const tabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
    { id: 'general', label: 'General', icon: <SettingsIcon className="w-4 h-4" /> },
    {
      id: 'personalization',
      label: 'Personalization',
      icon: <SlidersHorizontal className="w-4 h-4" />,
    },
    { id: 'speech', label: 'Speech', icon: <Volume2 className="w-4 h-4" /> },
    { id: 'data', label: 'Data controls', icon: <Database className="w-4 h-4" /> },
    { id: 'shortcuts', label: 'Shortcuts', icon: <Keyboard className="w-4 h-4" /> },
    { id: 'models', label: 'Models', icon: <SlidersHorizontal className="w-4 h-4" /> },
    { id: 'providers', label: 'Providers', icon: <Database className="w-4 h-4" /> },
  ];

  const handlePreviewVoice = async (voice: VoiceName) => {
    setPreviewingVoice(voice);
    try {
      const resp = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: `Hi there, this is ${voice} speaking. Ready whenever you are.`,
          voice,
        }),
      });
      const data = (await resp.json()) as { audioBase64?: string };
      if (data.audioBase64) {
        const audio = new Audio(`data:audio/wav;base64,${data.audioBase64}`);
        await audio.play().catch(() => {});
      }
    } catch {
      // ignore
    } finally {
      setPreviewingVoice(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[85vh] rounded-2xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-white dark:bg-[#212121] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EBEBEB] dark:border-[#2F2F2F]">
          <h2 className="text-lg font-semibold text-[#0D0D0D] dark:text-white">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F]"
            aria-label="Close settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 flex flex-col sm:flex-row min-h-0 overflow-hidden">
          {/* Left Tab Nav */}
          <div className="sm:w-48 border-b sm:border-b-0 sm:border-r border-[#EBEBEB] dark:border-[#2F2F2F] p-2 flex sm:flex-col gap-1 overflow-x-auto shrink-0">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeTab(t.id)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-colors ${
                  activeTab === t.id
                    ? 'bg-[#F0F0F0] dark:bg-[#2F2F2F] text-[#0D0D0D] dark:text-white'
                    : 'text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#F7F7F7] dark:hover:bg-[#2A2A2A]'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          {/* Right Panel */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6 text-sm text-[#0D0D0D] dark:text-[#ECECEC]">

            {activeTab === 'models' && (
              <section className="space-y-4">
                <div><h3 className="font-semibold text-base">Models</h3><p className="text-xs text-[#737373] dark:text-[#9B9B9B]">Choose the model for new conversations. Gemini is reserved for image generation.</p></div>
                {CHAT_MODELS.map((model) => (
                  <button key={model.id} type="button" onClick={() => onSelectModel(model.id as ModelId)} className={`w-full text-left rounded-xl border p-3 ${selectedModel === model.id ? 'border-[#777] bg-[#F4F4F4] dark:bg-[#2A2A2A]' : 'border-[#E5E5E5] dark:border-[#3A3A3A]'}`}>
                    <div className="flex items-center justify-between"><span className="font-medium">{model.name}</span>{selectedModel === model.id && <Check className="w-4 h-4" />}</div>
                    <p className="text-xs text-[#737373] dark:text-[#9B9B9B] mt-1">{model.description}</p>
                  </button>
                ))}
              </section>
            )}
            {activeTab === 'providers' && (
              <section className="space-y-4">
                <div><h3 className="font-semibold text-base">AI Providers</h3><p className="text-xs text-[#737373] dark:text-[#9B9B9B]">Select a configured provider and model. API keys remain on the server.</p></div>
                <button type="button" onClick={() => onSelectProvider(null, null)} className={`w-full text-left rounded-xl border p-3 ${!selectedProvider ? 'border-[#777] bg-[#F4F4F4] dark:bg-[#2A2A2A]' : 'border-[#E5E5E5] dark:border-[#3A3A3A]'}`}>
                  <span className="font-medium">Automatic selection</span><p className="text-xs text-[#737373] mt-1">Let Hoziana choose an available provider for each task.</p>
                </button>
                {providerOptions.map((provider) => (
                  <div key={provider.id} className="rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] p-3 space-y-2">
                    <div className="flex items-center justify-between"><span className="font-medium">{provider.name}</span><span className={`text-xs ${provider.configured ? 'text-green-600' : 'text-[#888]'}`}>{provider.configured ? 'Configured' : 'Not configured'}</span></div>
                    {provider.configured && <div className="space-y-2">
                      <button type="button" onClick={() => onSelectProvider(provider.id, selectedProvider === provider.id ? (selectedProviderModel || provider.defaultModel) : provider.defaultModel)} className="rounded-lg border border-[#E5E5E5] dark:border-[#3A3A3A] px-3 py-1.5 text-xs hover:bg-[#F4F4F4] dark:hover:bg-[#2A2A2A]">{selectedProvider === provider.id ? 'Selected provider' : 'Use this provider'}</button>
                      <select aria-label={`Choose ${provider.name} model`} value={selectedProvider === provider.id ? (selectedProviderModel || provider.defaultModel) : provider.defaultModel} onChange={(ev) => onSelectProvider(provider.id, ev.target.value)} className="w-full rounded-lg border border-[#E5E5E5] dark:border-[#3A3A3A] bg-transparent px-3 py-2">
                        {(provider.models.length ? provider.models : [{id:provider.defaultModel}]).map((model) => <option key={model.id} value={model.id}>{model.name || model.id}</option>)}
                      </select>
                    </div>}
                  </div>
                ))}
              </section>
            )}
            {activeTab === 'general' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="font-medium">Theme</div>
                    <div className="text-xs text-[#737373] dark:text-[#9B9B9B]">
                      Choose light, dark, or match your device
                    </div>
                  </div>
                  <select
                    aria-label="Theme preference"
                    value={settings.theme}
                    onChange={(e) =>
                      onUpdateSettings({ theme: e.target.value as ThemePreference })
                    }
                    className="rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#F9F9F9] dark:bg-[#2A2A2A] px-3 py-1.5 text-sm focus:outline-none"
                  >
                    <option value="system">System</option>
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                  </select>
                </div>

                <div className="flex items-center justify-between gap-4 pt-4 border-t border-[#F0F0F0] dark:border-[#2F2F2F]">
                  <div>
                    <div className="font-medium">Show follow-up suggestions</div>
                    <div className="text-xs text-[#737373] dark:text-[#9B9B9B]">
                      Display quick starter prompts on new chats
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.showFollowUpSuggestions}
                    aria-label="Show follow-up suggestions"
                    onClick={() =>
                      onUpdateSettings({
                        showFollowUpSuggestions: !settings.showFollowUpSuggestions,
                      })
                    }
                    className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                      settings.showFollowUpSuggestions
                        ? 'bg-[#10A37F]'
                        : 'bg-[#D4D4D4] dark:bg-[#424242]'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                        settings.showFollowUpSuggestions ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-4 pt-4 border-t border-[#F0F0F0] dark:border-[#2F2F2F]">
                  <div>
                    <div className="font-medium">Code block line numbers</div>
                    <div className="text-xs text-[#737373] dark:text-[#9B9B9B]">
                      Display line numbers beside fenced code blocks
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.showCodeLineNumbers}
                    aria-label="Show code line numbers"
                    onClick={() =>
                      onUpdateSettings({
                        showCodeLineNumbers: !settings.showCodeLineNumbers,
                      })
                    }
                    className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                      settings.showCodeLineNumbers
                        ? 'bg-[#10A37F]'
                        : 'bg-[#D4D4D4] dark:bg-[#424242]'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                        settings.showCodeLineNumbers ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'personalization' && (
              <div className="space-y-6">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium">Custom instructions</div>
                      <div className="text-xs text-[#737373] dark:text-[#9B9B9B]">
                        Applied automatically to all new conversations
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={customInstructions.enabled}
                      aria-label="Enable custom instructions"
                      onClick={() =>
                        onUpdateCustomInstructions({
                          ...customInstructions,
                          enabled: !customInstructions.enabled,
                        })
                      }
                      className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                        customInstructions.enabled
                          ? 'bg-[#10A37F]'
                          : 'bg-[#D4D4D4] dark:bg-[#424242]'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                          customInstructions.enabled ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#5D5D5D] dark:text-[#B4B4B4] mb-1">
                      What would you like Hoziana to know about you?
                    </label>
                    <textarea
                      rows={3}
                      value={customInstructions.aboutUser}
                      onChange={(e) =>
                        onUpdateCustomInstructions({
                          ...customInstructions,
                          aboutUser: e.target.value,
                        })
                      }
                      placeholder="e.g. I am a full-stack engineer working with Next.js and PostgreSQL..."
                      className="w-full rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#F9F9F9] dark:bg-[#2A2A2A] px-3 py-2 text-sm focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#5D5D5D] dark:text-[#B4B4B4] mb-1">
                      How would you like ChatGPT to respond?
                    </label>
                    <textarea
                      rows={3}
                      value={customInstructions.responseStyle}
                      onChange={(e) =>
                        onUpdateCustomInstructions({
                          ...customInstructions,
                          responseStyle: e.target.value,
                        })
                      }
                      placeholder="e.g. Be direct, use code examples first, avoid filler..."
                      className="w-full rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#F9F9F9] dark:bg-[#2A2A2A] px-3 py-2 text-sm focus:outline-none"
                    />
                  </div>
                </div>

                {/* Memory Section */}
                <div className="pt-5 border-t border-[#EBEBEB] dark:border-[#2F2F2F] space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium">Memory</div>
                      <div className="text-xs text-[#737373] dark:text-[#9B9B9B]">
                        Saved facts referenced across chats (skipped in Temporary Chat)
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings.memoryEnabled}
                      aria-label="Enable memory"
                      onClick={() =>
                        onUpdateSettings({ memoryEnabled: !settings.memoryEnabled })
                      }
                      className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                        settings.memoryEnabled
                          ? 'bg-[#10A37F]'
                          : 'bg-[#D4D4D4] dark:bg-[#424242]'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                          settings.memoryEnabled ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <form
                    className="flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newMemoryText.trim()) return;
                      onAddMemory({
                        id: createId('mem'),
                        text: newMemoryText.trim(),
                        createdAt: Date.now(),
                      });
                      setNewMemoryText('');
                    }}
                  >
                    <input
                      type="text"
                      value={newMemoryText}
                      onChange={(e) => setNewMemoryText(e.target.value)}
                      placeholder="Add a memory (e.g. Always use metric units)"
                      aria-label="Add a memory"
                      className="flex-1 rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#F9F9F9] dark:bg-[#2A2A2A] px-3 py-2 text-sm focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!newMemoryText.trim()}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#0D0D0D] text-white dark:bg-white dark:text-[#0D0D0D] text-xs font-medium disabled:opacity-40"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </button>
                  </form>

                  <div className="space-y-1.5">
                    {memories.length === 0 ? (
                      <div className="text-xs text-[#737373] dark:text-[#9B9B9B]">
                        No saved memories yet.
                      </div>
                    ) : (
                      memories.map((m) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-[#EBEBEB] dark:border-[#353535] bg-[#FAFAFA] dark:bg-[#262626] px-3 py-2 text-xs"
                        >
                          <span>{m.text}</span>
                          <button
                            type="button"
                            onClick={() => onDeleteMemory(m.id)}
                            aria-label={`Delete memory ${m.text}`}
                            className="p-1 text-[#737373] hover:text-[#DC2626]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'speech' && (
              <div className="space-y-4">
                <div>
                  <div className="font-medium">Voice</div>
                  <div className="text-xs text-[#737373] dark:text-[#9B9B9B]">
                    Used for Read Aloud and Voice Mode
                  </div>
                </div>
                <div className="space-y-2">
                  {VOICES.map((v) => {
                    const selected = settings.voice === v.name;
                    return (
                      <div
                        key={v.name}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
                          selected
                            ? 'border-[#0D0D0D] dark:border-white bg-[#F7F7F7] dark:bg-[#2B2B2B]'
                            : 'border-[#EBEBEB] dark:border-[#353535]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onUpdateSettings({ voice: v.name })}
                          className="flex-1 flex items-center gap-3 text-left"
                        >
                          <div className="w-5 h-5 rounded-full border border-[#D4D4D4] dark:border-[#4A4A4A] flex items-center justify-center">
                            {selected && <Check className="w-3.5 h-3.5" />}
                          </div>
                          <div>
                            <div className="font-medium">{v.name}</div>
                            <div className="text-xs text-[#737373] dark:text-[#9B9B9B]">
                              {v.description}
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePreviewVoice(v.name)}
                          disabled={previewingVoice !== null}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] dark:border-[#3A3A3A] text-xs font-medium hover:bg-[#F0F0F0] dark:hover:bg-[#333333]"
                        >
                          {previewingVoice === v.name ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                          <span>Preview</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {activeTab === 'data' && (
              <div className="space-y-6">
                <div className="space-y-2">
                  <div className="font-medium">Archived chats ({archivedConversations.length})</div>
                  {archivedConversations.length === 0 ? (
                    <div className="text-xs text-[#737373] dark:text-[#9B9B9B]">
                      You have no archived conversations.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {archivedConversations.map((c) => (
                        <div
                          key={c.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[#EBEBEB] dark:border-[#353535] px-3 py-2 text-xs"
                        >
                          <span className="truncate font-medium">{c.title}</span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onUnarchiveConversation(c.id)}
                              className="p-1.5 rounded-lg hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F]"
                              aria-label={`Unarchive ${c.title}`}
                              title="Unarchive"
                            >
                              <ArchiveRestore className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteConversation(c.id)}
                              className="p-1.5 rounded-lg text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#3B2323]"
                              aria-label={`Delete ${c.title}`}
                              title="Delete permanently"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-4 pt-4 border-t border-[#EBEBEB] dark:border-[#2F2F2F]">
                  <div>
                    <div className="font-medium">Export data</div>
                    <div className="text-xs text-[#737373] dark:text-[#9B9B9B]">
                      Download all conversations as a JSON archive
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onExportAllChats}
                    className="px-4 py-2 rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] text-xs font-medium hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F]"
                  >
                    Export JSON
                  </button>
                </div>

                <div className="flex items-center justify-between gap-4 pt-4 border-t border-[#EBEBEB] dark:border-[#2F2F2F]">
                  <div>
                    <div className="font-medium text-[#DC2626] dark:text-[#F87171]">
                      Delete all chats
                    </div>
                    <div className="text-xs text-[#737373] dark:text-[#9B9B9B]">
                      Permanently remove all saved conversations
                    </div>
                  </div>
                  {confirmClearAll ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmClearAll(false)}
                        className="px-3 py-1.5 rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] text-xs"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClearAllChats();
                          setConfirmClearAll(false);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#DC2626] text-white text-xs font-medium"
                      >
                        Confirm delete
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(true)}
                      className="px-4 py-2 rounded-xl border border-[#FCA5A5] dark:border-[#7F1D1D] text-[#DC2626] dark:text-[#F87171] text-xs font-medium hover:bg-[#FEF2F2] dark:hover:bg-[#2C1515]"
                    >
                      Delete all
                    </button>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'shortcuts' && (
              <div className="space-y-3">
                {[
                  ['Open new chat', 'Ctrl / Cmd + Shift + O'],
                  ['Search chats', 'Ctrl / Cmd + K'],
                  ['Toggle sidebar', 'Ctrl / Cmd + Shift + S'],
                  ['Send message', 'Enter'],
                  ['New line in composer', 'Shift + Enter'],
                  ['Keyboard shortcuts', 'Ctrl / Cmd + /'],
                ].map(([label, keys]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between py-2 border-b border-[#F2F2F2] dark:border-[#2C2C2C] last:border-b-0"
                  >
                    <span>{label}</span>
                    <kbd className="px-2.5 py-1 rounded-lg border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#F9F9F9] dark:bg-[#2A2A2A] font-mono text-xs tabular-nums">
                      {keys}
                    </kbd>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
