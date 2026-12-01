import { neon } from '@neondatabase/serverless';
import { randomUUID } from 'node:crypto';

type Sql = ReturnType<typeof neon>;
function db(): Sql {
  const url = (process.env.DATABASE_URL || '').trim();
  if (!url) throw new Error('DATABASE_URL is not configured.');
  return neon(url);
}
function clean(value: unknown, max = 500): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}
function safePhone(value: unknown): string {
  return clean(value, 32).replace(/[\\s()-]/g, '');
}
export type MarketplaceProfileInput = {
  categoryId: string; displayName: string; businessName?: string; description?: string;
  phone: string; whatsapp: string; province?: string; district?: string; sector?: string;
  cell?: string; village?: string; profilePhotoUrl?: string;
};
export async function createMarketplaceProfile(input: MarketplaceProfileInput, email: string) {
  const sql = db();
  const categoryId = clean(input.categoryId, 80);
  const displayName = clean(input.displayName, 120);
  const phone = safePhone(input.phone), whatsapp = safePhone(input.whatsapp);
  if (!categoryId || !displayName || !/^\\+?[0-9]{9,15}$/.test(phone) || !/^\\+?[0-9]{9,15}$/.test(whatsapp)) {
    return { ok: false as const, error: 'Icyiciro, izina, telefone na WhatsApp byuzuye kandi bifite format iboneye birakenewe.' };
  }
  const categories = await sql.query('SELECT category_id, requires_credential_review FROM marketplace_categories WHERE category_id=$1 AND active=true', [categoryId]) as Array<{category_id:string;requires_credential_review:boolean}>;
  if (!categories[0]) return { ok: false as const, error: 'Icyiciro ntikiboneka.' };
  const id = randomUUID(), now = Date.now();
  await sql.query(`INSERT INTO marketplace_profiles
    (profile_id,category_id,display_name,business_name,description,phone,whatsapp,email,province,district,sector,cell,village,profile_photo_url,status,verification_status,created_at,updated_at)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'pending',$15,$16,$16)`,
    [id,categoryId,displayName,clean(input.businessName,120),clean(input.description,2000),phone,whatsapp,email.toLowerCase(),
      clean(input.province,100),clean(input.district,100),clean(input.sector,100),clean(input.cell,100),clean(input.village,100),
      clean(input.profilePhotoUrl,1000),categories[0].requires_credential_review?'pending':'unverified',now]);
  return { ok: true as const, profileId: id, status: 'pending' as const };
}
export async function createMarketplaceListing(input: {
  profileId:string; categoryId:string; kind:'product'|'service'; title:string; description?:string;
  priceFrw?:number|null; priceUnit?:string; quantity?:number|null; stockStatus?:string; images?:string[];
}, email:string) {
  const sql=db();
  const profileId=clean(input.profileId,64), categoryId=clean(input.categoryId,80);
  const title=clean(input.title,160), description=clean(input.description,3000);
  if(!profileId||!categoryId||!title||!['product','service'].includes(input.kind)) return {ok:false as const,error:'Amakuru y’urutonde ntabwo yuzuye.'};
  if(input.priceFrw!=null&&(!Number.isFinite(input.priceFrw)||input.priceFrw<0||input.priceFrw>1_000_000_000)) return {ok:false as const,error:'Igiciro ntabwo cyemewe.'};
  const profiles=await sql.query("SELECT profile_id FROM marketplace_profiles WHERE profile_id=$1 AND LOWER(email)=LOWER($2) AND status IN ('pending','approved')",[profileId,email]) as Array<{profile_id:string}>;
  if(!profiles[0]) return {ok:false as const,error:'Ntabwo wemerewe guhindura uyu mwirondoro.'};
  const cats=await sql.query('SELECT category_id FROM marketplace_categories WHERE category_id=$1 AND active=true',[categoryId]) as Array<{category_id:string}>;
  if(!cats[0]) return {ok:false as const,error:'Icyiciro ntikiboneka.'};
  const id=randomUUID(),now=Date.now();
  await sql.query(`INSERT INTO marketplace_listings
    (listing_id,profile_id,category_id,listing_kind,title,description,price_frw,price_unit,quantity,stock_status,status,created_at,updated_at)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'pending',$11,$11)`,
    [id,profileId,categoryId,input.kind,title,description,input.priceFrw??null,clean(input.priceUnit,40),
      input.quantity??null,['available','limited','out_of_stock','on_request'].includes(input.stockStatus||'')?input.stockStatus:'available',now]);
  for (const [i,url] of (Array.isArray(input.images)?input.images.slice(0,8):[]).entries()) {
    const safe=clean(url,1000);
    if(/^https:\\/\\//i.test(safe)) await sql.query('INSERT INTO marketplace_listing_images (image_id,listing_id,image_url,sort_order,created_at) VALUES ($1,$2,$3,$4,$5)',[randomUUID(),id,safe,i,now]);
  }
  return {ok:true as const,listingId:id,status:'pending' as const};
}
export async function searchMarketplace(query: string, filters?: {district?:string;categoryId?:string;kind?:string;limit?:number}) {
  const sql=db();
  const q=clean(query,180), district=clean(filters?.district,100), category=clean(filters?.categoryId,80);
  const kind=['product','service'].includes(filters?.kind||'')?filters?.kind:null;
  const limit=Math.min(20,Math.max(1,filters?.limit||8));
  const terms=q.split(/\\s+/).filter(Boolean).slice(0,8);
  const pattern=terms.length?terms.map(t=>`% ${t.replace(/[%_]/g,'') } %`):[];
  const rows=await sql.query(`
    SELECT l.listing_id,l.listing_kind,l.title,l.description,l.price_frw,l.price_unit,l.stock_status,
      p.profile_id,p.display_name,p.business_name,p.whatsapp,p.phone,p.district,p.sector,p.province,p.profile_photo_url,
      c.name_rw AS category_name,
      COALESCE((SELECT json_agg(image_url ORDER BY sort_order) FROM marketplace_listing_images i WHERE i.listing_id=l.listing_id),'[]'::json) AS images
    FROM marketplace_listings l
    JOIN marketplace_profiles p ON p.profile_id=l.profile_id
    JOIN marketplace_categories c ON c.category_id=l.category_id
    WHERE l.status='published' AND p.status='approved'
      AND ($1='' OR l.category_id=$1)
      AND ($2='' OR LOWER(p.district)=LOWER($2))
      AND ($3::text IS NULL OR l.listing_kind=$3)
      AND ($4='' OR to_tsvector('simple',l.title||' '||l.description||' '||p.display_name||' '||p.business_name||' '||c.name_rw) @@ plainto_tsquery('simple',$4))
    ORDER BY l.published_at DESC NULLS LAST,l.updated_at DESC
    LIMIT $5`,
    [category,district,kind,q,limit]) as Array<Record<string,unknown>>;
  return rows.map(r=>({
    listingId:r.listing_id,kind:r.listing_kind,title:r.title,description:r.description,
    priceFrw:r.price_frw==null?null:Number(r.price_frw),priceUnit:r.price_unit,availability:r.stock_status,
    category:r.category_name,owner:{id:r.profile_id,name:r.display_name,businessName:r.business_name,
      whatsapp:r.whatsapp,phone:r.phone,province:r.province,district:r.district,sector:r.sector,photo:r.profile_photo_url},
    images:Array.isArray(r.images)?r.images:[]
  }));
}
export async function getMarketplaceCategories() {
  const sql=db();
  return await sql.query('SELECT category_id,name_rw,name_en,description,listing_kind,requires_credential_review FROM marketplace_categories WHERE active=true ORDER BY sort_order,name_rw');
}
export async function listMarketplacePending() {
  const sql=db();
  const [profiles,listings]=await Promise.all([
    sql.query("SELECT profile_id,category_id,display_name,business_name,email,phone,whatsapp,district,sector,profile_photo_url,verification_status,created_at FROM marketplace_profiles WHERE status='pending' ORDER BY created_at ASC LIMIT 200"),
    sql.query("SELECT l.listing_id,l.profile_id,l.category_id,l.listing_kind,l.title,l.description,l.price_frw,l.created_at,p.display_name,p.email FROM marketplace_listings l JOIN marketplace_profiles p ON p.profile_id=l.profile_id WHERE l.status='pending' ORDER BY l.created_at ASC LIMIT 300")
  ]);
  return {profiles,listings};
}
export async function moderateMarketplace(input:{type:'profile'|'listing';id:string;action:'approve'|'reject'|'suspend';adminId?:string}) {
  const sql=db(),now=Date.now();
  if(input.type==='profile') {
    const status=input.action==='approve'?'approved':input.action==='reject'?'rejected':'suspended';
    const rows=await sql.query("UPDATE marketplace_profiles SET status=$1,updated_at=$2,approved_at=CASE WHEN $1='approved' THEN $2 ELSE approved_at END,verification_status=CASE WHEN $1='approved' AND verification_status='pending' THEN 'verified' ELSE verification_status END WHERE profile_id=$3 RETURNING profile_id,status",[status,now,input.id]) as Array<{profile_id:string;status:string}>;
    if(!rows[0]) return {ok:false as const,error:'Umwirondoro ntiwabonetse.'};
    await sql.query('INSERT INTO marketplace_audit_log (audit_id,actor_user_id,action,entity_type,entity_id,created_at) VALUES ($1,$2,$3,$4,$5,$6)',[randomUUID(),input.adminId||'admin',input.action,'profile',input.id,now]);
    return {ok:true as const,status:rows[0].status};
  }
  const status=input.action==='approve'?'published':input.action==='reject'?'rejected':'archived';
  const rows=await sql.query("UPDATE marketplace_listings SET status=$1,updated_at=$2,published_at=CASE WHEN $1='published' THEN $2 ELSE published_at END WHERE listing_id=$3 RETURNING listing_id,status",[status,now,input.id]) as Array<{listing_id:string;status:string}>;
  if(!rows[0]) return {ok:false as const,error:'Igicuruzwa cyangwa serivisi ntibibonetse.'};
  await sql.query('INSERT INTO marketplace_audit_log (audit_id,actor_user_id,action,entity_type,entity_id,created_at) VALUES ($1,$2,$3,$4,$5,$6)',[randomUUID(),input.adminId||'admin',input.action,'listing',input.id,now]);
  return {ok:true as const,status:rows[0].status};
}
