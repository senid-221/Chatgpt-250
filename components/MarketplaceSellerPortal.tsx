'use client';

import React, { type FormEvent, useCallback, useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Clock3, Loader2, LogIn, PackagePlus, RefreshCw, Store } from 'lucide-react';

type LocationOption = { id: string; name: string };
type Category = { category_id: string; name_rw: string; name_en: string; description?: string; listing_kind: string; requires_credential_review: boolean };
type Seller = { profile_id: string; category_id: string; display_name: string; business_name: string | null; description: string; email: string; phone: string; whatsapp: string; province: string | null; district: string | null; sector: string | null; status: string; verification_status: string; created_at: number | string };
type Listing = { listing_id: string; listing_kind: string; title: string; description: string | null; price_frw: number | string | null; status: string; created_at: number | string };
type PortalData = { identity?: { email: string; name: string; provider: string }; profile?: Seller | null; listings?: Listing[]; error?: string };

const fieldClass = 'w-full rounded-xl border border-[#DADADA] dark:border-[#454545] bg-white dark:bg-[#252525] px-3.5 py-3 text-sm outline-none focus:border-[#16A34A]';
const labelClass = 'mb-1.5 block text-xs font-medium text-[#404040] dark:text-[#D4D4D4]';

export default function MarketplaceSellerPortal() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [provinces, setProvinces] = useState<LocationOption[]>([]);
  const [districts, setDistricts] = useState<LocationOption[]>([]);
  const [sectors, setSectors] = useState<LocationOption[]>([]);
  const [cells, setCells] = useState<LocationOption[]>([]);
  const [villages, setVillages] = useState<LocationOption[]>([]);
  const [locationError, setLocationError] = useState('');
  const [data, setData] = useState<PortalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [listingOpen, setListingOpen] = useState(false);
  const [listingBusy, setListingBusy] = useState(false);
  const [credentialBusy, setCredentialBusy] = useState(false);
  const [credentialUploading, setCredentialUploading] = useState(false);
  const [credential, setCredential] = useState({ type: 'Business registration', issuer: '', number: '', documentUrl: '' });
  const [form, setForm] = useState({ categoryId: '', displayName: '', businessName: '', description: '', phone: '', whatsapp: '', province: '', district: '', sector: '', cell: '', village: '', provinceLocationId: '', districtLocationId: '', sectorLocationId: '', cellLocationId: '', villageLocationId: '', profilePhotoUrl: '' });
  const [listing, setListing] = useState({ categoryId: '', kind: 'product', title: '', description: '', priceFrw: '' });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [profileResponse, categoryResponse] = await Promise.all([
        fetch('/api/marketplace/profiles', { cache: 'no-store', credentials: 'same-origin' }),
        fetch('/api/marketplace/categories', { cache: 'no-store' }),
      ]);
      const categoryPayload = await categoryResponse.json().catch(() => ({}));
      if (categoryResponse.ok) setCategories(Array.isArray(categoryPayload.categories) ? categoryPayload.categories : []);
      const payload = await profileResponse.json().catch(() => ({})) as PortalData;
      if (profileResponse.ok) {
        setData(payload);
        if (payload.profile) {
          setForm((current) => ({ ...current, categoryId: payload.profile?.category_id || current.categoryId, displayName: payload.profile?.display_name || current.displayName, businessName: payload.profile?.business_name || current.businessName }));
        } else if (payload.identity?.name) {
          setForm((current) => ({ ...current, displayName: current.displayName || payload.identity?.name || '' }));
        }
      } else if (profileResponse.status === 401) {
        setData(null);
      } else {
        setError(payload.error || 'Ntibyashobotse kubona amakuru y’umucuruzi.');
      }
    } catch {
      setError('Network error. Ongera ugerageze.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    let active = true;
    fetch('/api/marketplace/locations?level=province', { cache: 'force-cache' })
      .then((r) => r.json()).then((p) => { if (active && Array.isArray(p.locations)) setProvinces(p.locations); else if (active) setLocationError(p.error || 'Location directory ntiraboneka.'); })
      .catch(() => { if (active) setLocationError('Ntibyashobotse kubona urutonde rw’aho ukorera.'); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!form.provinceLocationId) { setDistricts([]); return; }
    let active = true;
    fetch('/api/marketplace/locations?level=district&parentId=' + encodeURIComponent(form.provinceLocationId), { cache: 'force-cache' })
      .then((r) => r.json()).then((p) => { if (active) setDistricts(Array.isArray(p.locations) ? p.locations : []); });
    return () => { active = false; };
  }, [form.provinceLocationId]);
  useEffect(() => {
    if (!form.districtLocationId) { setSectors([]); return; }
    let active = true;
    fetch('/api/marketplace/locations?level=sector&parentId=' + encodeURIComponent(form.districtLocationId), { cache: 'force-cache' })
      .then((r) => r.json()).then((p) => { if (active) setSectors(Array.isArray(p.locations) ? p.locations : []); });
    return () => { active = false; };
  }, [form.districtLocationId]);
  useEffect(() => {
    if (!form.sectorLocationId) { setCells([]); return; }
    let active = true;
    fetch('/api/marketplace/locations?level=cell&parentId=' + encodeURIComponent(form.sectorLocationId), { cache: 'force-cache' })
      .then((r) => r.json()).then((p) => { if (active) setCells(Array.isArray(p.locations) ? p.locations : []); });
    return () => { active = false; };
  }, [form.sectorLocationId]);
  useEffect(() => {
    if (!form.cellLocationId) { setVillages([]); return; }
    let active = true;
    fetch('/api/marketplace/locations?level=village&parentId=' + encodeURIComponent(form.cellLocationId), { cache: 'force-cache' })
      .then((r) => r.json()).then((p) => { if (active) setVillages(Array.isArray(p.locations) ? p.locations : []); });
    return () => { active = false; };
  }, [form.cellLocationId]);

  const register = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true); setError(''); setNotice('');
    try {
      const response = await fetch('/api/marketplace/profiles', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(form),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.ok) { setError(payload.error || 'Kwiyandikisha ntibyashobotse.'); return; }
      setNotice(payload.existing ? 'Usanzwe ufite konti y’umucuruzi. Dore uko ihagaze.' : 'Kwiyandikisha byakiriwe. Konti yawe iri gutegereza kwemezwa na Admin.');
      await load();
    } catch { setError('Network error mu gihe cyo kwiyandikisha.'); }
    finally { setSubmitting(false); }
  };

  const createListing = async (event: FormEvent) => {
    event.preventDefault();
    if (!data?.profile) return;
    setListingBusy(true); setError(''); setNotice('');
    try {
      const response = await fetch('/api/marketplace/listings', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
        body: JSON.stringify({ profileId: data.profile.profile_id, categoryId: listing.categoryId || data.profile.category_id, kind: listing.kind, title: listing.title, description: listing.description, priceFrw: listing.priceFrw ? Number(listing.priceFrw) : null }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.ok) { setError(payload.error || 'Ntibyashobotse kongeramo igicuruzwa.'); return; }
      setNotice('Igicuruzwa/serivisi byoherejwe. Biri gutegereza kwemezwa na Admin.');
      setListing({ categoryId: '', kind: 'product', title: '', description: '', priceFrw: '' });
      setListingOpen(false);
      await load();
    } catch { setError('Network error mu gihe cyo kohereza igicuruzwa.'); }
    finally { setListingBusy(false); }
  };

  const uploadCredentialFile = async (file: File) => {
    setCredentialUploading(true); setError(''); setNotice('');
    try {
      const body = new FormData();
      body.set('file', file);
      const response = await fetch('/api/marketplace/credentials/upload', { method: 'POST', body, credentials: 'same-origin' });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.url) { setError(payload.error || 'Inyandiko ntiyabitswe.'); return; }
      setCredential((current) => ({ ...current, documentUrl: payload.url }));
      setNotice('Inyandiko yabitswe neza. Kanda Ohereza icyangombwa kugira ngo ijye kwa Admin.');
    } catch { setError('Network error mu kubika inyandiko.'); }
    finally { setCredentialUploading(false); }
  };

  const submitCredential = async (event: FormEvent) => {
    event.preventDefault();
    if (!data?.profile) return;
    setCredentialBusy(true); setError(''); setNotice('');
    try {
      const response = await fetch('/api/marketplace/credentials', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
        body: JSON.stringify({ profileId: data.profile.profile_id, ...credential }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.ok) { setError(payload.error || 'Icyangombwa nticyoherejwe.'); return; }
      setNotice('Icyangombwa cyakiriwe. Admin azakigenzura.');
      setCredential({ type: 'Business registration', issuer: '', number: '', documentUrl: '' });
    } catch { setError('Network error mu kohereza icyangombwa.'); }
    finally { setCredentialBusy(false); }
  };

  const statusLabel = (status: string) => (({ pending: 'Birategereje kwemezwa', approved: 'Yemejwe', rejected: 'Yanzwe', suspended: 'Yahagaritswe', published: 'Yashyizwe ku isoko', archived: 'Yahagaritswe', verified: 'Byagenzuwe' } as Record<string, string>)[status] || status);
  const listingCategories = categories.filter((category) => category.listing_kind === 'both' || category.listing_kind === listing.kind);
  const defaultListingCategoryId = listingCategories.some((category) => category.category_id === data?.profile?.category_id) ? data?.profile?.category_id || '' : listingCategories[0]?.category_id || '';
  const statusClass = (status: string) => status === 'approved' || status === 'published' || status === 'verified' ? 'text-[#15803D] bg-[#DCFCE7] dark:bg-[#14351F] dark:text-[#86EFAC]' : status === 'rejected' || status === 'suspended' || status === 'archived' ? 'text-[#B91C1C] bg-[#FEE2E2] dark:bg-[#3A1C1C] dark:text-[#FCA5A5]' : 'text-[#A16207] bg-[#FEF3C7] dark:bg-[#3A2D12] dark:text-[#FDE68A]';

  return (
    <main className="min-h-screen bg-[#F7F8F7] dark:bg-[#171717] text-[#171717] dark:text-[#ECECEC] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <a href="/" className="inline-flex items-center gap-2 text-sm text-[#626262] hover:text-[#15803D]"><ArrowLeft className="h-4 w-4" /> Subira kuri Hoziana</a>
        <header className="rounded-3xl bg-[#123B2A] p-6 sm:p-8 text-white">
          <div className="flex items-center gap-3"><div className="rounded-2xl bg-white/10 p-3"><Store className="h-7 w-7" /></div><div><p className="text-xs uppercase tracking-[0.18em] text-white/70">Hoziana Marketplace</p><h1 className="text-2xl sm:text-3xl font-semibold">Become a Seller</h1></div></div>
          <p className="mt-4 max-w-xl text-sm leading-6 text-white/80">Iyandikishe nk’umucuruzi, wohereze amakuru y’ubucuruzi bwawe, hanyuma Admin ayasuzume mbere y’uko utangira gucuruza.</p>
        </header>

        {error && <div role="alert" className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</div>}
        {notice && <div role="status" className="rounded-xl border border-green-300 bg-green-50 px-4 py-3 text-sm text-green-800 dark:bg-green-950/30 dark:text-green-300">{notice}</div>}

        {loading ? <div className="flex items-center gap-2 py-12 text-sm text-[#737373]"><Loader2 className="h-5 w-5 animate-spin" /> Turimo kureba konti yawe...</div> : !data ? (
          <section className="rounded-2xl border border-[#E5E5E5] dark:border-[#333] bg-white dark:bg-[#212121] p-6 space-y-4">
            <h2 className="text-lg font-semibold">Injira kugira ngo ukomeze</h2>
            <p className="text-sm text-[#666] dark:text-[#AAA]">Koresha Google. Niba ufite User ID na Password, banza winjire na Google ukoresha email ihujwe na konti yawe, hanyuma winjize User ID na Password.</p>
            <a href="/api/auth/google" className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#123B2A] px-4 py-3 text-sm font-medium text-white"><LogIn className="h-4 w-4" /> Komeza na Google</a>
            <a href="/?subscriberSignIn=1" className="block text-center text-sm font-medium text-[#15803D] underline underline-offset-4">Umaze kwinjira na Google? Koresha User ID na Password</a>
          </section>
        ) : data.profile ? (
          <>
            <section className="rounded-2xl border border-[#E5E5E5] dark:border-[#333] bg-white dark:bg-[#212121] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs text-[#737373]">Seller account</p><h2 className="text-xl font-semibold">{data.profile.business_name || data.profile.display_name}</h2><p className="mt-1 text-xs text-[#737373]">{data.identity?.email}</p></div><span className={'rounded-full px-3 py-1.5 text-xs font-medium ' + statusClass(data.profile.status)}>{statusLabel(data.profile.status)}</span></div>
              <div className="grid gap-3 text-sm sm:grid-cols-2"><div><span className="text-xs text-[#737373]">Telephone</span><p>{data.profile.phone}</p></div><div><span className="text-xs text-[#737373]">WhatsApp</span><p>{data.profile.whatsapp}</p></div><div><span className="text-xs text-[#737373]">Aho ukorera</span><p>{[data.profile.district, data.profile.sector].filter(Boolean).join(', ') || 'Ntabwo hatanzwe'}</p></div><div><span className="text-xs text-[#737373]">Verification</span><p>{statusLabel(data.profile.verification_status)}</p></div></div>
              {data.profile.status === 'pending' && <p className="rounded-xl bg-[#FEF3C7] dark:bg-[#3A2D12] px-3 py-3 text-sm text-[#92400E] dark:text-[#FDE68A]"><Clock3 className="mr-2 inline h-4 w-4" /> Konti yawe iri gusuzumwa. Uzamenyeshwa nyuma yo kwemezwa.</p>}
              {data.profile.status === 'approved' && <p className="rounded-xl bg-[#DCFCE7] dark:bg-[#14351F] px-3 py-3 text-sm text-[#166534] dark:text-[#86EFAC]"><CheckCircle2 className="mr-2 inline h-4 w-4" /> Konti yawe yemejwe. Ushobora kohereza ibicuruzwa na serivisi.</p>}
              <button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-lg border border-[#DDD] dark:border-[#444] px-3 py-2 text-xs"><RefreshCw className="h-3.5 w-3.5" /> Refresh</button>
            </section>
            {categories.find((category) => category.category_id === data.profile?.category_id)?.requires_credential_review && (
              <form onSubmit={(e) => void submitCredential(e)} className="rounded-2xl border border-[#E5E5E5] dark:border-[#333] bg-white dark:bg-[#212121] p-5 sm:p-6 space-y-3">
                <div><h2 className="text-lg font-semibold">Ibyangombwa byo kwemeza ubucuruzi</h2><p className="mt-1 text-xs text-[#737373]">Iki cyiciro gisaba icyangombwa cyemejwe mbere y’uko Admin yemeza konti yawe. Ohereza PDF cyangwa ifoto y’icyangombwa; izabikwa kuri Hoziana Cloudinary.</p></div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div><label className={labelClass}>Ubwoko bw’icyangombwa</label><input required className={fieldClass} value={credential.type} onChange={(e) => setCredential({ ...credential, type: e.target.value })} /></div>
                  <div><label className={labelClass}>Urwego rwagitanze</label><input className={fieldClass} value={credential.issuer} onChange={(e) => setCredential({ ...credential, issuer: e.target.value })} /></div>
                  <div><label className={labelClass}>Nimero y’icyangombwa</label><input className={fieldClass} value={credential.number} onChange={(e) => setCredential({ ...credential, number: e.target.value })} /></div>
                  <div><label className={labelClass}>Inyandiko (PDF, JPG, PNG cyangwa WEBP)</label><input type="file" accept=".pdf,image/jpeg,image/png,image/webp" className={fieldClass} disabled={credentialUploading} onChange={(e) => { const file = e.target.files?.[0]; if (file) void uploadCredentialFile(file); }} />{credentialUploading && <p className="mt-1 text-xs text-[#737373]">Inyandiko irabikwa...</p>}</div>
                </div>
                <button disabled={credentialBusy || credentialUploading || !credential.documentUrl} className="rounded-xl bg-[#123B2A] px-4 py-3 text-sm font-medium text-white disabled:opacity-60">{credentialBusy ? 'Birimo koherezwa...' : 'Ohereza icyangombwa'}</button>
              </form>
            )}
            <section className="rounded-2xl border border-[#E5E5E5] dark:border-[#333] bg-white dark:bg-[#212121] p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-semibold">Ibicuruzwa na serivisi</h2><button type="button" disabled={data.profile.status !== 'approved' && data.profile.status !== 'pending'} onClick={() => setListingOpen((v) => !v)} className="inline-flex items-center gap-2 rounded-xl bg-[#123B2A] px-3 py-2 text-xs font-medium text-white disabled:opacity-50"><PackagePlus className="h-4 w-4" /> Ongeraho</button></div>
              {listingOpen && <form onSubmit={(e) => void createListing(e)} className="rounded-xl border border-[#E5E5E5] dark:border-[#444] p-4 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2"><div><label className={labelClass}>Ubwoko</label><select className={fieldClass} value={listing.kind} onChange={(e) => setListing({ ...listing, kind: e.target.value, categoryId: '' })}><option value="product">Igicuruzwa</option><option value="service">Serivisi</option></select></div><div><label className={labelClass}>Icyiciro</label><select className={fieldClass} value={listing.categoryId || defaultListingCategoryId} onChange={(e) => setListing({ ...listing, categoryId: e.target.value })}>{listingCategories.map((c) => <option key={c.category_id} value={c.category_id}>{c.name_rw}</option>)}</select></div></div>
                <div><label className={labelClass}>Izina ry’igicuruzwa/serivisi</label><input required maxLength={160} className={fieldClass} value={listing.title} onChange={(e) => setListing({ ...listing, title: e.target.value })} /></div>
                <div><label className={labelClass}>Ibisobanuro</label><textarea rows={3} maxLength={3000} className={fieldClass} value={listing.description} onChange={(e) => setListing({ ...listing, description: e.target.value })} /></div>
                <div><label className={labelClass}>Igiciro (FRW)</label><input type="number" min="0" max="1000000000" className={fieldClass} value={listing.priceFrw} onChange={(e) => setListing({ ...listing, priceFrw: e.target.value })} /></div>
                <button disabled={listingBusy} className="rounded-xl bg-[#15803D] px-4 py-3 text-sm font-medium text-white disabled:opacity-60">{listingBusy ? 'Birimo koherezwa...' : 'Ohereza kuri Admin'}</button>
              </form>}
              {!data.listings?.length ? <p className="rounded-xl bg-[#F6F6F6] dark:bg-[#292929] p-4 text-sm text-[#737373]">Nta bicuruzwa cyangwa serivisi urashyiraho.</p> : <div className="space-y-2">{data.listings.map((item) => <article key={item.listing_id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8E8E8] dark:border-[#3A3A3A] p-3"><div><p className="text-sm font-medium">{item.title}</p><p className="text-xs text-[#737373]">{item.listing_kind === 'service' ? 'Serivisi' : 'Igicuruzwa'}{item.price_frw != null ? ' · ' + Number(item.price_frw).toLocaleString() + ' FRW' : ''}</p></div><span className={'rounded-full px-2.5 py-1 text-[11px] ' + statusClass(item.status)}>{statusLabel(item.status)}</span></article>)}</div>}
            </section>
          </>
        ) : (
          <form onSubmit={(e) => void register(e)} className="rounded-2xl border border-[#E5E5E5] dark:border-[#333] bg-white dark:bg-[#212121] p-5 sm:p-7 space-y-4">
            <div><h2 className="text-xl font-semibold">Amakuru yo kwiyandikisha</h2><p className="mt-1 text-xs text-[#737373]">Email: {data.identity?.email} · Injira ukoresheje indi konti niba atari yo ushaka gukoresha.</p></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label className={labelClass}>Izina ryawe *</label><input required maxLength={120} className={fieldClass} value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} /></div>
              <div><label className={labelClass}>Izina ry’ubucuruzi</label><input maxLength={120} className={fieldClass} value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} /></div>
              <div><label className={labelClass}>Icyiciro cy’ubucuruzi *</label><select required className={fieldClass} value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}><option value="">Hitamo icyiciro</option>{categories.map((c) => <option key={c.category_id} value={c.category_id}>{c.name_rw}{c.requires_credential_review ? ' · Bisaba ibyangombwa' : ''}</option>)}</select></div>
              <div><label className={labelClass}>Telefone *</label><input required type="tel" placeholder="+250..." className={fieldClass} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              <div><label className={labelClass}>WhatsApp *</label><input required type="tel" placeholder="+250..." className={fieldClass} value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} /></div>
              <div><label className={labelClass}>Intara / Umujyi *</label><select required className={fieldClass} value={form.provinceLocationId} onChange={(e) => setForm({ ...form, provinceLocationId: e.target.value, districtLocationId: '', sectorLocationId: '', cellLocationId: '', villageLocationId: '' })}><option value="">Hitamo Intara</option>{provinces.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
              <div><label className={labelClass}>Akarere *</label><select required disabled={!form.provinceLocationId} className={fieldClass} value={form.districtLocationId} onChange={(e) => setForm({ ...form, districtLocationId: e.target.value, sectorLocationId: '', cellLocationId: '', villageLocationId: '' })}><option value="">Hitamo Akarere</option>{districts.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
              <div><label className={labelClass}>Umurenge *</label><select required disabled={!form.districtLocationId} className={fieldClass} value={form.sectorLocationId} onChange={(e) => setForm({ ...form, sectorLocationId: e.target.value, cellLocationId: '', villageLocationId: '' })}><option value="">Hitamo Umurenge</option>{sectors.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
              <div><label className={labelClass}>Akagari *</label><select required disabled={!form.sectorLocationId} className={fieldClass} value={form.cellLocationId} onChange={(e) => setForm({ ...form, cellLocationId: e.target.value, villageLocationId: '' })}><option value="">Hitamo Akagari</option>{cells.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
              <div><label className={labelClass}>Umudugudu *</label><select required disabled={!form.cellLocationId} className={fieldClass} value={form.villageLocationId} onChange={(e) => setForm({ ...form, villageLocationId: e.target.value })}><option value="">Hitamo Umudugudu</option>{villages.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
              {locationError && <p role="alert" className="sm:col-span-2 text-xs text-red-600">{locationError} Database igomba kubanza guhabwa location migration n’amakuru yayo.</p>}
            </div>
            <div><label className={labelClass}>Ibisobanuro by’ubucuruzi</label><textarea rows={4} maxLength={2000} className={fieldClass} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div><label className={labelClass}>Ifoto cyangwa logo (HTTPS URL, niba ihari)</label><input type="url" className={fieldClass} value={form.profilePhotoUrl} onChange={(e) => setForm({ ...form, profilePhotoUrl: e.target.value })} /></div>
            <p className="text-xs leading-5 text-[#737373]">Nyuma yo kohereza, konti yawe izaba <strong>Pending</strong>. Admin azasuzuma amakuru yawe mbere yo kwemeza ubucuruzi.</p>
            <button type="submit" disabled={submitting || categories.length === 0} className="w-full rounded-xl bg-[#123B2A] px-4 py-3.5 text-sm font-semibold text-white disabled:opacity-60">{submitting ? 'Birimo koherezwa...' : 'Ohereza ubusabe bwo kwiyandikisha'}</button>
          </form>
        )}
        <p className="text-center text-xs text-[#858585]">Hoziana Marketplace · Konti z’abacuruzi zigenzurwa na Admin.</p>
      </div>
    </main>
  );
}
