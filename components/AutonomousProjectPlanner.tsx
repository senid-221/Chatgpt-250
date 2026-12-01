'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight, CheckCircle2, ChevronDown, Clipboard, Code2, FileCode2, FolderTree, Loader2, Play, ShieldCheck, Sparkles, WandSparkles } from 'lucide-react';

type Plan = {
  title: string; description: string;
  architecture: { overview: string; frontend: string[]; backend: string[]; data: string[]; security: string[] };
  tasks: Array<{ title: string; description: string; phase: string; priority: 'high' | 'medium' | 'low' }>;
  files: Array<{ path: string; purpose: string; content: string }>;
  codeReview: { score: number; summary: string; findings: string[]; tests: string[] };
};
type PlannerResponse = { plan: Plan; site: { editorPath: string; previewPath: string; title: string }; message: string };

const examples = [
  'Build a modern online shop for a Kigali fashion brand. Include product categories, product cards, search, cart interactions, mobile navigation and a clear checkout demo. Use a premium green and cream visual identity.',
  'Create a portfolio website for a freelance photographer with a visual gallery, about section, services, testimonials and a contact form clearly marked as a demo.',
  'Build a SaaS landing page for an AI accounting assistant with pricing cards, feature sections, FAQ accordion and responsive navigation.',
];

