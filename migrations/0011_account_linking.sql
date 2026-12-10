-- Link bot accounts to donor records so Discord/Telegram commands do not need
-- to repeat the donor's phone number.
ALTER TABLE donors ADD COLUMN IF NOT EXISTS discord_user_id varchar(40);
ALTER TABLE donors ADD COLUMN IF NOT EXISTS telegram_user_id varchar(40);
CREATE INDEX IF NOT EXISTS donors_discord_user_id_idx ON donors (discord_user_id);
CREATE INDEX IF NOT EXISTS donors_telegram_user_id_idx ON donors (telegram_user_id);