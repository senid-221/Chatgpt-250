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
async function resolveActiveUserId(email: string): Promise<string | null> {
  const normalized = clean(email, 200).toLowerCase();
  if (!normalized) return null;
  const sql = db();
  // A Marketplace profile may belong to a paid subscriber whose account has
  // not been provisioned in public.users. Keep the UUID link when available,
  // but do not make that unrelated users-table row a prerequisite for access.
  const rows = await sql.query(
    "SELECT id::text AS id FROM users WHERE LOWER(email)=LOWER($1) AND status='active' LIMIT 1",
    [normalized]
  ) as Array<{ id: string }>;
  return rows[0]?.id ?? null;
}
function safePhone(value: unknown): string {
  return clean(value, 32).replace(/[\s()-]/g, '');
}
export type MarketplaceProfileInput = {
  categoryId: string; displayName: string; businessName?: string; description?: string;
  phone: string; whatsapp: string; province?: string; district?: string; sector?: string;
  cell?: string; village?: string; provinceLocationId?: string; districtLocationId?: string;
  sectorLocationId?: string; cellLocationId?: string; villageLocationId?: string; profilePhotoUrl?: string;
};
export async function createMarketplaceProfile(input: MarketplaceProfileInput, email: string) {
  const sql = db();
  const accountUserId = await resolveActiveUserId(email);
  // account_user_id is nullable in the existing Marketplace schema. Store the
  // verified email as the stable ownership key when no public.users row exists.
  const categoryId = clean(input.categoryId, 80);
  const displayName = clean(input.displayName, 120);
  const phone = safePhone(input.phone), whatsapp = safePhone(input.whatsapp);
  if (!categoryId || !displayName || !/^\+?[0-9]{9,15}$/.test(phone) || !/^\+?[0-9]{9,15}$/.test(whatsapp)) {
    return { ok: false as const, error: 'Icyiciro, izina, telefone na WhatsApp byuzuye kandi bifite format iboneye birakenewe.' };
  }
  const categories = await sql.query('SELECT category_id, requires_credential_review FROM marketplace_categories WHERE category_id=$1 AND active=true', [categoryId]) as Array<{category_id:string;requires_credential_review:boolean}>;
  if (!categories[0]) return { ok: false as const, error: 'Icyiciro ntikiboneka.' };
  const locationIds = [input.provinceLocationId,input.districtLocationId,input.sectorLocationId,input.cellLocationId,input.villageLocationId].map((v)=>clean(v,80));
  if (locationIds.some((v)=>!v)) return { ok:false as const, error:'Hitamo Intara, Akarere, Umurenge, Akagari n’Umudugudu.' };
  const locationRows = await sql.query(
    `SELECT p.location_id AS province_id,p.name AS province,
      d.location_id AS district_id,d.name AS district,
      s.location_id AS sector_id,s.name AS sector,
      c.location_id AS cell_id,c.name AS cell,
      v.location_id AS village_id,v.name AS village
     FROM marketplace_locations p
     JOIN marketplace_locations d ON d.parent_id=p.location_id AND d.level='district'
     JOIN marketplace_locations s ON s.parent_id=d.location_id AND s.level='sector'
     JOIN marketplace_locations c ON c.parent_id=s.location_id AND c.level='cell'
     JOIN marketplace_locations v ON v.parent_id=c.location_id AND v.level='village'
     WHERE p.level='province' AND p.location_id=$1 AND d.location_id=$2
       AND s.location_id=$3 AND c.location_id=$4 AND v.location_id=$5 LIMIT 1`,
    locationIds
  ) as Array<Record<string,string>>;
  if (!locationRows[0]) return { ok:false as const, error:'Aho wahisemo ntihahuye. Ongera uhitemo location uhereye ku Ntara.' };
  const location = locationRows[0];
  const profilePhotoUrl=clean(input.profilePhotoUrl,1000);
  if(profilePhotoUrl && !/^https:\/\//i.test(profilePhotoUrl)) return { ok:false as const,error:'Ifoto y’umwirondoro igomba kuba ifite HTTPS.' };
  const existing = await sql.query(
    "SELECT profile_id, status FROM marketplace_profiles WHERE LOWER(email)=LOWER($1) AND status <> 'rejected' ORDER BY created_at DESC LIMIT 1",
    [email.trim().toLowerCase()]
  ) as Array<{ profile_id: string; status: string }>;
  if (existing[0]) return { ok: true as const, profileId: existing[0].profile_id, status: existing[0].status, existing: true as const };
  const id = randomUUID(), now = Date.now();
  await sql.query(`INSERT INTO marketplace_profiles
    (profile_id,account_user_id,category_id,display_name,business_name,description,phone,whatsapp,email,province,district,sector,cell,village,province_location_id,district_location_id,sector_location_id,cell_location_id,village_location_id,profile_photo_url,contact_public,status,verification_status,admin_note,created_at,updated_at)
    VALUES ($1,$2::uuid,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,TRUE,'pending',$21,'',$22,$22)`,
    [id,accountUserId,categoryId,displayName,clean(input.businessName,120),clean(input.description,2000),phone,whatsapp,email.toLowerCase(),
      location.province,location.district,location.sector,location.cell,location.village,
      location.province_id,location.district_id,location.sector_id,location.cell_id,location.village_id,
      clean(input.profilePhotoUrl,1000),categories[0].requires_credential_review?'pending':'unverified',now]);
  return { ok: true as const, profileId: id, status: 'pending' as const, existing: false as const };
}
export async function createMarketplaceListing(input: {
  profileId:string; categoryId:string; kind:'product'|'service'; title:string; description?:string;
  priceFrw?:number|null; priceUnit?:string; quantity?:number|null; stockStatus?:string; conditionLabel?:string;
  brand?:string; locationText?:string; images?:string[];
}, email:string) {
  const sql=db();
  const accountUserId=await resolveActiveUserId(email);
  // Paid subscribers can use Marketplace even when no matching public.users
  // record exists; their verified session email remains the ownership key.
  const profileId=clean(input.profileId,64), categoryId=clean(input.categoryId,80);
  const title=clean(input.title,160), description=clean(input.description,3000);
  if(!profileId||!categoryId||!title||!['product','service'].includes(input.kind)) return {ok:false as const,error:'Amakuru y’urutonde ntabwo yuzuye.'};
  if(input.priceFrw!=null&&(!Number.isFinite(input.priceFrw)||input.priceFrw<0||input.priceFrw>1_000_000_000)) return {ok:false as const,error:'Igiciro ntabwo cyemewe.'};
  const profiles=await sql.query(
    "SELECT profile_id FROM marketplace_profiles WHERE profile_id=$1 AND (account_user_id=$2::uuid OR (account_user_id IS NULL AND LOWER(email)=LOWER($3))) AND status IN ('pending','approved')",
    [profileId,accountUserId,email.trim().toLowerCase()]
  ) as Array<{profile_id:string}>;
  if(!profiles[0]) return {ok:false as const,error:'Ntabwo wemerewe guhindura uyu mwirondoro.'};
  const cats=await sql.query('SELECT category_id,listing_kind FROM marketplace_categories WHERE category_id=$1 AND active=true',[categoryId]) as Array<{category_id:string;listing_kind:string}>;
  if(!cats[0]) return {ok:false as const,error:'Icyiciro ntikiboneka.'};
  if(cats[0].listing_kind!=='both' && cats[0].listing_kind!==input.kind) return {ok:false as const,error:'Ubwoko bw’igicuruzwa cyangwa serivisi ntibuhuye n’icyiciro.'};
  const id=randomUUID(),now=Date.now();
  await sql.query(`INSERT INTO marketplace_listings
    (listing_id,profile_id,category_id,listing_kind,title,description,price_frw,price_unit,quantity,stock_status,condition_label,brand,location_text,status,created_at,updated_at)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'pending',$14,$14)`,
    [id,profileId,categoryId,input.kind,title,description,input.priceFrw??null,clean(input.priceUnit,40),
      input.quantity??null,['available','limited','out_of_stock','on_request'].includes(input.stockStatus||'')?input.stockStatus:'available',
      clean(input.conditionLabel,80),clean(input.brand,120),clean(input.locationText,240),now]);
  for (const [i,url] of (Array.isArray(input.images)?input.images.slice(0,8):[]).entries()) {
    const safe=clean(url,1000);
    if(/^https:\/\//i.test(safe)) await sql.query('INSERT INTO marketplace_listing_images (image_id,listing_id,image_url,sort_order,created_at) VALUES ($1,$2,$3,$4,$5)',[randomUUID(),id,safe,i,now]);
  }
  return {ok:true as const,listingId:id,status:'pending' as const};
}
export async function searchMarketplace(query: string, filters?: {district?:string;sector?:string;cell?:string;village?:string;categoryId?:string;kind?:string;limit?:number}) {
  const sql=db();
  const q=clean(query,180), district=clean(filters?.district,100), sector=clean(filters?.sector,100), cell=clean(filters?.cell,100), village=clean(filters?.village,100), category=clean(filters?.categoryId,80);
  const kind=['product','service'].includes(filters?.kind||'')?filters?.kind:null;
  const limit=Math.min(20,Math.max(1,filters?.limit||8));
  const stopWords = new Set(['i','am','a','the','is','are','for','of','in','on','to','near','me','please','find','where','available','ndashaka','shaka','muri','he','hari','ese','nshaka','ni','kuri']);
  const terms=q.split(/\s+/).filter(Boolean).filter(t=>!stopWords.has(t.toLowerCase())).slice(0,8);
  const tsQuery=terms.map(t=>t.replace(/[^\p{L}\p{N}_]/gu,'')).filter(Boolean).map(t=>t+':*').join(' | ');
  const rows=await sql.query(`
    SELECT l.listing_id,l.listing_kind,l.title,l.description,l.price_frw,l.price_unit,l.stock_status,
      p.profile_id,p.display_name,p.business_name,p.whatsapp,p.phone,p.contact_public,p.district,p.sector,p.province,p.profile_photo_url,
      c.name_rw AS category_name,
      COALESCE((SELECT json_agg(image_url ORDER BY sort_order) FROM marketplace_listing_images i WHERE i.listing_id=l.listing_id),'[]'::json) AS images
    FROM marketplace_listings l
    JOIN marketplace_profiles p ON p.profile_id=l.profile_id
    JOIN marketplace_categories c ON c.category_id=l.category_id
    WHERE l.status='published' AND p.status='approved'
      AND ($1='' OR l.category_id=$1)
      AND ($2='' OR LOWER(p.district)=LOWER($2))
      AND ($3::text IS NULL OR l.listing_kind=$3)
      AND ($4='' OR to_tsvector('simple',l.title||' '||l.description||' '||p.display_name||' '||p.business_name||' '||c.name_rw) @@ to_tsquery('simple',$4))
      AND ($6='' OR LOWER(p.sector)=LOWER($6))
      AND ($7='' OR LOWER(p.cell)=LOWER($7))
      AND ($8='' OR LOWER(p.village)=LOWER($8))
    ORDER BY l.published_at DESC NULLS LAST,l.updated_at DESC
    LIMIT $5`,
    [category,district,kind,tsQuery,limit,sector,cell,village]) as Array<Record<string,unknown>>;
  return rows.map(r=>({
    listingId:r.listing_id,kind:r.listing_kind,title:r.title,description:r.description,
    priceFrw:r.price_frw==null?null:Number(r.price_frw),priceUnit:r.price_unit,availability:r.stock_status,
    category:r.category_name,owner:{id:r.profile_id,name:r.display_name,businessName:r.business_name,
      whatsapp:r.contact_public===true?r.whatsapp:null,phone:r.contact_public===true?r.phone:null,province:r.province,district:r.district,sector:r.sector,photo:r.profile_photo_url},
    images:Array.isArray(r.images)?r.images:[]
  }));
}
export async function getMarketplaceCategories() {
  const sql=db();
  return await sql.query('SELECT category_id,name_rw,name_en,description,listing_kind,requires_credential_review FROM marketplace_categories WHERE active=true ORDER BY sort_order,name_rw');
}
export async function listMarketplacePending() {
  const sql=db();
  const [profiles,listings,credentials]=await Promise.all([
    sql.query("SELECT profile_id,category_id,display_name,business_name,email,phone,whatsapp,district,sector,profile_photo_url,verification_status,created_at FROM marketplace_profiles WHERE status='pending' ORDER BY created_at ASC LIMIT 200"),
    sql.query("SELECT l.listing_id,l.profile_id,l.category_id,l.listing_kind,l.title,l.description,l.price_frw,l.created_at,p.display_name,p.email FROM marketplace_listings l JOIN marketplace_profiles p ON p.profile_id=l.profile_id WHERE l.status='pending' ORDER BY l.created_at ASC LIMIT 300"),
    sql.query("SELECT credential_id,profile_id,credential_type,issuer,credential_number,document_url,created_at FROM marketplace_credentials WHERE status='pending' ORDER BY created_at ASC LIMIT 200")
  ]);
  return {profiles,listings,credentials};
}
export async function moderateMarketplace(input:{type:'profile'|'listing';id:string;action:'approve'|'reject'|'suspend';adminId?:string}) {
  if(input.type==='profile' && input.action==='approve') {
    const required=await db().query("SELECT c.requires_credential_review, EXISTS(SELECT 1 FROM marketplace_credentials mc WHERE mc.profile_id=p.profile_id AND mc.status='verified') AS has_verified FROM marketplace_profiles p JOIN marketplace_categories c ON c.category_id=p.category_id WHERE p.profile_id=$1",[input.id]) as Array<{requires_credential_review:boolean;has_verified:boolean}>;
    if(!required[0]) return {ok:false as const,error:'Umwirondoro ntiwabonetse.'};
    if(required[0].requires_credential_review && !required[0].has_verified) return {ok:false as const,error:'Iki cyiciro gisaba ibyangombwa byemejwe mbere yo kwemeza umwirondoro.'};
  }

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

export async function submitMarketplaceCredential(input:{profileId:string;type:string;issuer?:string;number?:string;documentUrl:string},email:string) {
 const sql=db(),profileId=clean(input.profileId,64),type=clean(input.type,100),url=clean(input.documentUrl,1000);
 const cloud=(process.env.CLOUDINARY_CLOUD_NAME||'').trim();
 let parsedUrl:URL|null=null;
 try{parsedUrl=new URL(url);}catch{}
 if(!profileId||!type||!cloud||!parsedUrl||parsedUrl.protocol!=='https:'||parsedUrl.hostname!=='res.cloudinary.com'||!parsedUrl.pathname.startsWith('/'+cloud+'/'))return {ok:false as const,error:'Icyangombwa kigomba kuba kibitswe kuri Hoziana Cloudinary upload.'};
 const accountUserId=await resolveActiveUserId(email);
 const owned=await sql.query(
  "SELECT profile_id FROM marketplace_profiles WHERE profile_id=$1 AND (account_user_id=$2::uuid OR (account_user_id IS NULL AND LOWER(email)=LOWER($3))) AND status IN ('pending','approved')",
  [profileId,accountUserId,email.trim().toLowerCase()]
 ) as Array<{profile_id:string}>;
 if(!owned[0])return {ok:false as const,error:'Uyu mwirondoro si uwawe.'};
 const id=randomUUID();
 await sql.query("INSERT INTO marketplace_credentials (credential_id,profile_id,credential_type,issuer,credential_number,document_url,status,created_at) VALUES ($1,$2,$3,$4,$5,$6,'pending',$7)",[id,profileId,type,clean(input.issuer,120),clean(input.number,120),url,Date.now()]);
 return {ok:true as const,credentialId:id,status:'pending' as const};
}
export async function moderateMarketplaceCredential(input:{id:string;action:'approve'|'reject';adminId?:string}) {
 const sql=db(),status=input.action==='approve'?'verified':'rejected',now=Date.now();
 const rows=await sql.query('UPDATE marketplace_credentials SET status=$1,reviewed_by=$2,reviewed_at=$3 WHERE credential_id=$4 RETURNING credential_id,profile_id,status',[status,input.adminId||'admin',now,input.id]) as Array<{credential_id:string;profile_id:string;status:string}>;
 if(!rows[0])return {ok:false as const,error:'Icyangombwa nticyabonetse.'};
 await sql.query('INSERT INTO marketplace_audit_log (audit_id,actor_user_id,action,entity_type,entity_id,created_at) VALUES ($1,$2,$3,$4,$5,$6)',[randomUUID(),input.adminId||'admin',input.action,'credential',input.id,now]);
 return {ok:true as const,status:rows[0].status};
}


export async function getMarketplaceSellerDashboard(email: string) {
  const sql = db();
  const profiles = await sql.query(
    `SELECT profile_id, category_id, display_name, business_name, description, email, phone, whatsapp,
      province, district, sector, cell, village, status, verification_status, created_at
     FROM marketplace_profiles
     WHERE LOWER(email)=LOWER($1)
     ORDER BY created_at DESC LIMIT 1`,
    [clean(email, 200).toLowerCase()]
  ) as Array<Record<string, unknown>>;
  const profile = profiles[0] ?? null;
  if (!profile) return { profile: null, listings: [] };
  const listings = await sql.query(
    `SELECT listing_id, listing_kind, title, description, price_frw, status, created_at
     FROM marketplace_listings WHERE profile_id=$1 ORDER BY created_at DESC LIMIT 100`,
    [String(profile.profile_id)]
  ) as Array<Record<string, unknown>>;
  return { profile, listings };
}
