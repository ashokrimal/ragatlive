-- Donor coarse, opt-in location for proximity matching (privacy-preserving ~1km bucket).
ALTER TABLE donors ADD COLUMN IF NOT EXISTS location_consent boolean NOT NULL DEFAULT false;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS location_lat double precision;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS location_lng double precision;