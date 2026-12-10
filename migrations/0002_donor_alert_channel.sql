-- Donor alerts can leave on more than one transport. The row has to remember
-- which one carried it: a Meta delivery callback only ever refers to a
-- WhatsApp alert, and a retry must not send a Telegram alert through the
-- WhatsApp template (or the reverse). Existing rows are WhatsApp by definition.
ALTER TABLE donor_alerts ADD COLUMN IF NOT EXISTS channel varchar(10) NOT NULL DEFAULT 'WHATSAPP';
DO $$
BEGIN
  ALTER TABLE donor_alerts
    ADD CONSTRAINT donor_alerts_channel_check CHECK (channel IN ('WHATSAPP','TELEGRAM','DISCORD','SMS','PUSH'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS hospital_verified boolean NOT NULL DEFAULT false;
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS phone_verified boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS blood_requests_hospital_verified_idx ON blood_requests (hospital_verified) WHERE status = 'ACTIVE';
