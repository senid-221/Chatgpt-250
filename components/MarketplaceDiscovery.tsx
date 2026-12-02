'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Bookmark, MapPin, MessageCircle, Package, Search, Share2, SlidersHorizontal, Sparkles, Store } from 'lucide-react';

type Category = { category_id: string; name_rw: string; name_en: string; listing_kind: string };
type Listing = {
  listingId: string; kind: 'product' | 'service'; title: string; description?: string | null; featured?: boolean; sellerFeatured?: boolean;
  priceFrw: number | null; priceUnit?: string | null; availability?: string | null; category: string;
  owner: { id: string; name: string; businessName?: string | null; whatsapp?: string | null; phone?: string | null; province?: string | null; district?: string | null; sector?: string | null; photo?: string | null };
  images: string[];
};

const money = (value: number | null) => value == null ? 'Igiciro kiraganirwaho' : new Intl.NumberFormat('rw-RW').format(value) + ' RWF';

export default function MarketplaceDiscovery() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<Listing[]>([]);
  const [query, setQuery] = useState('');
  const [district, setDistrict] = useState('');
  const [category, setCategory] = useState('');
  const [kind, setKind] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [pickedSellers, setPickedSellers] = useState<string[]>([]);
  const [showPicks, setShowPicks] = useState(false);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    fetch('/api/marketplace/categories', { cache: 'no-store' })
      .then((r) => r.ok ? r.json() : Promise.reject(new Error('Categories unavailable')))
      .then((d) => setCategories(Array.isArray(d.categories) ? d.categories : []))
      .catch(() => setCategories([]));
  }, []);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    const params = new URLSearchParams({ q: query, limit: '20' });
    if (district.trim()) params.set('district', district.trim());
    if (category) params.set('category', category);
    if (kind) params.set('kind', kind);
    try {
      const response = await fetch('/api/marketplace/search?' + params.toString(), { cache: 'no-store' });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Ishakisha ntiryakunze.');
      setItems(Array.isArray(payload.results) ? payload.results : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ntibyashobotse kubona ibicuruzwa.');
      setItems([]);
    } finally { setLoading(false); }
  }, [query, district, category, kind]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 280);
    return () => window.clearTimeout(timer);
  }, [load]);

  const pickedItems = useMemo(() => items.filter((item) => picked.includes(item.listingId) || pickedSellers.includes(item.owner.id)), [items, picked, pickedSellers]);
  const togglePick = (id: string) => setPicked((current) => current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);
  const toggleSeller = (id: string) => setPickedSellers((current) => current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);

  const shareItems = async (selected: Listing[]) => {
    if (!selected.length || sharing) return;
    setSharing(true);
    const text = selected.map((item) => `${item.title} — ${money(item.priceFrw)} | ${item.owner.businessName || item.owner.name}${item.owner.district ? ' · ' + item.owner.district : ''}`).join('\n');
    const url = typeof window !== 'undefined' ? window.location.origin + '/marketplace' : '';
    try {
      if (navigator.share) await navigator.share({ title: 'Hoziana Marketplace', text, url });
      else if (navigator.clipboard) { await navigator.clipboard.writeText(text + '\n' + url); alert('Amakuru yakoporowe. Ushobora kuyasangiza abandi.'); }
    } catch { /* Share sheet dismissed by user. */ }
    finally { setSharing(false); }
  };

  const clearFilters = () => { setQuery(''); setDistrict(''); setCategory(''); setKind(''); };
  const shown = showPicks ? pickedItems : items;
  const featuredItems = items.filter((item) => item.featured);
  const featuredSellers = Array.from(new Map(items.filter((item) => item.sellerFeatured).map((item) => [item.owner.id, item])).values());

  return (
    <main className="min-h-screen overflow-hidden bg-[#f5f7f4] text-[#17231c] dark:bg-[#101813] dark:text-[#eef5ef]">
      <div className="pointer-events-none fixed inset-0 -z-0 opacity-70" aria-hidden="true">
        <div className="absolute -top-36 right-[-8rem] h-[28rem] w-[28rem] rounded-full bg-emerald-300/25 blur-3xl" />
        <div className="absolute top-[32rem] -left-40 h-80 w-80 rounded-full bg-lime-200/20 blur-3xl" />
      </div>
      <div className="relative z-10 mx-auto max-w-7xl px-4 pb-20 pt-5 sm:px-6 lg:px-8">
        <nav className="flex items-center justify-between gap-3">
          <a href="/" className="flex items-center gap-2 font-semibold tracking-tight"><span className="grid h-10 w-10 place-items-center rounded-2xl bg-[#123b2a] text-white shadow-lg shadow-emerald-950/15"><Store className="h-5 w-5" /></span><span>Hoziana <span className="text-emerald-700 dark:text-emerald-400">Market</span></span></a>
          <div className="flex items-center gap-2">
            <button onClick={() => setShowPicks((v) => !v)} className={'relative flex items-center gap-2 rounded-full border px-3 py-2 text-sm font-medium transition ' + (showPicks ? 'border-emerald-700 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300' : 'border-black/10 bg-white/75 hover:border-emerald-500 dark:border-white/10 dark:bg-white/5')}><Bookmark className="h-4 w-4" /> Ibyatoranyijwe <span className="rounded-full bg-emerald-700 px-1.5 text-[11px] text-white">{picked.length + pickedSellers.length}</span></button>
            <a href="/marketplace/seller" className="hidden rounded-full bg-[#123b2a] px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-emerald-950/15 transition hover:-translate-y-0.5 sm:inline-flex">Shyiraho ibicuruzwa <ArrowRight className="ml-2 h-4 w-4" /></a>
          </div>
        </nav>

        <section className="relative mt-8 overflow-hidden rounded-[2rem] bg-[#102f22] px-6 py-10 text-white shadow-2xl shadow-emerald-950/15 sm:px-10 sm:py-14">
          <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle at 15% 20%, #9ee7b5 0, transparent 30%), radial-gradient(circle at 90% 70%, #b4e76d 0, transparent 28%)' }} />
          <div className="absolute -right-12 -top-16 h-64 w-64 rounded-full border border-white/10 sm:h-80 sm:w-80" />
          <div className="absolute -right-2 -top-6 h-44 w-44 rounded-full border border-white/10 sm:h-60 sm:w-60" />
          <div className="relative max-w-3xl">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-emerald-100"><Sparkles className="h-3.5 w-3.5" /> Isoko rihuriza abantu n’ubucuruzi</div>
            <div className="flex items-center gap-3"><img src="https://cdn-icons-png.flaticon.com/512/3275/3275287.png" alt="" className="h-14 w-14 shrink-0 object-contain drop-shadow-lg sm:h-20 sm:w-20" /><h1 className="max-w-2xl text-4xl font-semibold leading-[1.08] tracking-tight sm:text-6xl">Shaka icyo ukeneye.<br /><span className="text-[#a8e6b8]">Hura n’ugicuruza.</span></h1></div>
            <p className="mt-5 max-w-xl text-sm leading-6 text-emerald-50/75 sm:text-base">Menya ibicuruzwa na serivisi by’abacuruzi bemejwe muri Hoziana. Toranya ibyo ukunda, ubisangize abandi, cyangwa uvugane n’umucuruzi ako kanya.</p><p className="mt-3 text-[10px] text-emerald-100/60">Seller icon designed by <a href="https://www.flaticon.com/free-icons/seller" target="_blank" rel="noreferrer" className="underline">Freepik on Flaticon</a>.</p>
            <div className="mt-8 grid max-w-3xl gap-2 rounded-2xl bg-white p-2 shadow-xl shadow-black/20 sm:grid-cols-[1fr_180px_auto]">
              <label className="flex min-w-0 items-center gap-3 rounded-xl px-3 py-2 text-[#193326]"><Search className="h-5 w-5 shrink-0 text-emerald-700" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Shaka ibicuruzwa, serivisi cyangwa umucuruzi..." className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-[#84948a]" /></label>
              <label className="flex items-center gap-2 border-t border-[#e7eee8] px-3 py-2 text-[#193326] sm:border-l sm:border-t-0"><MapPin className="h-4 w-4 shrink-0 text-emerald-700" /><input value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="Akarere" className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-[#84948a]" /></label>
              <button onClick={() => void load()} className="flex items-center justify-center gap-2 rounded-xl bg-[#167346] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#105b36]"><Search className="h-4 w-4" /> Shakisha</button>
            </div>
          </div>
        </section>

        <section className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="text-xs font-semibold uppercase tracking-[.2em] text-emerald-700 dark:text-emerald-400">Marketplace discovery</p><h2 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">{showPicks ? 'Ibyatoranyijwe byawe' : 'Vumbura ibiri ku isoko'}</h2><p className="mt-1 text-sm text-[#718077] dark:text-[#9aaa9f]">Ibicuruzwa na serivisi byemejwe gusa ni byo bigaragara hano.</p></div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setKind('')} className={'rounded-full px-4 py-2 text-sm font-medium transition ' + (!kind ? 'bg-[#123b2a] text-white shadow-md' : 'border border-black/10 bg-white/70 hover:border-emerald-500 dark:border-white/10 dark:bg-white/5')}>Byose</button>
            <button onClick={() => setKind('product')} className={'rounded-full px-4 py-2 text-sm font-medium transition ' + (kind === 'product' ? 'bg-[#123b2a] text-white shadow-md' : 'border border-black/10 bg-white/70 hover:border-emerald-500 dark:border-white/10 dark:bg-white/5')}>Ibicuruzwa</button>
            <button onClick={() => setKind('service')} className={'rounded-full px-4 py-2 text-sm font-medium transition ' + (kind === 'service' ? 'bg-[#123b2a] text-white shadow-md' : 'border border-black/10 bg-white/70 hover:border-emerald-500 dark:border-white/10 dark:bg-white/5')}>Serivisi</button>
          </div>
        </section>

        <section className="mt-5 flex gap-2 overflow-x-auto pb-2">
          <button onClick={() => setCategory('')} className={'shrink-0 rounded-full border px-4 py-2 text-xs font-medium transition ' + (!category ? 'border-emerald-700 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300' : 'border-black/10 bg-white/70 dark:border-white/10 dark:bg-white/5')}>Ibyiciro byose</button>
          {categories.map((item) => <button key={item.category_id} onClick={() => setCategory(category === item.category_id ? '' : item.category_id)} className={'shrink-0 rounded-full border px-4 py-2 text-xs font-medium transition ' + (category === item.category_id ? 'border-emerald-700 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300' : 'border-black/10 bg-white/70 hover:border-emerald-500 dark:border-white/10 dark:bg-white/5')}>{item.name_rw}</button>)}
        </section>

        <div className="mt-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[#718077] dark:text-[#9aaa9f]"><SlidersHorizontal className="h-4 w-4" /> {loading ? 'Turashakisha...' : shown.length + ' byabonetse'}</div>
          <div className="flex items-center gap-3"><button onClick={clearFilters} className="text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400">Siba filters</button>{(picked.length > 0 || pickedSellers.length > 0) && <button onClick={() => void shareItems(pickedItems)} disabled={sharing} className="inline-flex items-center gap-2 rounded-full bg-emerald-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-50"><Share2 className="h-3.5 w-3.5" /> Sangiza ibyo watoranyije</button>}</div>
        </div>

        {!showPicks && !loading && (featuredItems.length > 0 || featuredSellers.length > 0) && (
          <section className="mt-9 rounded-[2rem] border border-amber-300/50 bg-gradient-to-br from-amber-50 via-white to-emerald-50 p-5 shadow-[0_16px_50px_rgba(120,90,20,.08)] dark:border-amber-200/10 dark:from-[#292519] dark:via-[#17231c] dark:to-[#14271c] sm:p-7">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div><p className="text-xs font-bold uppercase tracking-[.2em] text-amber-700 dark:text-amber-300">Hoziana spotlight</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">Byashyizwe imbere na Hoziana</h2><p className="mt-1 text-sm text-[#718077] dark:text-[#a5b4a9]">Ibicuruzwa n’abacuruzi Hoziana yahisemo kugaragaza mbere.</p></div>
              <span className="w-fit rounded-full border border-amber-500/30 bg-amber-100/70 px-3 py-1 text-[11px] font-semibold text-amber-800 dark:bg-amber-300/10 dark:text-amber-200">Featured</span>
            </div>
            {featuredItems.length > 0 && <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{featuredItems.slice(0,3).map((item) => <button key={item.listingId} onClick={() => { setShowPicks(false); setQuery(item.title); }} className="group flex min-w-0 items-center gap-3 rounded-2xl border border-amber-900/10 bg-white/85 p-3 text-left shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg dark:border-white/10 dark:bg-white/5"><div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-emerald-100 dark:bg-white/10">{item.images?.[0] ? <img src={item.images[0]} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-110" /> : <div className="grid h-full place-items-center"><Package className="h-6 w-6" /></div>}</div><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{item.title}</span><span className="mt-1 block truncate text-xs text-emerald-700 dark:text-emerald-300">{money(item.priceFrw)}</span><span className="mt-1 block text-[10px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">Byashyizwe imbere</span></span><ArrowRight className="h-4 w-4 shrink-0 transition group-hover:translate-x-1" /></button>)}</div>}
            {featuredSellers.length > 0 && <div className="mt-5 flex flex-wrap gap-2">{featuredSellers.slice(0,6).map((item) => <button key={item.owner.id} onClick={() => { setShowPicks(false); setQuery(item.owner.businessName || item.owner.name); }} className="inline-flex items-center gap-2 rounded-full border border-emerald-900/10 bg-white/80 py-1.5 pl-1.5 pr-3 text-xs font-semibold transition hover:-translate-y-0.5 hover:shadow-md dark:border-white/10 dark:bg-white/5">{item.owner.photo ? <img src={item.owner.photo} alt="" className="h-7 w-7 rounded-full object-cover" /> : <span className="grid h-7 w-7 place-items-center rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"><Store className="h-3.5 w-3.5" /></span>}{item.owner.businessName || item.owner.name}<span className="rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-bold text-amber-800 dark:bg-amber-300/10 dark:text-amber-200">Featured</span></button>)}</div>}
          </section>
        )}
        {error && <div role="alert" className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">{error}</div>}
        {loading ? <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="overflow-hidden rounded-3xl border border-black/5 bg-white p-3 dark:border-white/10 dark:bg-white/5"><div className="aspect-[4/3] animate-pulse rounded-2xl bg-[#e7eee8] dark:bg-white/10" /><div className="mt-4 h-4 w-2/3 animate-pulse rounded bg-[#e7eee8] dark:bg-white/10" /><div className="mt-3 h-3 w-1/2 animate-pulse rounded bg-[#e7eee8] dark:bg-white/10" /></div>)}</div> :
          shown.length === 0 ? <div className="mt-6 rounded-3xl border border-dashed border-emerald-900/20 bg-white/60 px-6 py-16 text-center dark:border-white/10 dark:bg-white/5"><div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"><Package className="h-6 w-6" /></div><h3 className="mt-4 text-lg font-semibold">{showPicks ? 'Nta kintu uratoranya.' : 'Nta bicuruzwa bihuye n’ishakisha.'}</h3><p className="mt-2 text-sm text-[#718077] dark:text-[#9aaa9f]">{showPicks ? 'Kanda ku kimenyetso cyo kubika ku gicuruzwa ushaka kuzigama.' : 'Gerageza guhindura amagambo washakishije cyangwa filters.'}</p><button onClick={() => { setShowPicks(false); clearFilters(); }} className="mt-5 text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-400">Reba ibiri ku isoko</button></div> :
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {shown.map((item, index) => {
              const isPicked = picked.includes(item.listingId);
              const isSellerPicked = pickedSellers.includes(item.owner.id);
              const image = item.images?.[0];
              const location = [item.owner.sector, item.owner.district, item.owner.province].filter(Boolean).join(', ');
              const wa = item.owner.whatsapp?.replace(/[^0-9]/g, '');
              return <article key={item.listingId} style={{ animationDelay: Math.min(index * 55, 440) + 'ms' }} className="market-card group overflow-hidden rounded-[1.6rem] border border-black/[.06] bg-white shadow-[0_8px_30px_rgba(20,55,35,.045)] transition duration-300 hover:-translate-y-1 hover:border-emerald-700/20 hover:shadow-[0_18px_45px_rgba(20,90,50,.12)] dark:border-white/10 dark:bg-[#18251d]">
                <div className="relative aspect-[4/3] overflow-hidden bg-[#e8eee9] dark:bg-[#24372b]">
                  {image ? <img src={image} alt={item.title} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-110" /> : <div className="grid h-full place-items-center text-emerald-900/30 dark:text-emerald-100/30"><Package className="h-12 w-12" /></div>}
                  <div className="absolute left-3 top-3 rounded-full border border-white/30 bg-[#102f22]/85 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-white backdrop-blur">{item.kind === 'service' ? 'Serivisi' : 'Igicuruzwa'}</div>{(item.featured || item.sellerFeatured) && <div className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full border border-amber-100/50 bg-amber-300/95 px-2.5 py-1 text-[10px] font-bold text-amber-950 shadow-lg"><Sparkles className="h-3 w-3" /> Featured</div>}
                  <button onClick={() => togglePick(item.listingId)} aria-label={isPicked ? 'Kuramo mu byatoranyijwe' : 'Toranya iki gicuruzwa'} className={'absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full border backdrop-blur transition ' + (isPicked ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-white/50 bg-white/85 text-[#193326] hover:scale-110')}><Bookmark className={'h-4 w-4 ' + (isPicked ? 'fill-current' : '')} /></button>
                </div>
                <div className="p-4">
                  <p className="text-[10px] font-semibold uppercase tracking-[.15em] text-emerald-700 dark:text-emerald-400">{item.category}</p>
                  <h3 className="mt-1 line-clamp-1 text-base font-semibold">{item.title}</h3>
                  {item.description && <p className="mt-1 line-clamp-2 min-h-9 text-xs leading-5 text-[#75847a] dark:text-[#a5b4a9]">{item.description}</p>}
                  <p className="mt-3 text-base font-bold tracking-tight text-[#14643b] dark:text-[#8ee0a8]">{money(item.priceFrw)}{item.priceUnit ? <span className="ml-1 text-[10px] font-medium text-[#718077]">/{item.priceUnit}</span> : null}</p>
                  <div className="mt-3 flex items-center gap-2 border-t border-black/[.06] pt-3 dark:border-white/10">
                    {item.owner.photo ? <img src={item.owner.photo} alt="" className="h-8 w-8 rounded-full object-cover" /> : <div className="grid h-8 w-8 place-items-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">{(item.owner.businessName || item.owner.name || 'H').slice(0,1).toUpperCase()}</div>}
                    <div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">{item.owner.businessName || item.owner.name}</p><p className="flex items-center gap-1 truncate text-[10px] text-[#87948b]"><MapPin className="h-3 w-3 shrink-0" />{location || 'Aho ari ho hose'}</p></div>
                    <button onClick={() => toggleSeller(item.owner.id)} aria-label={isSellerPicked ? 'Kuramo umucuruzi mu byatoranyijwe' : 'Toranya umucuruzi'} title={isSellerPicked ? 'Umucuruzi yatoranyijwe' : 'Toranya umucuruzi'} className={'grid h-9 w-9 shrink-0 place-items-center rounded-full border transition hover:scale-110 ' + (isSellerPicked ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-black/5 bg-white text-emerald-800 dark:border-white/10 dark:bg-white/5 dark:text-emerald-300')}><Store className="h-4 w-4" /></button>{wa ? <a href={'https://wa.me/' + wa + '?text=' + encodeURIComponent('Muraho, nabonye ' + item.title + ' kuri Hoziana Marketplace. Mwamfasha kumenya byinshi?')} target="_blank" rel="noreferrer" aria-label="Vugana n'umucuruzi kuri WhatsApp" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#e8f7ec] text-[#168044] transition hover:scale-110 hover:bg-[#168044] hover:text-white dark:bg-emerald-950 dark:text-emerald-300"><MessageCircle className="h-4 w-4" /></a> : <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#f1f4f1] text-[#a2aca5] dark:bg-white/5"><Store className="h-4 w-4" /></span>}
                  </div>
                </div>
              </article>;
            })}
          </div>
        }
        <footer className="mt-14 flex flex-col items-center justify-between gap-4 border-t border-black/5 pt-7 text-xs text-[#87948b] dark:border-white/10 sm:flex-row"><span>© {new Date().getFullYear()} Hoziana Marketplace · Isoko ryizewe</span><a href="/marketplace/seller" className="inline-flex items-center gap-2 font-semibold text-emerald-700 hover:underline dark:text-emerald-400">Uri umucuruzi? Tangira hano <ArrowRight className="h-3.5 w-3.5" /></a></footer>
      </div>
    </main>
  );
}
