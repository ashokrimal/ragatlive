
-- Per-donor alert controls for production bot hardening.
ALTER TABLE donors ADD COLUMN IF NOT EXISTS alerts_paused boolean NOT NULL DEFAULT false;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS daily_alert_cap integer;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS quiet_hours_start integer;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS quiet_hours_end integer;
