-- Donor outcome recency (issue #668): track when no-shows happened.
ALTER TABLE donors ADD COLUMN IF NOT EXISTS last_no_show_at timestamptz;