export default function AutonomousProjectPlanner() {
  const [brief, setBrief] = useState('');
  const [projectType, setProjectType] = useState('Website / web application');
  const [stack, setStack] = useState('HTML, CSS and vanilla JavaScript');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<PlannerResponse | null>(null);
  const [activeFile, setActiveFile] = useState('');
  const [copied, setCopied] = useState(false);

  const runPlanner = async (event: React.FormEvent) => {
    event.preventDefault();
    if (brief.trim().length < 12) { setError('Sobanura umushinga mu buryo burambuye kurushaho.'); return; }
    setLoading(true); setError(''); setResult(null);
    try {
      const response = await fetch('/api/sites/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ brief: brief.trim(), projectType, preferredStack: stack }) });
      const payload = await response.json();
      if (response.status === 401) { window.location.assign('/?subscriberSignIn=1'); return; }
      if (!response.ok || !payload.plan || !payload.site) throw new Error(payload.error || 'Project planning ntibyashobotse.');
      setResult(payload as PlannerResponse);
      setActiveFile(payload.plan.files?.[0]?.path || '');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Network error. Ongera ugerageze.'); }
    finally { setLoading(false); }
  };

  const currentFile = result?.plan.files.find((file) => file.path === activeFile);
  const copyFile = async () => {
    if (!currentFile) return;
    try { await navigator.clipboard.writeText(currentFile.content); setCopied(true); window.setTimeout(() => setCopied(false), 1800); }
    catch { setError('Ntibyashobotse gukoporora file kuri iki gikoresho.'); }
  };

  return (
    <main className="min-h-screen bg-[#f6f8f6] text-[#17231b]">
      <header className="sticky top-0 z-20 border-b border-[#e2e9e3] bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-7">
          <div className="flex items-center gap-3"><Link href="/sites/templates" className="rounded-xl p-2 hover:bg-[#f0f4f0]" aria-label="Back to Website Studio"><ArrowLeft className="h-4 w-4" /></Link><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e5f4e9] text-[#16834a]"><WandSparkles className="h-5 w-5" /></span><div><div className="text-sm font-extrabold">Hoziana Project Planner</div><div className="text-[10px] text-[#7b887f]">Plan · Build · Review</div></div></div>
          <Link href="/sites/templates" className="rounded-full border border-[#dce6df] px-4 py-2 text-xs font-semibold hover:bg-[#f7faf7]">Template library <ArrowUpRight className="ml-1 inline h-3.5 w-3.5" /></Link>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-7 sm:py-12">
        <section className="relative overflow-hidden rounded-[28px] bg-[#102f20] px-6 py-9 text-white sm:px-10 sm:py-12">
          <div className="pointer-events-none absolute -right-16 -top-28 h-80 w-80 rounded-full bg-[#3bbf78]/20 blur-3xl" />
          <div className="relative max-w-3xl"><span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.15em] text-[#b8edca]"><Sparkles className="h-3.5 w-3.5" /> Autonomous coding workflow</span><h1 className="mt-5 text-4xl font-black leading-[1.04] tracking-[-.05em] sm:text-6xl">From idea to a<br /><span className="text-[#83d9a3]">buildable project.</span></h1><p className="mt-4 max-w-2xl text-sm leading-7 text-white/70">Sobanura icyo ushaka kubaka. Hoziana izategura architecture, ibikorwa bikurikirana, starter files na code review, hanyuma ibike website muri Studio yawe.</p></div>
        </section>

        <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <section className="h-fit rounded-[24px] border border-[#e1e9e2] bg-white p-5 shadow-[0_8px_30px_rgba(21,49,31,.035)] sm:p-6">
            <div className="flex items-center gap-2 text-xs font-bold text-[#23804a]"><WandSparkles className="h-4 w-4" /> PROJECT BRIEF</div>
            <h2 className="mt-2 text-xl font-black tracking-tight">What are we building?</h2>
            <p className="mt-1 text-xs leading-5 text-[#78847b]">Vuga audience, pages, features, design, language n'ibyo website igomba gukora.</p>
            <form onSubmit={(event) => void runPlanner(event)} className="mt-5 space-y-4">
              <label className="block"><span className="mb-1.5 block text-[11px] font-bold text-[#59665d]">Project type</span><select value={projectType} onChange={(event) => setProjectType(event.target.value)} className="h-11 w-full rounded-xl border border-[#dfe7e1] bg-white px-3 text-xs outline-none focus:border-[#249455]"><option>Website / web application</option><option>Online store / e-commerce</option><option>Business website</option><option>Portfolio / personal brand</option><option>SaaS product</option><option>Dashboard / admin panel</option><option>Blog / publication</option></select></label>
              <label className="block"><span className="mb-1.5 block text-[11px] font-bold text-[#59665d]">Project requirements</span><textarea value={brief} onChange={(event) => setBrief(event.target.value)} rows={9} maxLength={6000} placeholder="Example: Build an online marketplace for local sellers in Rwanda. Visitors can browse categories, search products, view seller profiles and add items to a demo cart. The design should be mobile-first, modern and available in Kinyarwanda and English..." className="w-full resize-y rounded-xl border border-[#dfe7e1] bg-[#fbfcfb] px-3 py-3 text-xs leading-6 outline-none placeholder:text-[#9aa59d] focus:border-[#249455]" /><div className="mt-1 text-right text-[10px] text-[#89958c]">{brief.length}/6000</div></label>
              <label className="block"><span className="mb-1.5 block text-[11px] font-bold text-[#59665d]">Preferred stack</span><select value={stack} onChange={(event) => setStack(event.target.value)} className="h-11 w-full rounded-xl border border-[#dfe7e1] bg-white px-3 text-xs outline-none focus:border-[#249455]"><option>HTML, CSS and vanilla JavaScript</option><option>Next.js / React (architecture plan; static starter output)</option><option>TypeScript and modern frontend</option><option>Recommend the simplest suitable stack</option></select></label>
              <div><div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-[#849087]">Try an example</div><div className="flex flex-wrap gap-2">{examples.map((example, index) => <button key={index} type="button" onClick={() => setBrief(example)} className="rounded-full border border-[#dfe7e1] px-3 py-1.5 text-[10px] font-semibold text-[#627066] hover:border-[#8fc5a0] hover:text-[#16834a]">{['Online shop', 'Portfolio', 'SaaS landing page'][index]}</button>)}</div></div>
              {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">{error}</div>}
              <button type="submit" disabled={loading || brief.trim().length < 12} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#153d29] px-4 text-xs font-bold text-white transition hover:bg-[#1c5637] disabled:cursor-not-allowed disabled:opacity-50">{loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Planning architecture and files…</> : <><Play className="h-4 w-4" /> Plan & generate starter project</>}</button>
              <p className="text-center text-[10px] leading-5 text-[#8a958d]">Requires an authenticated Hoziana subscriber account and a configured AI provider.</p>
            </form>
          </section>

          <section className="min-w-0">
            {!result && <div className="flex min-h-[440px] flex-col items-center justify-center rounded-[24px] border border-dashed border-[#cfdcd1] bg-white/70 px-7 text-center"><span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#e7f4e9] text-[#23804a]"><FolderTree className="h-8 w-8" /></span><h2 className="mt-5 text-lg font-black">Your project blueprint appears here</h2><p className="mt-2 max-w-sm text-xs leading-6 text-[#7a867d]">Architecture, task breakdown, generated starter files and code review will be organized into one workspace after planning.</p><div className="mt-6 grid w-full max-w-md grid-cols-2 gap-2 text-left">{[['01','Architecture'],['02','Task roadmap'],['03','Generated files'],['04','Code review']].map(([n,label])=><div key={n} className="rounded-xl border border-[#e5ece6] bg-white p-3"><div className="text-[10px] font-bold text-[#2b8a51]">{n}</div><div className="mt-1 text-xs font-bold">{label}</div></div>)}</div></div>}
            }
            {result && <div className="space-y-5">
              <div className="rounded-[22px] border border-[#dce9df] bg-white p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="text-[10px] font-bold uppercase tracking-wider text-[#26824b]">Project plan ready</div><h2 className="mt-1 text-2xl font-black tracking-tight">{result.plan.title}</h2><p className="mt-2 text-xs leading-6 text-[#748078]">{result.plan.description}</p></div><span className="rounded-full bg-[#e8f5eb] px-3 py-1.5 text-[10px] font-bold text-[#23804a]">{result.plan.tasks.length} tasks</span></div><div className="mt-4 rounded-xl bg-[#f5f8f5] p-3 text-xs leading-6 text-[#59675e]"><strong>Architecture overview</strong><p className="mt-1">{result.plan.architecture.overview}</p></div><div className="mt-4 flex flex-wrap gap-2"><Link href={result.site.editorPath} className="inline-flex items-center gap-2 rounded-full bg-[#153d29] px-4 py-2.5 text-[11px] font-bold text-white hover:bg-[#1c5637]">Open in Code Editor <ArrowUpRight className="h-3.5 w-3.5" /></Link><Link href={result.site.previewPath} target="_blank" className="inline-flex items-center gap-2 rounded-full border border-[#dce6df] px-4 py-2.5 text-[11px] font-bold text-[#385342] hover:bg-[#f7faf7]">Live preview <ArrowUpRight className="h-3.5 w-3.5" /></Link></div></div>

              <div className="rounded-[22px] border border-[#e1e9e2] bg-white p-5"><div className="flex items-center gap-2 text-sm font-extrabold"><FolderTree className="h-4 w-4 text-[#27834d]" /> Architecture</div><div className="mt-4 grid gap-4 sm:grid-cols-2">{([['Frontend',result.plan.architecture.frontend],['Backend',result.plan.architecture.backend],['Data',result.plan.architecture.data],['Security',result.plan.architecture.security]] as [string,string[]][]).map(([label,items])=><div key={label}><div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-[#7c8a80]">{label}</div><ul className="space-y-1.5">{(items || []).map((item,index)=><li key={index} className="flex gap-2 text-[11px] leading-5 text-[#56645a]"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#36a263]" />{item}</li>)}</ul></div>)}</div></div>

              <div className="rounded-[22px] border border-[#e1e9e2] bg-white p-5"><div className="flex items-center gap-2 text-sm font-extrabold"><CheckCircle2 className="h-4 w-4 text-[#27834d]" /> Implementation roadmap</div><div className="mt-4 space-y-3">{result.plan.tasks.map((task,index)=><div key={index} className="flex gap-3 rounded-xl bg-[#f8faf8] p-3"><div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#e5f3e8] text-[10px] font-black text-[#23804a]">{index+1}</div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><strong className="text-xs">{task.title}</strong><span className="rounded-full bg-white px-2 py-0.5 text-[9px] font-bold text-[#6d7a70]">{task.phase}</span><span className={'rounded-full px-2 py-0.5 text-[9px] font-bold ' + (task.priority==='high'?'bg-red-50 text-red-700':task.priority==='medium'?'bg-amber-50 text-amber-700':'bg-slate-100 text-slate-600')}>{task.priority}</span></div><p className="mt-1 text-[11px] leading-5 text-[#718076]">{task.description}</p></div></div>)}</div></div>

              <div className="rounded-[22px] border border-[#e1e9e2] bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2 text-sm font-extrabold"><FileCode2 className="h-4 w-4 text-[#27834d]" /> Generated project files</div><span className="text-[10px] text-[#839087]">{result.plan.files.length} files · starter output</span></div><div className="mt-4 grid gap-3 md:grid-cols-[170px_minmax(0,1fr)]">
                <div className="space-y-1">{result.plan.files.map((file)=><button key={file.path} type="button" onClick={()=>setActiveFile(file.path)} className={'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[10px] font-semibold ' + (activeFile===file.path?'bg-[#eaf5ec] text-[#1b7842]':'text-[#66736a] hover:bg-[#f4f7f4]')}><Code2 className="h-3.5 w-3.5 shrink-0"/><span className="truncate">{file.path}</span></button>)}</div>
                <div className="min-w-0 overflow-hidden rounded-xl border border-[#e5ebe6] bg-[#17221b]"><div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2"><div className="min-w-0"><div className="truncate text-[10px] font-bold text-white">{currentFile?.path || 'Select a file'}</div><div className="truncate text-[9px] text-white/50">{currentFile?.purpose}</div></div><button type="button" onClick={()=>void copyFile()} disabled={!currentFile} className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white/10 px-2 py-1.5 text-[9px] font-bold text-white hover:bg-white/20 disabled:opacity-40">{copied?<CheckCircle2 className="h-3 w-3"/>:<Clipboard className="h-3 w-3"/>}{copied?'Copied':'Copy'}</button></div><pre className="max-h-[360px] overflow-auto p-3 text-[10px] leading-5 text-[#d5e6d9]"><code>{currentFile?.content || 'No file selected.'}</code></pre></div>
              </div></div>

              <div className="rounded-[22px] border border-[#e1e9e2] bg-white p-5"><div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2 text-sm font-extrabold"><ShieldCheck className="h-4 w-4 text-[#27834d]" /> Static code review</div><div className="text-xl font-black text-[#23804a]">{result.plan.codeReview.score}<span className="text-xs text-[#8a958d]">/100</span></div></div><p className="mt-2 text-xs leading-6 text-[#657269]">{result.plan.codeReview.summary}</p><div className="mt-4 grid gap-4 sm:grid-cols-2"><div><div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-[#7c8a80]">Findings & limitations</div><ul className="space-y-2">{result.plan.codeReview.findings.map((item,index)=><li key={index} className="text-[11px] leading-5 text-[#59675e]">• {item}</li>)}</ul></div><div><div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-[#7c8a80]">Suggested tests</div><ul className="space-y-2">{result.plan.codeReview.tests.map((item,index)=><li key={index} className="text-[11px] leading-5 text-[#59675e]">• {item}</li>)}</ul></div></div><p className="mt-4 rounded-lg bg-[#fff8e8] px-3 py-2 text-[10px] leading-5 text-[#866a2f]">This is an AI-generated static review. Tests have not been run automatically.</p></div>
            </div>}
          </section>
        </div>
      </div>
    </main>
  );
}