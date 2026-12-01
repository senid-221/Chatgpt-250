-- Hoziana Marketplace-only additive repair.
-- Safe scope: creates missing Marketplace tables and Marketplace indexes only.
-- Does NOT create/alter/drop Education tables, users, subscribers, or other core tables.
-- Requires existing public.users, public.marketplace_categories and public.marketplace_profiles.

BEGIN;

DO $$
BEGIN
  IF to_regclass('public.users') IS NULL THEN
    RAISE EXCEPTION 'Marketplace migration stopped: public.users is missing';
  END IF;
  IF to_regclass('public.marketplace_categories') IS NULL THEN
    RAISE EXCEPTION 'Marketplace migration stopped: public.marketplace_categories is missing';
  END IF;
  IF to_regclass('public.marketplace_profiles') IS NULL THEN
    RAISE EXCEPTION 'Marketplace migration stopped: public.marketplace_profiles is missing';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.marketplace_credentials (
  credential_id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES public.marketplace_profiles(profile_id) ON DELETE CASCADE,
  credential_type TEXT NOT NULL,
  issuer TEXT NOT NULL DEFAULT '',
  credential_number TEXT NOT NULL DEFAULT '',
  document_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','verified','rejected')),
  reviewed_by TEXT NOT NULL DEFAULT '',
  reviewed_at BIGINT,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_marketplace_credentials_profile
  ON public.marketplace_credentials(profile_id,status);

CREATE TABLE IF NOT EXISTS public.marketplace_listings (
  listing_id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES public.marketplace_profiles(profile_id) ON DELETE CASCADE,
  category_id TEXT NOT NULL REFERENCES public.marketplace_categories(category_id),
  listing_kind TEXT NOT NULL CHECK (listing_kind IN ('product','service')),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_frw NUMERIC(14,2),
  price_unit TEXT NOT NULL DEFAULT '',
  quantity NUMERIC(14,3),
  stock_status TEXT NOT NULL DEFAULT 'available' CHECK (stock_status IN ('available','limited','out_of_stock','on_request')),
  condition_label TEXT NOT NULL DEFAULT '',
  brand TEXT NOT NULL DEFAULT '',
  location_text TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','published','rejected','archived')),
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  published_at BIGINT
);
CREATE INDEX IF NOT EXISTS idx_marketplace_listings_category
  ON public.marketplace_listings(category_id,status,listing_kind);
CREATE INDEX IF NOT EXISTS idx_marketplace_listings_profile
  ON public.marketplace_listings(profile_id,status,updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_marketplace_listings_price
  ON public.marketplace_listings(category_id,price_frw) WHERE status='published';
CREATE INDEX IF NOT EXISTS idx_marketplace_listings_search
  ON public.marketplace_listings USING GIN (to_tsvector('simple', title || ' ' || description || ' ' || brand));

CREATE TABLE IF NOT EXISTS public.marketplace_listing_images (
  image_id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL REFERENCES public.marketplace_listings(listing_id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  alt_text TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_marketplace_listing_images_listing
  ON public.marketplace_listing_images(listing_id,sort_order);

CREATE TABLE IF NOT EXISTS public.marketplace_reviews (
  review_id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES public.marketplace_profiles(profile_id) ON DELETE CASCADE,
  reviewer_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','published','hidden')),
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_marketplace_reviews_profile
  ON public.marketplace_reviews(profile_id,status,created_at DESC);

CREATE TABLE IF NOT EXISTS public.marketplace_reports (
  report_id TEXT PRIMARY KEY,
  reporter_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  profile_id TEXT REFERENCES public.marketplace_profiles(profile_id) ON DELETE CASCADE,
  listing_id TEXT REFERENCES public.marketplace_listings(listing_id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  reporter_contact TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','reviewing','resolved','dismissed')),
  created_at BIGINT NOT NULL,
  CHECK (profile_id IS NOT NULL OR listing_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_marketplace_reports_status
  ON public.marketplace_reports(status,created_at DESC);

CREATE TABLE IF NOT EXISTS public.marketplace_audit_log (
  audit_id TEXT PRIMARY KEY,
  actor_user_id TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_marketplace_audit_entity
  ON public.marketplace_audit_log(entity_type,entity_id,created_at DESC);

COMMIT;
