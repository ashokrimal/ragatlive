-- Pre-expiry reminder: one reminder per request, with a one-time renew token.
-- The raw token lives only in the message; the database stores its hash and
-- clears it after a successful renew, so an old link cannot be replayed.
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS renewal_reminder_sent_at timestamptz;
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS renew_token_hash varchar(128);
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS renewal_claim_expires_at timestamptz;
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS renewed_at timestamptz;
CREATE INDEX IF NOT EXISTS blood_requests_renewal_due_idx
  ON blood_requests (expires_at)
  WHERE status = 'ACTIVE' AND renewal_reminder_sent_at IS NULL;
