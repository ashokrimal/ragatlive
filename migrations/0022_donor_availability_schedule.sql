ALTER TABLE donors ADD COLUMN IF NOT EXISTS availability_schedule jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS availability_updated_at timestamptz;
