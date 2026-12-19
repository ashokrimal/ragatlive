-- Donor eligibility screening (issue #70): self-reported screening fields.
ALTER TABLE donors ADD COLUMN IF NOT EXISTS age integer;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS weight_kg double precision;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS health_ok boolean;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS eligibility_confirmed_at timestamptz;