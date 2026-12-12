-- Predictive shortage alerts: a donor opt-in flag, the demand forecast
-- snapshots the aggregation job writes, and one row per predictive alert
-- sent, so frequency caps and alert-to-response conversion can be measured.
ALTER TABLE donors ADD COLUMN IF NOT EXISTS predictive_opt_in boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS demand_forecasts (
  id uuid PRIMARY KEY,
  district varchar(100) NOT NULL,
  blood_group varchar(3) NOT NULL CHECK (blood_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  predicted_requests integer NOT NULL DEFAULT 0,
  predicted_units integer NOT NULL DEFAULT 0,
  baseline_requests_per_week double precision NOT NULL DEFAULT 0,
  recent_requests_per_week double precision NOT NULL DEFAULT 0,
  seasonal_factor double precision NOT NULL DEFAULT 1,
  spike_ratio double precision NOT NULL DEFAULT 0,
  is_spike boolean NOT NULL DEFAULT false,
  sample_size integer NOT NULL DEFAULT 0,
  confidence varchar(6) NOT NULL DEFAULT 'LOW' CHECK (confidence IN ('LOW','MEDIUM','HIGH')),
  horizon_days integer NOT NULL DEFAULT 7,
  generated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS demand_forecasts_latest_idx
  ON demand_forecasts (district, blood_group, generated_at DESC);
CREATE TABLE IF NOT EXISTS predictive_alerts (
  id uuid PRIMARY KEY,
  forecast_id uuid,
  donor_phone varchar(20) NOT NULL,
  district varchar(100) NOT NULL,
  blood_group varchar(3) NOT NULL CHECK (blood_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  channel varchar(10) NOT NULL DEFAULT 'TELEGRAM' CHECK (channel IN ('WHATSAPP','TELEGRAM','DISCORD')),
  status varchar(10) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','SENT','FAILED')),
  error text,
  donor_response varchar(12) CHECK (donor_response IN ('OFFERED','DECLINED')),
  responded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS predictive_alerts_phone_created_idx
  ON predictive_alerts (donor_phone, created_at DESC);
CREATE INDEX IF NOT EXISTS predictive_alerts_forecast_idx
  ON predictive_alerts (forecast_id);
CREATE UNIQUE INDEX IF NOT EXISTS predictive_alerts_forecast_donor_channel_key
  ON predictive_alerts (forecast_id, donor_phone, channel) WHERE forecast_id IS NOT NULL;
