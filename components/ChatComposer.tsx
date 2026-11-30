'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  AudioLines,
  FileCode2,
  FileText,
  Globe,
  Lightbulb,
  Mic,
  Paperclip,
  Plus,
  Square,
  Telescope,
  X,
} from 'lucide-react';
import { Attachment } from '@/lib/types';
import { createId } from '@/lib/chat-utils';

interface ChatComposerProps {
  value: string;
  onChange: (val: string) => void;
  attachments: Attachment[];
  onAddAttachments: (atts: Attachment[]) => void;
  onRemoveAttachment: (id: string) => void;
  webSearch: boolean;
  onToggleWebSearch: () => void;
  reasonMode: boolean;
  onToggleReasonMode: () => void;
  deepResearch: boolean;
  onToggleDeepResearch: () => void;
  canvasMode: boolean;
  onToggleCanvasMode: () => void;
  isStreaming: boolean;
  onSend: () => void;
  onStop: () => void;
  onOpenVoiceMode: () => void;
  centered?: boolean;
  placeholder?: string;
}

const TEXT_EXTENSIONS = new Set([
  'txt',
  'md',
  'csv',
  'json',
  'ts',
  'tsx',
  'js',
  'jsx',
  'py',
  'sql',
  'html',
  'css',
  'yml',
  'yaml',
  'xml',
  'sh',
  'go',
  'rs',
]);

async function filesToAttachments(files: FileList | File[]): Promise<Attachment[]> {
  const result: Attachment[] = [];
  for (const file of Array.from(files).slice(0, 6)) {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (file.type.startsWith('image/')) {
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(file);
      });
      result.push({
        id: createId('att'),
        name: file.name,
        mimeType: file.type,
        size: file.size,
        kind: 'image',
        dataUrl,
      });
    } else if (file.type.startsWith('text/') || TEXT_EXTENSIONS.has(ext)) {
      const textContent = await file.text();
      result.push({
        id: createId('att'),
        name: file.name,
        mimeType: file.type || 'text/plain',
        size: file.size,
        kind: 'text',
        textContent,
      });
    } else {
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(file);
      });
      result.push({
        id: createId('att'),
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        size: file.size,
        kind: 'file',
        dataUrl,
      });
    }
  }
  return result;
}

