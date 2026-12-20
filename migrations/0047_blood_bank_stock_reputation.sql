-- Blood bank fallback reputation counts (issue #675).
ALTER TABLE blood_bank_stock ADD COLUMN IF NOT EXISTS fallback_count integer NOT NULL DEFAULT 0;
ALTER TABLE blood_bank_stock ADD COLUMN IF NOT EXISTS fulfilled_count integer NOT NULL DEFAULT 0;
