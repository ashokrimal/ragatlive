-- Let donors choose one alert platform, or leave it unset to be alerted on every
-- linked platform. Drop the one-alert-per-donor unique key so a donor can be
-- alerted on WhatsApp, Telegram and Discord for the same request.
ALTER TABLE donors ADD COLUMN IF NOT EXISTS alert_platform varchar(20);

ALTER TABLE donor_alerts DROP CONSTRAINT IF EXISTS donor_alerts_request_id_phone_key;
ALTER TABLE donor_alerts DROP CONSTRAINT IF EXISTS donor_alerts_request_phone_channel_key;
ALTER TABLE donor_alerts ADD CONSTRAINT donor_alerts_request_phone_channel_key
  UNIQUE (request_id, phone, channel);

ALTER TABLE donor_alerts DROP CONSTRAINT IF EXISTS donor_alerts_channel_check;
ALTER TABLE donor_alerts ADD CONSTRAINT donor_alerts_channel_check
  CHECK (channel IN ('WHATSAPP', 'TELEGRAM', 'DISCORD', 'SMS', 'PUSH'));