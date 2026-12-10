-- Email OTP: the free verification path when no SMS credit is available. One
-- row per issued code, consumed on success, same rules as the phone table.
CREATE TABLE IF NOT EXISTS email_verifications (
  id uuid PRIMARY KEY,
  email varchar(254) NOT NULL,
  code_hash varchar(128) NOT NULL,
  expires_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS email_verifications_email_idx ON email_verifications (email, created_at DESC);
