-- Rwanda administrative locations (NISR 2022 village boundary attributes).
-- Marketplace-only: does not alter Education or subscriber tables.
CREATE TABLE IF NOT EXISTS marketplace_locations (
  location_id text PRIMARY KEY,
  parent_id text REFERENCES marketplace_locations(location_id) ON DELETE RESTRICT,
  level text NOT NULL CHECK (level IN ('province','district','sector','cell','village')),
  code text NOT NULL,
  name text NOT NULL,
  name_rw text,
  source text NOT NULL DEFAULT 'NISR Rwanda 2022 administrative boundaries',
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(level, code)
);
CREATE INDEX IF NOT EXISTS marketplace_locations_parent_level_idx ON marketplace_locations(parent_id, level, name);
CREATE INDEX IF NOT EXISTS marketplace_locations_level_name_idx ON marketplace_locations(level, name);
ALTER TABLE marketplace_profiles
  ADD COLUMN IF NOT EXISTS province_location_id text REFERENCES marketplace_locations(location_id),
  ADD COLUMN IF NOT EXISTS district_location_id text REFERENCES marketplace_locations(location_id),
  ADD COLUMN IF NOT EXISTS sector_location_id text REFERENCES marketplace_locations(location_id),
  ADD COLUMN IF NOT EXISTS cell_location_id text REFERENCES marketplace_locations(location_id),
  ADD COLUMN IF NOT EXISTS village_location_id text REFERENCES marketplace_locations(location_id);
CREATE INDEX IF NOT EXISTS marketplace_profiles_district_location_idx ON marketplace_profiles(district_location_id);
CREATE INDEX IF NOT EXISTS marketplace_profiles_sector_location_idx ON marketplace_profiles(sector_location_id);
