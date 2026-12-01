-- Hoziana PostgreSQL schema (Neon)
-- Safe to run repeatedly. Existing SQLite data is not modified or imported.

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_credentials (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  password_hash TEXT NOT NULL,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS subscribers (
  user_id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  plan_label TEXT NOT NULL,
  amount_frw INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  created_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL,
  last_login_at BIGINT
);

CREATE INDEX IF NOT EXISTS idx_subscribers_email ON subscribers (LOWER(email));

CREATE TABLE IF NOT EXISTS access_requests (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  task_summary TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_access_requests_created ON access_requests (created_at DESC);

CREATE TABLE IF NOT EXISTS generated_sites (
  site_id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  html TEXT NOT NULL,
  css TEXT NOT NULL DEFAULT '',
  js TEXT NOT NULL DEFAULT '',
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_generated_sites_owner
  ON generated_sites (owner_user_id, updated_at DESC);



-- Hoziana Marketplace directory: sellers, products, services and local professionals.
-- All public directory records require moderation before publication.
CREATE TABLE IF NOT EXISTS marketplace_categories (
  category_id TEXT PRIMARY KEY,
  name_rw TEXT NOT NULL,
  name_en TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  listing_kind TEXT NOT NULL CHECK (listing_kind IN ('product','service','both')),
  requires_credential_review BOOLEAN NOT NULL DEFAULT FALSE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 100
);

INSERT INTO marketplace_categories
  (category_id,name_rw,name_en,description,listing_kind,requires_credential_review,sort_order)
VALUES
  ('market-vendor','Abacuruzi bo ku masoko','Market vendors','Abacuruzi n’amaduka yo ku masoko','both',FALSE,10),
  ('farm-produce','Umusaruro w’ubuhinzi','Farm produce','Imbuto, imboga, ibinyampeke n’umusaruro w’ubuhinzi','product',FALSE,20),
  ('livestock','Amatungo','Livestock','Amatungo n’ibikomoka ku matungo','product',FALSE,30),
  ('veterinarian','Abaganga b’amatungo','Veterinarians','Abaganga n’abajyanama b’ubuzima bw’amatungo','service',TRUE,40),
  ('animal-medicine','Imiti y’amatungo','Veterinary medicines','Imiti n’ibikoresho by’ubuvuzi bw’amatungo','product',TRUE,50),
  ('barber','Abogoshi','Barbers','Salon n’abogoshi b’umwuga','service',FALSE,60),
  ('mobile-money-agent','Agents ba Mobile Money','Mobile money agents','Abakozi ba Mobile Money n’ahakorerwa serivisi','service',TRUE,70),
  ('land-surveyor','Abapima ubutaka bigenga','Independent land surveyors','Abapima ubutaka n’ibikorwa bijyanye nabwo','service',TRUE,80),
  ('lawyer','Abavoka','Lawyers','Abavoka n’ibiro by’amategeko','service',TRUE,90),
  ('technician','Abatekinisiye','Technicians','Abatekinisiye b’amashanyarazi, amazi, ibikoresho n’imashini','service',FALSE,100),
  ('construction','Abubatsi n’abanyabukorikori','Construction professionals','Abubatsi, ababaji, abasuderi n’abandi banyabukorikori','service',FALSE,110),
  ('transport','Abatwara abantu n’ibintu','Transport providers','Abatwara abantu, ibicuruzwa n’imizigo','service',TRUE,120),
  ('health-services','Serivisi z’ubuzima','Health services','Ibigo n’abatanga serivisi z’ubuzima babifitiye uburenganzira','service',TRUE,130),
  ('other','Izindi serivisi n’ibicuruzwa','Other services and products','Ibindi byiciro byemewe na Hoziana','both',FALSE,999)
ON CONFLICT (category_id) DO NOTHING;

CREATE TABLE IF NOT EXISTS marketplace_profiles (
  profile_id TEXT PRIMARY KEY,
  account_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  category_id TEXT NOT NULL REFERENCES marketplace_categories(category_id),
  display_name TEXT NOT NULL,
  business_name TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  province TEXT NOT NULL DEFAULT '',
  district TEXT NOT NULL DEFAULT '',
  sector TEXT NOT NULL DEFAULT '',
  cell TEXT NOT NULL DEFAULT '',
  village TEXT NOT NULL DEFAULT '',
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  profile_photo_url TEXT NOT NULL DEFAULT '',
  contact_public BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','approved','rejected','suspended')),
  verification_status TEXT NOT NULL DEFAULT 'unverified'
    CHECK (verification_status IN ('unverified','pending','verified','rejected')),
  admin_note TEXT NOT NULL DEFAULT '',
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  approved_at BIGINT
);

CREATE INDEX IF NOT EXISTS idx_marketplace_profiles_category_status
  ON marketplace_profiles(category_id,status,verification_status);
CREATE INDEX IF NOT EXISTS idx_marketplace_profiles_district
  ON marketplace_profiles(district,sector,status);
CREATE INDEX IF NOT EXISTS idx_marketplace_profiles_name
  ON marketplace_profiles USING GIN (to_tsvector('simple', display_name || ' ' || business_name || ' ' || description));

CREATE TABLE IF NOT EXISTS marketplace_credentials (
  credential_id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES marketplace_profiles(profile_id) ON DELETE CASCADE,
  credential_type TEXT NOT NULL,
  issuer TEXT NOT NULL DEFAULT '',
  credential_number TEXT NOT NULL DEFAULT '',
  document_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','verified','rejected')),
  reviewed_by TEXT NOT NULL DEFAULT '',
  reviewed_at BIGINT,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_marketplace_credentials_profile
  ON marketplace_credentials(profile_id,status);

CREATE TABLE IF NOT EXISTS marketplace_listings (
  listing_id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES marketplace_profiles(profile_id) ON DELETE CASCADE,
  category_id TEXT NOT NULL REFERENCES marketplace_categories(category_id),
  listing_kind TEXT NOT NULL CHECK (listing_kind IN ('product','service')),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_frw NUMERIC(14,2),
  price_unit TEXT NOT NULL DEFAULT '',
  quantity NUMERIC(14,3),
  stock_status TEXT NOT NULL DEFAULT 'available'
    CHECK (stock_status IN ('available','limited','out_of_stock','on_request')),
  condition_label TEXT NOT NULL DEFAULT '',
  brand TEXT NOT NULL DEFAULT '',
  location_text TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','published','rejected','archived')),
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  published_at BIGINT
);
CREATE INDEX IF NOT EXISTS idx_marketplace_listings_category
  ON marketplace_listings(category_id,status,listing_kind);
CREATE INDEX IF NOT EXISTS idx_marketplace_listings_profile
  ON marketplace_listings(profile_id,status,updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_marketplace_listings_price
  ON marketplace_listings(category_id,price_frw) WHERE status='published';
CREATE INDEX IF NOT EXISTS idx_marketplace_listings_search
  ON marketplace_listings USING GIN (to_tsvector('simple', title || ' ' || description || ' ' || brand));

CREATE TABLE IF NOT EXISTS marketplace_listing_images (
  image_id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL REFERENCES marketplace_listings(listing_id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  alt_text TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_marketplace_listing_images_listing
  ON marketplace_listing_images(listing_id,sort_order);

CREATE TABLE IF NOT EXISTS marketplace_reviews (
  review_id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES marketplace_profiles(profile_id) ON DELETE CASCADE,
  reviewer_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','published','hidden')),
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_marketplace_reviews_profile
  ON marketplace_reviews(profile_id,status,created_at DESC);

CREATE TABLE IF NOT EXISTS marketplace_reports (
  report_id TEXT PRIMARY KEY,
  reporter_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  profile_id TEXT REFERENCES marketplace_profiles(profile_id) ON DELETE CASCADE,
  listing_id TEXT REFERENCES marketplace_listings(listing_id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  reporter_contact TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','reviewing','resolved','dismissed')),
  created_at BIGINT NOT NULL,
  CHECK (profile_id IS NOT NULL OR listing_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_marketplace_reports_status
  ON marketplace_reports(status,created_at DESC);

CREATE TABLE IF NOT EXISTS marketplace_audit_log (
  audit_id TEXT PRIMARY KEY,
  actor_user_id TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_marketplace_audit_entity
  ON marketplace_audit_log(entity_type,entity_id,created_at DESC);

INSERT INTO schema_migrations (version)
VALUES ('001_initial_hoziana_schema')
ON CONFLICT (version) DO NOTHING;
