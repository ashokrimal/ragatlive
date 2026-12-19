-- Relay audit: a hashed, minimal record of each message forwarded through a
-- contact relay. Raw bodies are never stored; only a SHA-256 hash and the
-- length are kept, for abuse review and rate-limit checks.
CREATE TABLE IF NOT EXISTS relay_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  relay_id uuid NOT NULL REFERENCES contact_relays (id) ON DELETE CASCADE,
  sender_wa_id varchar(30) NOT NULL,
  body_hash varchar(64) NOT NULL,
  body_length integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS relay_messages_relay_created_idx
  ON relay_messages (relay_id, created_at DESC);
CREATE INDEX IF NOT EXISTS relay_messages_created_idx
  ON relay_messages (created_at DESC);
