
-- Voice opt-in for IVR donor alerts.
ALTER TABLE donors ADD COLUMN IF NOT EXISTS voice_opt_in boolean NOT NULL DEFAULT false;
