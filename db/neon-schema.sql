-- Hoziana PostgreSQL schema for Neon.
-- Mirrors the tables currently created by lib/auth-store-server.ts and
-- lib/sites-store-server.ts. This schema alone does not migrate the app runtime
-- from SQLite; the application storage layer must be ported separately.

BEGIN;

CREATE TABLE IF NOT EXISTS admin_credentials (
  id SMALLINT PRIMARY KEY CHECK (id = 1),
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

CREATE INDEX IF NOT EXISTS idx_subscribers_email
  ON subscribers (LOWER(email));

CREATE TABLE IF NOT EXISTS access_requests (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  task_summary TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_access_requests_created
  ON access_requests (created_at DESC);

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

CREATE TABLE IF NOT EXISTS hoziana_schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO hoziana_schema_migrations (version)
VALUES ('0001_initial_neon_schema')
ON CONFLICT (version) DO NOTHING;

COMMIT;
