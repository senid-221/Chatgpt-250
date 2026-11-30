'use client';

import React, { useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  Redo2,
  Send,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react';
import { CanvasArtifact } from '@/lib/types';
import MarkdownRenderer from './MarkdownRenderer';

interface CanvasPanelProps {
  artifact: CanvasArtifact;
  isStreaming: boolean;
  onUpdateContent: (newContent: string) => void;
  onStepVersion: (direction: 'undo' | 'redo') => void;
  onAskEdit: (instruction: string) => void;
  onClose: () => void;
}

export default function CanvasPanel({
  artifact,
  isStreaming,
  onUpdateContent,
  onStepVersion,
  onAskEdit,
  onClose,
}: CanvasPanelProps) {
  const [viewMode, setViewMode] = useState<'edit' | 'preview'>('edit');
  const [copied, setCopied] = useState(false);
  const [editPrompt, setEditPrompt] = useState('');

  const canPreview = ['markdown', 'md', 'html', 'svg'].includes(
    artifact.language.toLowerCase()
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(artifact.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleDownload = () => {
    const extMap: Record<string, string> = {
      markdown: 'md',
      typescript: 'ts',
      javascript: 'js',
      python: 'py',
      tsx: 'tsx',
      jsx: 'jsx',
      html: 'html',
      svg: 'svg',
      css: 'css',
      json: 'json',
      sql: 'sql',
    };
    const ext = extMap[artifact.language.toLowerCase()] || 'txt';
    const fileName = artifact.title.includes('.') ? artifact.title : `${artifact.title}.${ext}`;
    const blob = new Blob([artifact.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmitEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editPrompt.trim() || isStreaming) return;
    onAskEdit(editPrompt.trim());
    setEditPrompt('');
  };

  const quickActions = [
    { label: 'Polish', prompt: 'Polish clarity, structure, and edge-case handling in this Canvas.' },
    { label: 'Shorten', prompt: 'Make this Canvas artifact more concise while preserving key details.' },
    { label: 'Add comments', prompt: 'Add clear inline explanations or comments to this Canvas artifact.' },
    { label: 'Fix issues', prompt: 'Review this Canvas artifact for bugs or inaccuracies and fix them.' },
  ];

  return (
    <section
      aria-label="Canvas editor"
      className="fixed inset-0 z-40 lg:static lg:z-auto lg:w-[48%] xl:w-[50%] flex flex-col border-l border-[#EBEBEB] dark:border-[#2F2F2F] bg-white dark:bg-[#1E1E1E]"
    >
      {/* Header Toolbar */}
      <div className="h-14 px-4 flex items-center justify-between gap-2 border-b border-[#EBEBEB] dark:border-[#2F2F2F] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] hover:text-[#0D0D0D] dark:hover:text-white"
            aria-label="Close Canvas"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[#0D0D0D] dark:text-white truncate">
              {artifact.title}
            </h2>
            <p className="text-[11px] text-[#737373] dark:text-[#9B9B9B] tabular-nums">
              {artifact.language} · v{artifact.versionIndex + 1}/{artifact.versions.length}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {canPreview && (
            <div className="flex items-center rounded-lg bg-[#F4F4F4] dark:bg-[#2A2A2A] p-0.5 mr-1">
              <button
                type="button"
                onClick={() => setViewMode('edit')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  viewMode === 'edit'
                    ? 'bg-white dark:bg-[#3A3A3A] text-[#0D0D0D] dark:text-white shadow-xs'
                    : 'text-[#5D5D5D] dark:text-[#B4B4B4]'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>Code</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('preview')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  viewMode === 'preview'
                    ? 'bg-white dark:bg-[#3A3A3A] text-[#0D0D0D] dark:text-white shadow-xs'
                    : 'text-[#5D5D5D] dark:text-[#B4B4B4]'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview</span>
              </button>
            </div>
          )}

          <button
            type="button"
            disabled={artifact.versionIndex <= 0}
            onClick={() => onStepVersion('undo')}
            className="p-2 rounded-lg text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] disabled:opacity-30"
            aria-label="Previous version"
            title="Previous version"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={artifact.versionIndex >= artifact.versions.length - 1}
            onClick={() => onStepVersion('redo')}
            className="p-2 rounded-lg text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] disabled:opacity-30"
            aria-label="Next version"
            title="Next version"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="p-2 rounded-lg text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F]"
            aria-label="Copy Canvas content"
            title="Copy"
          >
            {copied ? <Check className="w-4 h-4 text-[#10A37F]" /> : <Copy className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="p-2 rounded-lg text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F]"
            aria-label="Download Canvas file"
            title="Download"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Editor / Preview Area */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6">
        {viewMode === 'preview' && canPreview ? (
          artifact.language.toLowerCase() === 'html' ||
          artifact.language.toLowerCase() === 'svg' ? (
            <iframe
              title={artifact.title}
              sandbox="allow-scripts"
              srcDoc={
                artifact.language.toLowerCase() === 'svg'
                  ? `<!doctype html><html><body style="margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#fff;">${artifact.content}</body></html>`
                  : artifact.content
              }
              className="w-full h-full min-h-[420px] rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-white"
            />
          ) : (
            <MarkdownRenderer content={artifact.content} />
          )
        ) : (
          <textarea
            value={artifact.content}
            onChange={(e) => onUpdateContent(e.target.value)}
            aria-label="Canvas document content"
            spellCheck={artifact.language === 'markdown'}
            className={`w-full h-full min-h-[420px] resize-none bg-transparent focus:outline-none text-[#0D0D0D] dark:text-[#ECECEC] ${
              artifact.language === 'markdown'
                ? 'font-sans text-[15px] leading-7'
                : 'font-mono text-[13.5px] leading-6'
            }`}
          />
        )}
      </div>

      {/* AI Edit Bar */}
      <div className="border-t border-[#EBEBEB] dark:border-[#2F2F2F] p-3 bg-[#FAFAFA] dark:bg-[#191919] space-y-2 shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {quickActions.map((qa) => (
            <button
              key={qa.label}
              type="button"
              disabled={isStreaming}
              onClick={() => onAskEdit(qa.prompt)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E5E5E5] dark:border-[#383838] bg-white dark:bg-[#242424] text-xs font-medium text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#F2F2F2] dark:hover:bg-[#303030] whitespace-nowrap disabled:opacity-50"
            >
              <Sparkles className="w-3 h-3 text-[#10A37F]" />
              <span>{qa.label}</span>
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmitEdit} className="flex items-center gap-2">
          <input
            type="text"
            value={editPrompt}
            onChange={(e) => setEditPrompt(e.target.value)}
            placeholder="Ask ChatGPT to edit this Canvas..."
            aria-label="Ask ChatGPT to edit Canvas"
            className="flex-1 rounded-xl border border-[#E0E0E0] dark:border-[#3A3A3A] bg-white dark:bg-[#242424] px-3 py-2 text-sm text-[#0D0D0D] dark:text-white placeholder:text-[#737373] focus:outline-none focus:border-[#0D0D0D] dark:focus:border-white"
          />
          <button
            type="submit"
            disabled={!editPrompt.trim() || isStreaming}
            aria-label="Apply Canvas edit"
            className="p-2 rounded-xl bg-[#0D0D0D] text-white dark:bg-white dark:text-[#0D0D0D] disabled:opacity-30"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </section>
  );
}
