-- Track retry attempts and the last retry error for donor alerts.
ALTER TABLE donor_alerts ADD COLUMN IF NOT EXISTS retry_count integer NOT NULL DEFAULT 0;
ALTER TABLE donor_alerts ADD COLUMN IF NOT EXISTS last_retry_at timestamptz;
ALTER TABLE donor_alerts ADD COLUMN IF NOT EXISTS last_retry_error text;
