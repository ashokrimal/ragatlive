-- WhatsApp phone verification: the donor sends a one-time token from the
-- number itself, so Meta proves the sender. No SMS is sent.
CREATE TABLE IF NOT EXISTS whatsapp_verifications (
  id uuid PRIMARY KEY,
  token_hash varchar(128) NOT NULL,
  phone varchar(20) NOT NULL,
  expires_at timestamptz NOT NULL,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS whatsapp_verifications_token_key ON whatsapp_verifications (token_hash);
CREATE INDEX IF NOT EXISTS whatsapp_verifications_phone_idx ON whatsapp_verifications (phone, created_at DESC);
