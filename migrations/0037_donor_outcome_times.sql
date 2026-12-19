-- Donor outcome recency (issue #668): track when offers, fulfillments and no-shows happened.
ALTER TABLE donors ADD COLUMN IF NOT EXISTS last_offer_at timestamptz;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS last_fulfillment_at timestamptz;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS last_no_show_at timestamptz;