-- Donor reputation tracking (issue #77): offer, fulfillment and no-show counts.
ALTER TABLE donors ADD COLUMN IF NOT EXISTS offer_count integer NOT NULL DEFAULT 0;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS fulfillment_count integer NOT NULL DEFAULT 0;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS no_show_count integer NOT NULL DEFAULT 0;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS cooldown_violation_count integer NOT NULL DEFAULT 0;
