-- Telegram phone verification: a donor opens a one-time deep link, the bot
-- asks for their own number with a contact button, and Telegram proves it.
-- The token is stored hashed, so a leaked table cannot be replayed.
CREATE TABLE IF NOT EXISTS telegram_verifications (
  id uuid PRIMARY KEY,
  token_hash varchar(128) NOT NULL,
  phone varchar(20) NOT NULL,
  chat_id bigint,
  expires_at timestamptz NOT NULL,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS telegram_verifications_token_key ON telegram_verifications (token_hash);
CREATE INDEX IF NOT EXISTS telegram_verifications_chat_idx ON telegram_verifications (chat_id, created_at DESC);
CREATE INDEX IF NOT EXISTS telegram_verifications_phone_idx ON telegram_verifications (phone, created_at DESC);
