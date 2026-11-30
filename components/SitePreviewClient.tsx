'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  Code2,
  Copy,
  Monitor,
  RefreshCw,
  Smartphone,
} from 'lucide-react';

interface SitePreviewClientProps {
  siteId: string;
  title: string;
  description: string;
  previewPath: string;
  editorPath: string;
  assembledHtml: string;
}

export default function SitePreviewClient({
  siteId,
  title,
  description,
  previewPath,
  editorPath,
  assembledHtml,
}: SitePreviewClientProps) {
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [frameKey, setFrameKey] = useState(0);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const fullPreviewUrl = useMemo(() => {
    if (typeof window === 'undefined') return previewPath;
    return `${window.location.origin}${previewPath}`;
  }, [previewPath]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(fullPreviewUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="min-h-screen h-screen flex flex-col bg-[#F5F5F5] dark:bg-[#141414] text-[#0D0D0D] dark:text-[#ECECEC]">
      <header className="h-12 px-4 border-b border-[#E5E5E5] dark:border-[#2F2F2F] bg-white dark:bg-[#1E1E1E] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Chat</span>
          </Link>
          <div className="h-4 w-px bg-[#E5E5E5] dark:bg-[#3A3A3A]" />
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate" title={description || title}>
              {title}
            </div>
          </div>
          <span className="hidden md:inline-block text-[11px] font-mono text-[#737373] dark:text-[#9B9B9B] truncate">
            {siteId}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:flex items-center rounded-lg border border-[#E5E5E5] dark:border-[#3A3A3A] p-0.5 bg-[#FAFAFA] dark:bg-[#262626]">
            <button
              type="button"
              onClick={() => setViewport('desktop')}
              className={`p-1.5 rounded-md transition-colors ${
                viewport === 'desktop'
                  ? 'bg-white dark:bg-[#3A3A3A] text-[#0D0D0D] dark:text-white shadow-xs'
                  : 'text-[#737373] hover:text-[#0D0D0D] dark:hover:text-white'
              }`}
              aria-label="Desktop viewport"
              title="Desktop view"
            >
              <Monitor className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewport('mobile')}
              className={`p-1.5 rounded-md transition-colors ${
                viewport === 'mobile'
                  ? 'bg-white dark:bg-[#3A3A3A] text-[#0D0D0D] dark:text-white shadow-xs'
                  : 'text-[#737373] hover:text-[#0D0D0D] dark:hover:text-white'
              }`}
              aria-label="Mobile viewport"
              title="Mobile view"
            >
              <Smartphone className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setFrameKey((k) => k + 1)}
            className="p-1.5 rounded-lg border border-[#E5E5E5] dark:border-[#3A3A3A] text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F]"
            aria-label="Reload preview"
            title="Reload preview"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] dark:border-[#3A3A3A] bg-white dark:bg-[#262626] text-xs font-medium hover:bg-[#F4F4F4] dark:hover:bg-[#333333] whitespace-nowrap"
          >
            {copiedUrl ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                <span>Copied link</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Copy Preview Link</span>
              </>
            )}
          </button>

          <Link
            href={editorPath}
            data-testid="preview-open-editor-link"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D0D0D] dark:bg-white text-white dark:text-[#0D0D0D] text-xs font-medium hover:opacity-90 whitespace-nowrap"
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>Open Editor</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 overflow-auto flex items-stretch justify-center p-0 sm:p-4">
        <div
          className={`bg-white shadow-sm overflow-hidden transition-all ${
            viewport === 'mobile'
              ? 'w-[390px] max-w-full rounded-2xl border border-[#D4D4D4] dark:border-[#3A3A3A] my-2'
              : 'w-full h-full sm:rounded-xl sm:border border-[#E5E5E5] dark:border-[#2F2F2F]'
          }`}
        >
          <iframe
            key={frameKey}
            title={title}
            data-testid="site-preview-iframe"
            sandbox="allow-scripts allow-forms allow-modals"
            srcDoc={assembledHtml}
            className="w-full h-full min-h-[calc(100vh-5rem)] border-0 bg-white"
          />
        </div>
      </main>
    </div>
  );
}
