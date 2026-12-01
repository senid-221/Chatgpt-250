'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Bug,
  FilePlus2,
  Folder,
  History,
  Pencil,
  Trash2,
  Code2,
  Copy,
  Download,
  KeyRound,
  Loader2,
  Monitor,
  RefreshCw,
  Save,
  Smartphone,
  Tablet,
  Sparkles,
  Terminal,
  Play,
  PackageSearch,
  Wrench,
} from 'lucide-react';
import type { AuthenticatedSubscriber, WorkspaceFile, WorkspaceHistoryEntry } from '@/lib/types';
import SubscriberAuthModal from './SubscriberAuthModal';

interface SiteEditorClientProps {
  siteId: string;
  initialTitle: string;
  initialDescription: string;
  initialHtml: string;
  initialCss: string;
  initialJs: string;
  initialFiles?: WorkspaceFile[];
  initialHistory?: WorkspaceHistoryEntry[];
  previewPath: string;
  editorPath: string;
}

function buildClientPreviewDoc(title: string, html: string, css: string, js: string, files: WorkspaceFile[] = []): string {
  const rawHtml = html.trim();
  const extraCss = files.filter((file) => /\.css$/i.test(file.path) && file.content !== css).map((file) => file.content).join('\n');
  const extraJs = files.filter((file) => /\.js$/i.test(file.path) && file.content !== js).map((file) => file.content).join('\n');
  const trimmedCss = [css.trim(), extraCss].filter(Boolean).join('\n');
  const trimmedJs = [extraJs, js.trim()].filter(Boolean).join('\n');
  const styleBlock = trimmedCss ? `<style>\n${trimmedCss}\n</style>` : '';
  const scriptBlock = trimmedJs ? `<script>\n${trimmedJs}\n</script>` : '';

  if (/<html[\s>]/i.test(rawHtml)) {
    let doc = rawHtml;
    if (styleBlock) doc = /<\/head>/i.test(doc) ? doc.replace(/<\/head>/i, `${styleBlock}\n</head>`) : `${styleBlock}\n${doc}`;
    if (scriptBlock) doc = /<\/body>/i.test(doc) ? doc.replace(/<\/body>/i, `${scriptBlock}\n</body>`) : `${doc}\n${scriptBlock}`;
    return doc;
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title.replace(/</g, '&lt;')}</title>
  ${styleBlock}
</head>
<body>
${rawHtml}
${scriptBlock}
</body>
</html>`;
}

export default function SiteEditorClient({
  siteId,
  initialTitle,
  initialDescription,
  initialHtml,
  initialCss,
  initialJs,
  initialFiles,
  initialHistory,
  previewPath,
  editorPath,
}: SiteEditorClientProps) {
  const [title, setTitle] = useState(initialTitle);
  const [description] = useState(initialDescription);
  const [html, setHtml] = useState(initialHtml);
  const [css, setCss] = useState(initialCss);
  const [js, setJs] = useState(initialJs);
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [frameKey, setFrameKey] = useState(0);
  const [files, setFiles] = useState<WorkspaceFile[]>(initialFiles?.length ? initialFiles : [{ path: 'index.html', content: initialHtml }, { path: 'styles.css', content: initialCss }, { path: 'script.js', content: initialJs }]);
  const [activeFilePath, setActiveFilePath] = useState(initialFiles?.[0]?.path || 'index.html');
  const [projectHistory, setProjectHistory] = useState<WorkspaceHistoryEntry[]>(initialHistory || []);
  const [debugPrompt, setDebugPrompt] = useState('Find bugs, broken interactions, accessibility issues and responsive layout problems. Suggest safe fixes.');
  const [debugging, setDebugging] = useState(false);
  const [terminalCommand, setTerminalCommand] = useState('help');
  const [terminalRunning, setTerminalRunning] = useState(false);
  const [terminalResult, setTerminalResult] = useState<{ command: string; exitCode: number; output: string[]; diagnostics: Array<{ severity: string; code: string; file: string; message: string; suggestion: string }>; dependencies: { declared: string[]; detected: string[]; missing: string[] } } | null>(null);

  const [debugReport, setDebugReport] = useState<{ summary: string; severity: string; findings: Array<{ title: string; severity: string; file: string; line?: number; explanation: string; fix: string }>; fixedFiles?: WorkspaceFile[]; tests: string[] } | null>(null);

  // Authentication held strictly in React state (never localStorage)
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [subscriber, setSubscriber] = useState<AuthenticatedSubscriber | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [googleUser, setGoogleUser] = useState<{ id: string; name: string; email: string; picture: string | null } | null>(null);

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

  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [aiPrompt, setAiPrompt] = useState('');
  const [aiEditing, setAiEditing] = useState(false);
  const [copiedLink, setCopiedLink] = useState<'preview' | 'editor' | null>(null);

  const assembledDoc = useMemo(
    () => buildClientPreviewDoc(title, html, css, js, files),
    [title, html, css, js, files]
  );

  const saveEditorVersion = () => {
    const createdAt = Date.now();
    const entry: WorkspaceHistoryEntry = {
      id: String(createdAt),
      label: `Version ${projectHistory.length + 1}`,
      createdAt,
      title,
      files: files.map((file) => ({ ...file })),
    };
    setProjectHistory((current) => [entry, ...current].slice(0, 20));
    setSaveNotice('Project restore point created. Save & Publish to persist it.');
  };

  const restoreProjectVersion = (id: string) => {
    const version = projectHistory.find((item) => item.id === id);
    if (!version) return;
    const restored = version.files.map((file) => ({ ...file }));
    setTitle(version.title);
    syncCoreFiles(restored);
    setActiveFilePath(restored[0]?.path || 'index.html');
    setSaveNotice(`${version.label} restored. Save & Publish to persist this version.`);
    setSaveError(null);
  };



  const handleCopyUrl = async (kind: 'preview' | 'editor') => {
    const path = kind === 'preview' ? previewPath : editorPath;
    const full = typeof window !== 'undefined' ? `${window.location.origin}${path}` : path;
    try {
      await navigator.clipboard.writeText(full);
      setCopiedLink(kind);
      setTimeout(() => setCopiedLink(null), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadHtml = () => {
    const blob = new Blob([assembledDoc], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${siteId}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSave = async (overrideToken?: string) => {
    const tokenToUse = overrideToken || sessionToken;
    if (!tokenToUse) {
      setAuthModalOpen(true);
      return;
    }

    setSaving(true);
    setSaveError(null);
    setSaveNotice(null);
    try {
      const resp = await fetch(`/api/sites/${encodeURIComponent(siteId)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenToUse}`,
        },
        body: JSON.stringify({ title, description, html, css, js, files, history: projectHistory }),
      });
      const data = (await resp.json()) as { error?: string };
      if (!resp.ok) {
        if (resp.status === 401) {
          setSessionToken(null);
          setSubscriber(null);
          setAuthModalOpen(true);
        }
        setSaveError(data.error || 'Unable to save changes.');
        return;
      }
      setSaveNotice('Saved & published to Preview link');
      setTimeout(() => setSaveNotice(null), 2500);
    } catch {
      setSaveError('Network error while saving changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleAiEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim()) return;
    if (!sessionToken) {
      setAuthModalOpen(true);
      return;
    }

    setAiEditing(true);
    setSaveError(null);
    setSaveNotice(null);
    try {
      const resp = await fetch(`/api/sites/${encodeURIComponent(siteId)}/ai-edit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          instruction: aiPrompt.trim(),
          html,
          css,
          js,
        }),
      });
      const data = (await resp.json()) as {
        site?: { title: string; html: string; css: string; js: string };
        summary?: string;
        error?: string;
      };
      if (!resp.ok || !data.site) {
        if (resp.status === 401) {
          setSessionToken(null);
          setSubscriber(null);
          setAuthModalOpen(true);
        }
        setSaveError(data.error || 'AI edit failed.');
        return;
      }

      setTitle(data.site.title);
      const updatedFiles = [...files];
      const upsertCore = (pattern: RegExp, fallback: string, content: string) => {
        const index = updatedFiles.findIndex((file) => pattern.test(file.path));
        if (index >= 0) updatedFiles[index] = { ...updatedFiles[index], content };
        else updatedFiles.push({ path: fallback, content });
      };
      upsertCore(/\.html?$/i, 'index.html', data.site.html);
      upsertCore(/\.css$/i, 'styles.css', data.site.css);
      const scriptPath = updatedFiles.find((file) => /(^|\/)script\.js$/i.test(file.path))?.path || updatedFiles.find((file) => /\.js$/i.test(file.path))?.path || 'script.js';
      const scriptIndex = updatedFiles.findIndex((file) => file.path === scriptPath);
      if (scriptIndex >= 0) updatedFiles[scriptIndex] = { ...updatedFiles[scriptIndex], content: data.site.js };
      else updatedFiles.push({ path: scriptPath, content: data.site.js });
      syncCoreFiles(updatedFiles);
      setAiPrompt('');
      setSaveNotice(data.summary || 'Updated with AI');
      setTimeout(() => setSaveNotice(null), 3000);
    } catch {
      setSaveError('Network error during AI edit.');
    } finally {
      setAiEditing(false);
    }
  };

  const activeFile = files.find((file) => file.path === activeFilePath) || files[0];
  const currentCode = activeFile?.content || '';
  const syncCoreFiles = (nextFiles: WorkspaceFile[]) => {
    setFiles(nextFiles);
    setHtml((nextFiles.find((file) => /(^|\/)index\.html?$/i.test(file.path)) || nextFiles.find((file) => /\.html?$/i.test(file.path)))?.content || '');
    setCss((nextFiles.find((file) => /(^|\/)styles?\.css$/i.test(file.path)) || nextFiles.find((file) => /\.css$/i.test(file.path)))?.content || '');
    setJs((nextFiles.find((file) => /(^|\/)script\.js$/i.test(file.path)) || nextFiles.find((file) => /\.js$/i.test(file.path)))?.content || '');
    setFrameKey((key) => key + 1);
  };
  const handleCodeChange = (value: string) => {
    if (!activeFile) return;
    const next = files.map((file) => file.path === activeFile.path ? { ...file, content: value } : file);
    setFiles(next);
    const primaryHtml = files.find((file) => /(^|\/)index\.html?$/i.test(file.path)) || files.find((file) => /\.html?$/i.test(file.path));
    const primaryCss = files.find((file) => /(^|\/)styles?\.css$/i.test(file.path)) || files.find((file) => /\.css$/i.test(file.path));
    const primaryScript = files.find((file) => /(^|\/)script\.js$/i.test(file.path)) || files.find((file) => /\.js$/i.test(file.path));
    if (/\.html?$/i.test(activeFile.path) && primaryHtml?.path === activeFile.path) setHtml(value);
    if (/\.css$/i.test(activeFile.path) && primaryCss?.path === activeFile.path) setCss(value);
    if (/\.js$/i.test(activeFile.path) && primaryScript?.path === activeFile.path) setJs(value);
  };
  const addWorkspaceFile = () => {
    const path = window.prompt('New file path (example: src/app.js):');
    if (!path) return;
    const clean = path.trim().replace(/\\/g, '/').replace(/^\/+/, '');
    if (!/^[a-zA-Z0-9._/-]{1,160}$/.test(clean) || clean.split('/').some((part) => !part || part === '.' || part === '..')) {
      setSaveError('Invalid file path. Use letters, numbers, dots, underscores, hyphens and folders.'); return;
    }
    if (files.some((file) => file.path.toLowerCase() === clean.toLowerCase())) { setSaveError('A file with this path already exists.'); return; }
    if (files.length >= 30) { setSaveError('This workspace supports up to 30 files.'); return; }
    syncCoreFiles([...files, { path: clean, content: '' }]);
    setActiveFilePath(clean); setSaveNotice(`Created ${clean}. Save & Publish to persist it.`);
  };
  const renameWorkspaceFile = () => {
    if (!activeFile) return;
    const path = window.prompt('Rename file:', activeFile.path);
    if (!path || path.trim() === activeFile.path) return;
    const clean = path.trim().replace(/\\/g, '/').replace(/^\/+/, '');
    if (!/^[a-zA-Z0-9._/-]{1,160}$/.test(clean) || clean.split('/').some((part) => !part || part === '.' || part === '..') || files.some((file) => file.path.toLowerCase() === clean.toLowerCase())) {
      setSaveError('Invalid or already-used file path.'); return;
    }
    syncCoreFiles(files.map((file) => file.path === activeFile.path ? { ...file, path: clean } : file));
    setActiveFilePath(clean); setSaveNotice(`Renamed file to ${clean}. Save & Publish to persist it.`);
  };
  const deleteWorkspaceFile = () => {
    if (!activeFile) return;
    if (files.length <= 1) { setSaveError('A project must keep at least one file.'); return; }
    if (/\.html?$/i.test(activeFile.path) && files.filter((file) => /\.html?$/i.test(file.path)).length === 1) { setSaveError('Keep at least one HTML file in the project.'); return; }
    if (!window.confirm(`Delete ${activeFile.path}? This change is saved when you click Save & Publish.`)) return;
    const next = files.filter((file) => file.path !== activeFile.path);
    syncCoreFiles(next); setActiveFilePath(next[0].path); setSaveNotice('File deleted from workspace. Save & Publish to persist it.');
  };
  const runAiDebug = async (promptOverride?: string) => {
    if (!sessionToken) { setAuthModalOpen(true); return; }
    setDebugging(true); setSaveError(null); setDebugReport(null);
    try {
      const response = await fetch(`/api/sites/${encodeURIComponent(siteId)}/debug`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionToken}` },
        body: JSON.stringify({ instruction: promptOverride || debugPrompt, files }),
      });
      const data = await response.json() as { report?: typeof debugReport; error?: string };
      if (!response.ok || !data.report) {
        if (response.status === 401) { setSessionToken(null); setSubscriber(null); setAuthModalOpen(true); }
        setSaveError(data.error || 'AI debugging failed.'); return;
      }
      setDebugReport(data.report);
    } catch { setSaveError('Network error during AI debugging.'); }
    finally { setDebugging(false); }
  };
  const runTerminalCommand = async (commandOverride?: string) => {
    const command = (commandOverride || terminalCommand).trim();
    if (!command) return;
    if (!sessionToken) { setAuthModalOpen(true); return; }
    setTerminalRunning(true);
    try {
      const response = await fetch(`/api/sites/${encodeURIComponent(siteId)}/tools`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionToken}` },
        body: JSON.stringify({ command, files }),
      });
      const data = await response.json() as { result?: NonNullable<typeof terminalResult>; error?: string };
      if (!response.ok || !data.result) {
        if (response.status === 401) { setSessionToken(null); setSubscriber(null); setAuthModalOpen(true); }
        setSaveError(data.error || 'Project command failed.');
        return;
      }
      setTerminalResult(data.result);
      setTerminalCommand(command);
    } catch {
      setSaveError('Network error while running project diagnostics.');
    } finally {
      setTerminalRunning(false);
    }
  };
  const askAiToFixBuildErrors = () => {
    if (!terminalResult) return;
    const summary = terminalResult.diagnostics.map((item) => `[${item.severity}] ${item.file}: ${item.message} Suggested fix: ${item.suggestion}`).join('\n');
    const prompt = `Act as the Hoziana Build Error Fixing Agent. Review the entire current project and address these build preflight findings. Preserve the existing architecture and working behavior. Return complete fixedFiles only for confident, minimal fixes. Do not claim you executed a build or tests.\nDiagnostics:\n${summary || terminalResult.output.join('\n')}`;
    void runAiDebug(prompt);
  };
  const applyDebugFixes = () => {
    if (!debugReport?.fixedFiles?.length) return;
    const fixes = new Map(debugReport.fixedFiles.map((file) => [file.path, file.content]));
    const next = files.map((file) => fixes.has(file.path) ? { ...file, content: fixes.get(file.path)! } : file);
    syncCoreFiles(next); setDebugReport(null); setSaveNotice('AI fixes applied locally. Review them, then Save & Publish.');
  };

  return (
    <div className="min-h-screen h-screen flex flex-col bg-[#FAFAFA] dark:bg-[#171717] text-[#0D0D0D] dark:text-[#ECECEC]">
      <header className="h-14 px-4 border-b border-[#E5E5E5] dark:border-[#2F2F2F] bg-white dark:bg-[#1E1E1E] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Chat</span>
          </Link>
          <div className="h-4 w-px bg-[#E5E5E5] dark:bg-[#3A3A3A]" />
          <Code2 className="w-4 h-4 text-[#16A34A] shrink-0" />
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-label="Website title"
            className="min-w-0 max-w-[200px] sm:max-w-[280px] bg-transparent text-sm font-semibold text-[#0D0D0D] dark:text-white focus:outline-none focus:underline truncate"
          />
          <span className="hidden lg:inline-block text-[11px] font-mono text-[#737373] dark:text-[#9B9B9B]">
            Website Editor
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleCopyUrl('editor')}
            className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] dark:border-[#3A3A3A] text-xs font-medium hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] whitespace-nowrap"
          >
            {copiedLink === 'editor' ? (
              <Check className="w-3.5 h-3.5 text-[#16A34A]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>Copy Editor Link</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadHtml}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] dark:border-[#3A3A3A] text-xs font-medium hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] whitespace-nowrap"
            title="Download single HTML file"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Export HTML</span>
          </button>

          <Link
            href={previewPath}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="editor-open-preview-link"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] dark:border-[#3A3A3A] text-xs font-medium hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] whitespace-nowrap"
          >
            <span>Open Preview</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>

          <button
            type="button"
            data-testid="editor-save-btn"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-medium whitespace-nowrap disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : sessionToken ? (
              <Save className="w-3.5 h-3.5" />
            ) : (
              <KeyRound className="w-3.5 h-3.5" />
            )}
            <span>{sessionToken ? 'Save & Publish' : 'Sign in to Save'}</span>
          </button>
        </div>
      </header>

      {(saveNotice || saveError) && (
        <div
          className={`px-4 py-2 text-xs font-medium flex items-center justify-between border-b ${
            saveError
              ? 'bg-[#FEF2F2] dark:bg-[#2C1515] text-[#B91C1C] dark:text-[#FCA5A5] border-[#FCA5A5] dark:border-[#7F1D1D]'
              : 'bg-[#F0FDF4] dark:bg-[#14291D] text-[#15803D] dark:text-[#4ADE80] border-[#BBF7D0] dark:border-[#166534]'
          }`}
        >
          <span>{saveError || saveNotice}</span>
          <button
            type="button"
            onClick={() => {
              setSaveError(null);
              setSaveNotice(null);
            }}
            className="underline ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2">
        {/* Left: Multi-file Code Editor + AI Edit prompt */}
        <section className="flex flex-col min-h-0 border-b lg:border-b-0 lg:border-r border-[#E5E5E5] dark:border-[#2F2F2F] bg-[#FFFFFF] dark:bg-[#191919]">
          <div className="flex min-h-0 flex-1">
            <aside className="w-40 shrink-0 overflow-y-auto border-r border-[#E5E5E5] dark:border-[#2F2F2F] bg-[#F8FAF8] dark:bg-[#202520] p-2">
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#68766d] dark:text-[#B5C3B8]"><Folder className="h-3 w-3" /> Files ({files.length})</span>
                <button type="button" onClick={addWorkspaceFile} title="Create file" aria-label="Create file" className="rounded-md p-1 text-[#23804a] hover:bg-[#e7f3e9] dark:hover:bg-[#293d2e]"><FilePlus2 className="h-4 w-4" /></button>
              </div>
              <div className="space-y-1">
                {files.map((file) => (
                  <button key={file.path} type="button" onClick={() => setActiveFilePath(file.path)} title={file.path} className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-[10px] font-medium transition ${activeFilePath === file.path ? 'bg-[#e4f2e7] text-[#176b3a] dark:bg-[#294331] dark:text-[#a9e5bc]' : 'text-[#657168] hover:bg-[#edf2ed] dark:text-[#C1CBC3] dark:hover:bg-[#2a302b]'}`}>
                    <Code2 className="h-3 w-3 shrink-0" /><span className="truncate">{file.path.split('/').pop()}</span>
                  </button>
                ))}
              </div>
              <div className="mt-3 flex gap-1 border-t border-[#e1e8e2] pt-2 dark:border-[#394139]">
                <button type="button" onClick={renameWorkspaceFile} disabled={!activeFile} title="Rename selected file" className="rounded-md p-1.5 text-[#68766d] hover:bg-[#e7eee8] disabled:opacity-30 dark:hover:bg-[#303a31]"><Pencil className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={deleteWorkspaceFile} disabled={!activeFile} title="Delete selected file" className="rounded-md p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-30 dark:hover:bg-red-950/30"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
              <p className="mt-3 break-words text-[9px] leading-4 text-[#89958d]">Up to 30 files · 100 KB each</p>
            </aside>
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-[#E5E5E5] bg-[#FAFAFA] px-3 dark:border-[#2F2F2F] dark:bg-[#212121]">
                <div className="flex min-w-0 items-center gap-2"><Code2 className="h-3.5 w-3.5 shrink-0 text-[#168344]" /><span className="truncate font-mono text-[11px] font-semibold">{activeFile?.path || 'No file selected'}</span></div>
                <span className="shrink-0 text-[10px] font-mono text-[#737373]">{currentCode.length.toLocaleString()} chars</span>
              </div>
              <textarea value={currentCode} onChange={(event) => handleCodeChange(event.target.value)} spellCheck={false} data-testid="site-editor-code-textarea" aria-label={`${activeFile?.path || 'Project'} source code`} className="min-h-[280px] w-full flex-1 resize-none bg-white p-4 font-mono text-xs leading-6 text-[#0D0D0D] focus:outline-none dark:bg-[#191919] dark:text-[#ECECEC]" />
            </div>
          </div>

          <div className="max-h-[52vh] shrink-0 overflow-y-auto border-t border-[#E5E5E5] dark:border-[#2F2F2F] bg-[#FAFAFA] dark:bg-[#212121] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#15803D] dark:text-[#4ADE80]"><Sparkles className="w-3.5 h-3.5" /> Hoziana Coding Agent</span>
              <span className="text-[10px] text-[#858585]">Edit · Debug · Optimize</span>
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {[
                { label: 'Fix bugs', prompt: 'Inspect the HTML, CSS and JavaScript for bugs and broken interactions. Fix them while preserving the current design and all working features.' },
                { label: 'Responsive', prompt: 'Make the entire website polished and fully responsive on mobile, tablet and desktop. Fix overflow and navigation behavior.' },
                { label: 'Improve UI', prompt: 'Upgrade the visual design to a premium, modern, consistent interface. Improve spacing, typography, hierarchy, contrast and component polish without removing content.' },
                { label: 'SEO', prompt: 'Improve technical and on-page SEO: semantic HTML, page title, meta description, heading hierarchy, accessible links and useful structured metadata where appropriate.' },
                { label: 'Accessibility', prompt: 'Audit and improve accessibility: semantic landmarks, keyboard navigation, visible focus, labels, alt text placeholders where needed, contrast and reduced-motion support.' },
                { label: 'Animations', prompt: 'Add subtle, performant micro-interactions and entrance animations. Respect prefers-reduced-motion and avoid distracting effects.' },
              ].map((action) => (
                <button key={action.label} type="button" disabled={aiEditing} onClick={() => setAiPrompt(action.prompt)} className="shrink-0 rounded-full border border-[#DCE6DF] dark:border-[#3A3A3A] bg-white dark:bg-[#191919] px-3 py-1.5 text-[10px] font-semibold text-[#536257] dark:text-[#C5D1C8] hover:border-[#16A34A] hover:text-[#15803D] disabled:opacity-50">{action.label}</button>
              ))}
            </div>
            <form onSubmit={(e) => void handleAiEdit(e)} className="flex items-center gap-2">
              <input
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="Describe the next change. The agent updates your code and preview…"
                className="flex-1 min-w-0 rounded-lg border border-[#E5E5E5] dark:border-[#3A3A3A] bg-white dark:bg-[#171717] px-3 py-2.5 text-xs text-[#0D0D0D] dark:text-white placeholder:text-[#8E8E8E] focus:outline-none focus:border-[#16A34A]"
              />
              <button type="submit" disabled={aiEditing || !aiPrompt.trim()} className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[#0D0D0D] dark:bg-white text-white dark:text-[#0D0D0D] text-xs font-medium hover:opacity-90 disabled:opacity-50 whitespace-nowrap">
                {aiEditing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>{aiEditing ? 'Working…' : 'Run agent'}</span>
              </button>
            </form>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex min-w-0 items-center gap-2">
                <History className="h-3.5 w-3.5 text-[#23804a]" />
                <span className="text-[10px] font-semibold text-[#737373] dark:text-[#A3A3A3]">Project history</span>
                <select value="" onChange={(event) => restoreProjectVersion(event.target.value)} aria-label="Restore a saved project version" className="min-w-0 max-w-[210px] rounded-md border border-[#E5E5E5] bg-white px-2 py-1.5 text-[10px] text-[#555] dark:border-[#3A3A3A] dark:bg-[#191919] dark:text-[#DDD]">
                  <option value="">Restore version ({projectHistory.length}/20)</option>
                  {projectHistory.map((version) => <option key={version.id} value={version.id}>{version.label} · {new Date(version.createdAt).toLocaleString()}</option>)}
                </select>
              </div>
              <button type="button" onClick={saveEditorVersion} className="shrink-0 rounded-md border border-[#DCE6DF] bg-white px-2.5 py-1.5 text-[10px] font-semibold text-[#15803D] hover:border-[#16A34A] dark:border-[#3A3A3A] dark:bg-[#191919]">Save version</button>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-[#e2e9e3] pt-2 dark:border-[#343b35]">
              <Bug className="h-3.5 w-3.5 text-[#b36b20]" />
              <input value={debugPrompt} onChange={(event) => setDebugPrompt(event.target.value)} placeholder="Describe a bug or ask for a full project audit…" className="min-w-[140px] flex-1 rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-[10px] dark:border-[#3A3A3A] dark:bg-[#171717]" />
              <button type="button" onClick={() => void runAiDebug()} disabled={debugging || !debugPrompt.trim()} className="inline-flex items-center gap-1.5 rounded-lg bg-[#8a4b16] px-3 py-2 text-[10px] font-bold text-white disabled:opacity-50">{debugging ? <Loader2 className="h-3 w-3 animate-spin" /> : <Bug className="h-3 w-3" />}{debugging ? 'Checking…' : 'AI Debug'}</button>
            </div>
            <section className="space-y-2 border-t border-[#e2e9e3] pt-2 dark:border-[#343b35]" aria-label="Project terminal and build tools">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#3c566b] dark:text-[#a8c5df]"><Terminal className="h-3.5 w-3.5" /> Developer Terminal</span>
                <div className="flex items-center gap-1.5">
                  <Link href={previewPath} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-md border border-[#DCE6DF] bg-white px-2 py-1 text-[9px] font-semibold text-[#176b3a] dark:border-[#3A3A3A] dark:bg-[#191919]"><Play className="h-3 w-3" /> Preview server</Link>
                  <button type="button" disabled={terminalRunning} onClick={() => void runTerminalCommand('deps')} className="inline-flex items-center gap-1 rounded-md border border-[#DCE6DF] bg-white px-2 py-1 text-[9px] font-semibold text-[#536257] disabled:opacity-50 dark:border-[#3A3A3A] dark:bg-[#191919]"><PackageSearch className="h-3 w-3" /> Dependencies</button>
                  <button type="button" disabled={terminalRunning} onClick={() => void runTerminalCommand('build')} className="inline-flex items-center gap-1 rounded-md bg-[#176b3a] px-2 py-1 text-[9px] font-bold text-white disabled:opacity-50"><Wrench className="h-3 w-3" /> Build check</button>
                </div>
              </div>
              <form onSubmit={(event) => { event.preventDefault(); void runTerminalCommand(); }} className="flex gap-1.5">
                <span className="flex items-center rounded-lg bg-[#17221b] px-2 font-mono text-[10px] text-[#8be0a8]">$</span>
                <input value={terminalCommand} onChange={(event) => setTerminalCommand(event.target.value)} aria-label="Project command" placeholder="help, ls, tree, cat, deps, check, build, preview" className="min-w-0 flex-1 rounded-lg border border-[#DCE6DF] bg-white px-2.5 py-2 font-mono text-[10px] dark:border-[#3A3A3A] dark:bg-[#171717]" />
                <button type="submit" disabled={terminalRunning || !terminalCommand.trim()} className="rounded-lg bg-[#17221b] px-3 py-2 text-[10px] font-bold text-white disabled:opacity-50">{terminalRunning ? 'Running…' : 'Run'}</button>
              </form>
              <div className="flex flex-wrap gap-1">
                {['help','ls','tree','deps','check','build','preview'].map((command) => <button key={command} type="button" disabled={terminalRunning} onClick={() => { setTerminalCommand(command); void runTerminalCommand(command); }} className="rounded-md border border-[#E5E5E5] bg-white px-2 py-1 font-mono text-[9px] text-[#59665d] hover:border-[#16A34A] disabled:opacity-50 dark:border-[#3A3A3A] dark:bg-[#191919] dark:text-[#c5d1c8]">{command}</button>)}
              </div>
              {terminalResult && <div className="max-h-44 space-y-2 overflow-y-auto rounded-lg border border-[#26372c] bg-[#101914] p-3 font-mono text-[9px] text-[#d5e5d9]">
                <div className="flex items-center justify-between gap-2 text-[#8be0a8]"><span>{terminalResult.command} · exit {terminalResult.exitCode}</span><span>{terminalResult.diagnostics.filter((item) => item.severity === 'error').length} errors / {terminalResult.diagnostics.filter((item) => item.severity === 'warning').length} warnings</span></div>
                {terminalResult.output.map((line, index) => <p key={index} className="whitespace-pre-wrap break-words">{line}</p>)}
                {terminalResult.diagnostics.length > 0 && <div className="border-t border-[#304337] pt-2">
                  {terminalResult.diagnostics.map((item, index) => <div key={index} className="mb-2"><p className={item.severity === 'error' ? 'text-[#ff9b9b]' : 'text-[#f3d28d]'}>[{item.severity.toUpperCase()}] {item.file} · {item.code}</p><p>{item.message}</p><p className="text-[#9bb6a3]">Fix: {item.suggestion}</p></div>)}
                </div>}
                <p className="border-t border-[#304337] pt-2 text-[#93a99a]">Safe workspace runner · static diagnostics only · no arbitrary shell execution.</p>
                {terminalResult.diagnostics.some((item) => item.severity === 'error' || item.severity === 'warning') && <button type="button" onClick={askAiToFixBuildErrors} disabled={debugging} className="inline-flex items-center gap-1.5 rounded-md bg-[#277b4a] px-2.5 py-1.5 font-sans text-[9px] font-bold text-white disabled:opacity-50"><Wrench className="h-3 w-3" /> {debugging ? 'AI reviewing…' : 'Ask AI to fix errors'}</button>}
              </div>}
            </section>
            {debugReport && <div className="max-h-48 space-y-2 overflow-y-auto rounded-lg border border-[#eadcc9] bg-[#fffaf2] p-3 text-[#5d4936] dark:border-[#58452e] dark:bg-[#2a241b] dark:text-[#ead6bd]">
              <div className="flex items-start justify-between gap-2"><strong className="text-[11px]">{debugReport.summary}</strong><span className="shrink-0 text-[9px] font-bold uppercase">{debugReport.severity}</span></div>
              {debugReport.findings.map((finding, index) => <div key={index} className="border-t border-[#eadcc9] pt-2 text-[10px] leading-4 dark:border-[#58452e]"><strong>{finding.title}</strong><span className="ml-2 text-[9px] opacity-70">{finding.file}{finding.line ? `:${finding.line}` : ''}</span><p className="mt-1">{finding.explanation}</p><p className="mt-1 opacity-80">Fix: {finding.fix}</p></div>)}
              {debugReport.tests.length > 0 && <p className="text-[9px]">Suggested tests: {debugReport.tests.join(' · ')}</p>}<p className="text-[9px] opacity-70">AI static analysis only. No build or tests were executed automatically.</p>
              {debugReport.fixedFiles?.length ? <button type="button" onClick={applyDebugFixes} className="rounded-md bg-[#176b3a] px-3 py-1.5 text-[10px] font-bold text-white">Apply AI fixes to editor</button> : <p className="text-[9px] opacity-70">No automatic patch supplied. Review the findings above.</p>}
            </div>}

            </div>
          </div>
        </section>

        {/* Right: Live Sandboxed Preview */}
        <section className="flex flex-col min-h-0 bg-[#F3F4F6] dark:bg-[#121212]">
          <div className="h-10 px-3 border-b border-[#E5E5E5] dark:border-[#2F2F2F] flex items-center justify-between gap-2 bg-[#FAFAFA] dark:bg-[#212121]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-medium text-[#5D5D5D] dark:text-[#B4B4B4]">
                Live Preview
              </span>
              <span className="text-[11px] font-mono text-[#737373] truncate">{previewPath}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleCopyUrl('preview')}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#EBEBEB] dark:hover:bg-[#2F2F2F]"
              >
                {copiedLink === 'preview' ? (
                  <Check className="w-3 h-3 text-[#16A34A]" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
                <span>Copy URL</span>
              </button>
              <div className="inline-flex items-center rounded-lg border border-[#E5E5E5] dark:border-[#3A3A3A] p-0.5" role="group" aria-label="Preview device size">
                <button
                  type="button"
                  onClick={() => setViewport('desktop')}
                  aria-pressed={viewport === 'desktop'}
                  className={`rounded-md p-1.5 transition ${viewport === 'desktop' ? 'bg-white dark:bg-[#3A3A3A] text-[#15803D] shadow-sm' : 'text-[#777] hover:bg-[#EBEBEB] dark:hover:bg-[#2F2F2F]'}`}
                  aria-label="Desktop preview"
                  title="Desktop · fluid width"
                >
                  <Monitor className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewport('tablet')}
                  aria-pressed={viewport === 'tablet'}
                  className={`rounded-md p-1.5 transition ${viewport === 'tablet' ? 'bg-white dark:bg-[#3A3A3A] text-[#15803D] shadow-sm' : 'text-[#777] hover:bg-[#EBEBEB] dark:hover:bg-[#2F2F2F]'}`}
                  aria-label="Tablet preview"
                  title="Tablet · 768px"
                >
                  <Tablet className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewport('mobile')}
                  aria-pressed={viewport === 'mobile'}
                  className={`rounded-md p-1.5 transition ${viewport === 'mobile' ? 'bg-white dark:bg-[#3A3A3A] text-[#15803D] shadow-sm' : 'text-[#777] hover:bg-[#EBEBEB] dark:hover:bg-[#2F2F2F]'}`}
                  aria-label="Mobile preview"
                  title="Mobile · 390px"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => setFrameKey((k) => k + 1)}
                className="p-1 rounded-md text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#EBEBEB] dark:hover:bg-[#2F2F2F]"
                aria-label="Refresh preview"
                title="Refresh preview"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-auto flex items-stretch justify-center p-3">
            <div
              className="bg-white rounded-xl border border-[#E5E5E5] dark:border-[#2F2F2F] shadow-xs overflow-hidden transition-[width] duration-300 max-w-full h-full"
              style={{ width: viewport === 'mobile' ? '390px' : viewport === 'tablet' ? '768px' : '100%' }}
            >
              <iframe
                key={frameKey}
                title={`${title} Editor Preview`}
                data-testid="site-editor-preview-iframe"
                sandbox="allow-scripts allow-forms allow-modals"
                srcDoc={assembledDoc}
                className="w-full h-full min-h-[420px] border-0 bg-white"
              />
            </div>
          </div>
        </section>
      </div>

      <SubscriberAuthModal
        isOpen={authModalOpen}
        subscriber={subscriber}
        pendingTaskNotice={false}
        googleUser={googleUser}
        onGoogleSignIn={() => window.location.assign('/api/auth/google')}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={({ token, user }) => {
          setSessionToken(token);
          setSubscriber(user);
          void handleSave(token);
        }}
        onSignOut={() => {
          setSessionToken(null);
          setSubscriber(null);
          void fetch('/api/auth/google/logout', { method: 'POST' }).finally(() => setGoogleUser(null));
        }}
      />
    </div>
  );
}
