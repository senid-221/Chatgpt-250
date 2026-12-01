'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight, Code2, Eye, LayoutTemplate, Loader2, Search, Sparkles } from 'lucide-react';

type Template = {
  id: string; name: string; category: string; description: string; accent: string; tags: string[];
  html: string; css: string; js: string;
};
const categories = ['All', 'Business', 'Portfolio', 'Commerce', 'Food', 'SaaS', 'Editorial'];

function previewDocument(template: Template) {
  const html = template.html.trim();
  const css = template.css.trim();
  const js = template.js.trim();
  const style = css ? '<style>' + css + '</style>' : '';
  const script = js ? '<script>' + js.replace(/<\/script/gi, '<\\/script') + '<\/script>' : '';
  if (/<html/i.test(html)) {
    let doc = html;
    doc = doc.includes('</head>') ? doc.replace('</head>', style + '</head>') : style + doc;
    doc = doc.includes('</body>') ? doc.replace('</body>', script + '</body>') : doc + script;
    return doc;
  }
  return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + style + '</head><body>' + html + script + '</body></html>';
}

export default function SiteTemplateGallery() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/sites/templates')
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || 'Templates ntizabonetse.');
        if (active) setTemplates(Array.isArray(payload.templates) ? payload.templates : []);
      })
      .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : 'Network error.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const filtered = useMemo(() => templates.filter((item) => {
    const matchesCategory = category === 'All' || item.category === category;
    const haystack = [item.name, item.description, ...item.tags].join(' ').toLowerCase();
    return matchesCategory && haystack.includes(query.toLowerCase().trim());
  }), [templates, category, query]);

  const createFromTemplate = async (template: Template) => {
    setCreating(template.id); setError('');
    try {
      const response = await fetch('/api/sites/templates', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateId: template.id }),
      });
      const payload = await response.json();
      if (response.status === 401) {
        window.location.assign('/?subscriberSignIn=1');
        return;
      }
      if (!response.ok || !payload.site?.siteId) throw new Error(payload.error || 'Website ntiyakozwe.');
      window.location.assign(payload.site.editorPath || '/');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Ntibyashobotse gukora website.');
    } finally { setCreating(null); }
  };

  return (
    <main className="min-h-screen bg-[#f7f8f7] text-[#15221a]">
      <header className="sticky top-0 z-20 border-b border-[#e5ebe6] bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-7">
          <div className="flex items-center gap-3"><Link href="/" className="rounded-xl p-2 hover:bg-[#f1f4f1]" aria-label="Back to Hoziana"><ArrowLeft className="h-4 w-4"/></Link><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e6f3e9] text-[#178348]"><Code2 className="h-5 w-5"/></span><div><div className="text-sm font-extrabold tracking-tight">Hoziana Studio</div><div className="text-[10px] text-[#7b887f]">Website builder</div></div></div>
          <Link href="/" className="rounded-full border border-[#dce6df] px-4 py-2 text-xs font-semibold hover:bg-[#f7faf7]">Open AI workspace <ArrowUpRight className="ml-1 inline h-3.5 w-3.5"/></Link>
        </div>
      </header>
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-7 sm:py-12">
        <section className="relative overflow-hidden rounded-[28px] bg-[#102f20] px-6 py-10 text-white sm:px-10 sm:py-14">
          <div className="pointer-events-none absolute -right-20 -top-32 h-80 w-80 rounded-full bg-[#3bbf78]/20 blur-3xl"/>
          <div className="relative max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.16em] text-[#b8edca]"><Sparkles className="h-3.5 w-3.5"/> AI Website Studio</span>
            <h1 className="mt-5 text-4xl font-black leading-[1.03] tracking-[-.055em] sm:text-6xl">Start with a template.<br/><span className="text-[#83d9a3]">Make it yours.</span></h1>
            <p className="mt-4 max-w-xl text-sm leading-7 text-white/70 sm:text-base">Hitamo design, urebe preview ako kanya, uyifungure muri code editor uhindure HTML, CSS na JavaScript, cyangwa usabe AI kuyinoza.</p>
            <div className="mt-7 flex flex-wrap gap-3"><Link href="/sites/planner" className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-xs font-bold text-[#123b27] hover:bg-[#e7f8ed]"><Sparkles className="h-4 w-4"/> Plan a project with AI</Link><span className="inline-flex items-center gap-2 rounded-full border border-white/20 px-5 py-3 text-xs font-semibold text-white/80"><Eye className="h-4 w-4"/> Live responsive previews</span></div>
          </div>
        </section>

        <section className="mt-9 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div><div className="flex items-center gap-2 text-xs font-bold text-[#27804a]"><LayoutTemplate className="h-4 w-4"/> STARTER LIBRARY</div><h2 className="mt-1 text-2xl font-black tracking-tight">Choose your starting point</h2><p className="mt-1 text-xs text-[#758178]">{templates.length} editable starter designs · preview before creating</p></div>
          <label className="flex h-11 w-full items-center gap-2 rounded-xl border border-[#dfe7e1] bg-white px-3 lg:max-w-sm"><Search className="h-4 w-4 text-[#819087]"/><input value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="Search templates, styles..." className="w-full bg-transparent text-xs outline-none placeholder:text-[#9aa59d]"/></label>
        </section>

        <div className="mt-5 flex gap-2 overflow-x-auto pb-2">{categories.map((item)=><button key={item} onClick={()=>setCategory(item)} className={`shrink-0 rounded-full px-4 py-2 text-[11px] font-bold transition ${category===item?'bg-[#173d2b] text-white':'border border-[#dfe7e1] bg-white text-[#68766d] hover:border-[#9ac8a8]'}`}>{item}</button>)}</div>

        {error && <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">{error}</div>}
        {loading ? (<div className="grid gap-5 pt-5 md:grid-cols-2 xl:grid-cols-3">{[1,2,3].map((n)=>(<div key={n} className="h-[390px] animate-pulse rounded-2xl bg-white" />))}</div>) : (
          <div className="grid gap-5 pt-5 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((template)=>(
              <article key={template.id} className="group overflow-hidden rounded-[22px] border border-[#e3eae4] bg-white shadow-[0_8px_30px_rgba(21,49,31,.035)] transition hover:-translate-y-1 hover:shadow-[0_18px_45px_rgba(21,49,31,.10)]">
                <div className="relative h-[245px] overflow-hidden border-b border-[#edf1ed] bg-[#f2f4f2]">
                  <iframe title={template.name+' live preview'} srcDoc={previewDocument(template)} sandbox="allow-scripts" loading="lazy" className="pointer-events-none h-[700px] w-[150%] origin-top-left scale-[.66] bg-white" />
                  <div className="absolute right-3 top-3 rounded-full border border-white/70 bg-white/90 px-2.5 py-1 text-[9px] font-bold text-[#46554b] shadow-sm">{template.category}</div>
                </div>
                <div className="p-5">
                  <div className="flex items-start justify-between gap-3"><div><h3 className="text-base font-extrabold tracking-tight">{template.name}</h3><p className="mt-1.5 min-h-10 text-xs leading-5 text-[#738077]">{template.description}</p></div><span className="mt-1 h-3 w-3 shrink-0 rounded-full" style={{background:template.accent}}/></div>
                  <div className="mt-3 flex flex-wrap gap-1.5">{template.tags.map((tag)=><span key={tag} className="rounded-full bg-[#f2f6f2] px-2.5 py-1 text-[9px] font-semibold text-[#6d7a70]">{tag}</span>)}</div>
                  <button type="button" onClick={()=>void createFromTemplate(template)} disabled={creating!==null} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#173d2b] px-4 py-3 text-xs font-bold text-white transition hover:bg-[#22583a] disabled:cursor-wait disabled:opacity-60">{creating===template.id?<Loader2 className="h-4 w-4 animate-spin"/>:<Code2 className="h-4 w-4"/>}{creating===template.id?'Creating your website…':'Use this template'}<ArrowUpRight className="h-3.5 w-3.5"/></button>
                </div>
              </article>
            ))}
          </div>
        )}
        {!loading && filtered.length===0 && <div className="rounded-2xl border border-dashed border-[#d5e0d7] py-16 text-center"><p className="text-sm font-bold">No templates found</p><p className="mt-1 text-xs text-[#7b887f]">Try another search or category.</p></div>}
        <footer className="mt-12 flex flex-col gap-2 border-t border-[#e2e9e3] pt-6 text-[10px] text-[#8a968d] sm:flex-row sm:justify-between"><span>Hoziana AI Coding Studio · Starter templates are fully editable.</span><span>HTML · CSS · JavaScript · Live Preview</span></footer>
      </div>
    </main>
  );
}