export default function ChatComposer({
  value,
  onChange,
  attachments,
  onAddAttachments,
  onRemoveAttachment,
  webSearch,
  onToggleWebSearch,
  reasonMode,
  onToggleReasonMode,
  deepResearch,
  onToggleDeepResearch,
  canvasMode,
  onToggleCanvasMode,
  isStreaming,
  onSend,
  onStop,
  onOpenVoiceMode,
  placeholder = 'Ask anything',
}: ChatComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const plusMenuRef = useRef<HTMLDivElement>(null);
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Dictation state
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [dictationError, setDictationError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [value]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (plusMenuRef.current && !plusMenuRef.current.contains(e.target as Node)) {
        setPlusMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const canSend = (value.trim().length > 0 || attachments.length > 0) && !isStreaming;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (canSend) {
        onSend();
      }
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const parsed = await filesToAttachments(e.target.files);
      onAddAttachments(parsed);
      e.target.value = '';
    }
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.files;
    if (items && items.length > 0) {
      e.preventDefault();
      const parsed = await filesToAttachments(items);
      onAddAttachments(parsed);
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const parsed = await filesToAttachments(e.dataTransfer.files);
      onAddAttachments(parsed);
    }
  };

  const toggleDictation = async () => {
    setDictationError(null);
    if (isRecording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setDictationError('Microphone access is unavailable in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size === 0) return;
        setIsTranscribing(true);
        try {
          const base64 = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => {
              const res = String(reader.result || '');
              resolve(res.split(',')[1] || '');
            };
            reader.readAsDataURL(blob);
          });
          const resp = await fetch('/api/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audioBase64: base64, mimeType: blob.type || 'audio/webm' }),
          });
          const data = (await resp.json()) as { text?: string; error?: string };
          if (data.text) {
            onChange(value ? `${value.trimEnd()} ${data.text}` : data.text);
          } else if (data.error) {
            setDictationError(data.error);
          }
        } catch {
          setDictationError('Could not transcribe audio.');
        } finally {
          setIsTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setDictationError('Microphone permission denied.');
    }
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`w-full max-w-[768px] mx-auto rounded-[28px] border transition-colors bg-[#F4F4F4] dark:bg-[#2F2F2F] px-3.5 py-2.5 shadow-xs ${
        isDragging
          ? 'border-[#0D0D0D] dark:border-white ring-2 ring-[#0D0D0D]/10 dark:ring-white/15'
          : 'border-[#E5E5E5] dark:border-[#3E3E3E]'
      }`}
    >
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*,.txt,.md,.csv,.json,.ts,.tsx,.js,.jsx,.py,.sql,.html,.css,.pdf"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Attachment Previews */}
      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-2 px-1.5 pt-1 pb-2">
          {attachments.map((att) => (
            <div
              key={att.id}
              className="relative group flex items-center gap-2 rounded-xl border border-[#E0E0E0] dark:border-[#4A4A4A] bg-white dark:bg-[#212121] pr-7 pl-2 py-1.5 text-xs max-w-[200px]"
            >
              {att.kind === 'image' && att.dataUrl ? (
                <img
                  src={att.dataUrl}
                  alt={att.name}
                  className="w-8 h-8 rounded-lg object-cover shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-lg bg-[#F4F4F4] dark:bg-[#2F2F2F] flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4 text-[#5D5D5D] dark:text-[#B4B4B4]" />
                </div>
              )}
              <span className="truncate font-medium text-[#0D0D0D] dark:text-[#ECECEC]">
                {att.name}
              </span>
              <button
                type="button"
                onClick={() => onRemoveAttachment(att.id)}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-[#ECECEC] dark:hover:bg-[#3A3A3A] text-[#5D5D5D] dark:text-[#B4B4B4]"
                aria-label={`Remove ${att.name}`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Textarea */}
      <div className="px-2 pt-1 pb-2">
        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder={placeholder}
          aria-label="Message Hoziana"
          className="w-full resize-none bg-transparent text-[15.5px] leading-6 text-[#0D0D0D] dark:text-[#ECECEC] placeholder:text-[#737373] dark:placeholder:text-[#9B9B9B] focus:outline-none max-h-[200px]"
        />
      </div>

      {dictationError && (
        <div className="px-2 pb-1.5 text-xs text-[#DC2626] dark:text-[#F87171]">
          {dictationError}
        </div>
      )}

      {/* Bottom Action Bar */}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        {/* Left tool buttons */}
        <div className="flex items-center gap-1 flex-wrap">
          <div ref={plusMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setPlusMenuOpen((v) => !v)}
              aria-expanded={plusMenuOpen}
              aria-label="Attach files and tools"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#E5E5E5] dark:hover:bg-[#3A3A3A] transition-colors"
            >
              <Plus className="w-5 h-5" />
            </button>

            {plusMenuOpen && (
              <div
                role="menu"
                className="absolute bottom-11 left-0 z-50 w-56 rounded-2xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-white dark:bg-[#2F2F2F] shadow-xl p-1.5 text-sm text-[#0D0D0D] dark:text-[#ECECEC]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setPlusMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#F4F4F4] dark:hover:bg-[#3A3A3A] text-left"
                >
                  <Paperclip className="w-4 h-4 text-[#5D5D5D] dark:text-[#B4B4B4]" />
                  <span>Add photos & files</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setPlusMenuOpen(false);
                    onToggleDeepResearch();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#F4F4F4] dark:hover:bg-[#3A3A3A] text-left"
                >
                  <span className="flex items-center gap-2.5">
                    <Telescope className="w-4 h-4 text-[#5D5D5D] dark:text-[#B4B4B4]" />
                    <span>Deep research</span>
                  </span>
                  {deepResearch && (
                    <span className="text-xs font-medium text-[#10A37F]">On</span>
                  )}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setPlusMenuOpen(false);
                    onToggleCanvasMode();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#F4F4F4] dark:hover:bg-[#3A3A3A] text-left"
                >
                  <span className="flex items-center gap-2.5">
                    <FileCode2 className="w-4 h-4 text-[#5D5D5D] dark:text-[#B4B4B4]" />
                    <span>Canvas</span>
                  </span>
                  {canvasMode && (
                    <span className="text-xs font-medium text-[#10A37F]">On</span>
                  )}
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleWebSearch}
            aria-pressed={webSearch}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors whitespace-nowrap ${
              webSearch
                ? 'border-[#0969DA]/40 bg-[#EFF6FF] text-[#0969DA] dark:border-[#60A5FA]/40 dark:bg-[#1E3A5F]/40 dark:text-[#93C5FD]'
                : 'border-transparent text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#E5E5E5] dark:hover:bg-[#3A3A3A]'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Search</span>
          </button>

          <button
            type="button"
            onClick={onToggleReasonMode}
            aria-pressed={reasonMode}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors whitespace-nowrap ${
              reasonMode
                ? 'border-[#0969DA]/40 bg-[#EFF6FF] text-[#0969DA] dark:border-[#60A5FA]/40 dark:bg-[#1E3A5F]/40 dark:text-[#93C5FD]'
                : 'border-transparent text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#E5E5E5] dark:hover:bg-[#3A3A3A]'
            }`}
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span>Reason</span>
          </button>

          {(deepResearch || canvasMode) && (
            <button
              type="button"
              onClick={deepResearch ? onToggleDeepResearch : onToggleCanvasMode}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border border-[#10A37F]/40 bg-[#ECFDF5] text-[#047857] dark:bg-[#064E3B]/40 dark:text-[#6EE7B7] whitespace-nowrap"
            >
              {deepResearch ? (
                <>
                  <Telescope className="w-3.5 h-3.5" />
                  <span>Deep research</span>
                </>
              ) : (
                <>
                  <FileCode2 className="w-3.5 h-3.5" />
                  <span>Canvas</span>
                </>
              )}
              <X className="w-3 h-3 ml-0.5" />
            </button>
          )}
        </div>

        {/* Right Controls: Dictate, Voice Mode, Send / Stop */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={toggleDictation}
            disabled={isTranscribing}
            aria-label={isRecording ? 'Stop dictation' : 'Dictate'}
            title={isRecording ? 'Stop dictation' : isTranscribing ? 'Transcribing...' : 'Dictate'}
            className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
              isRecording
                ? 'bg-[#DC2626] text-white'
                : 'text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#E5E5E5] dark:hover:bg-[#3A3A3A] hover:text-[#0D0D0D] dark:hover:text-white'
            }`}
          >
            <Mic className="w-[18px] h-[18px]" />
          </button>

          {isStreaming ? (
            <button
              type="button"
              onClick={onStop}
              aria-label="Stop generating"
              title="Stop generating"
              className="w-9 h-9 rounded-full bg-[#0D0D0D] text-white dark:bg-white dark:text-[#0D0D0D] flex items-center justify-center hover:opacity-90 transition-opacity"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
            </button>
          ) : canSend ? (
            <button
              type="button"
              onClick={onSend}
              aria-label="Send message"
              title="Send message"
              className="w-9 h-9 rounded-full bg-[#0D0D0D] text-white dark:bg-white dark:text-[#0D0D0D] flex items-center justify-center hover:opacity-90 transition-opacity"
            >
              <ArrowUp className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenVoiceMode}
              aria-label="Use voice mode"
              title="Use voice mode"
              className="w-9 h-9 rounded-full bg-[#0D0D0D] text-white dark:bg-white dark:text-[#0D0D0D] flex items-center justify-center hover:opacity-90 transition-opacity"
            >
              <AudioLines className="w-[18px] h-[18px]" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
