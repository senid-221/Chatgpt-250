-- Additive Marketplace completion for the existing Hoziana users schema.
-- This migration does not alter or drop any existing Education or Marketplace tables.
-- Marketplace account references use public.users(id), which is the existing UUID account key.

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
VALUES ('002_marketplace_existing_users')
ON CONFLICT (version) DO NOTHING;
