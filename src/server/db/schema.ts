export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS blood_requests (
  id uuid PRIMARY KEY,
  short_code varchar(8) NOT NULL,
  blood_group varchar(3) NOT NULL CHECK (blood_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  units_needed integer NOT NULL DEFAULT 1 CHECK (units_needed BETWEEN 1 AND 10),
  urgency varchar(10) NOT NULL DEFAULT 'URGENT' CHECK (urgency IN ('CRITICAL','URGENT','NORMAL')),
  patient_name varchar(100),
  hospital_name varchar(150) NOT NULL,
  city varchar(100) NOT NULL,
  district varchar(100) NOT NULL,
  contact_phone varchar(20) NOT NULL,
  requester_wa_id varchar(30),
  status varchar(12) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','FULFILLED','EXPIRED','CANCELLED')),
  source varchar(10) NOT NULL DEFAULT 'WEB' CHECK (source IN ('WEB','WHATSAPP')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  fulfilled_at timestamptz,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours')
);
CREATE UNIQUE INDEX IF NOT EXISTS blood_requests_short_code_key ON blood_requests (upper(short_code));
CREATE INDEX IF NOT EXISTS blood_requests_status_created_idx ON blood_requests (status, created_at DESC);
CREATE INDEX IF NOT EXISTS blood_requests_contact_phone_idx ON blood_requests (contact_phone);
CREATE INDEX IF NOT EXISTS blood_requests_requester_wa_id_idx ON blood_requests (requester_wa_id);
CREATE INDEX IF NOT EXISTS blood_requests_district_idx ON blood_requests (district);

-- Admin-managed allowlist of hospitals whose requests carry a verification badge.
CREATE TABLE IF NOT EXISTS verified_hospitals (
  id uuid PRIMARY KEY,
  name varchar(150) NOT NULL,
  district varchar(100) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS verified_hospitals_name_district_key
  ON verified_hospitals (lower(name), lower(district));
CREATE INDEX IF NOT EXISTS verified_hospitals_district_idx ON verified_hospitals (district);

-- Phone OTP verification: one row per issued code, consumed on successful verify.
CREATE TABLE IF NOT EXISTS phone_verifications (
  id uuid PRIMARY KEY,
  phone varchar(20) NOT NULL,
  code_hash varchar(128) NOT NULL,
  expires_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS phone_verifications_phone_idx ON phone_verifications (phone, created_at DESC);

CREATE TABLE IF NOT EXISTS donors (
  id uuid PRIMARY KEY,
  name varchar(100) NOT NULL,
  blood_group varchar(3) NOT NULL CHECK (blood_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  phone varchar(20) NOT NULL UNIQUE,
  wa_id varchar(30),
  city varchar(100) NOT NULL,
  district varchar(100) NOT NULL,
  is_available boolean NOT NULL DEFAULT true,
  last_donated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE donors ADD COLUMN IF NOT EXISTS email varchar(254);
ALTER TABLE donors ADD COLUMN IF NOT EXISTS email_opt_in boolean NOT NULL DEFAULT false;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS whatsapp_opt_in boolean NOT NULL DEFAULT true;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS sms_opt_in boolean NOT NULL DEFAULT false;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS donor_code varchar(12);
CREATE UNIQUE INDEX IF NOT EXISTS donors_donor_code_key ON donors (upper(donor_code)) WHERE donor_code IS NOT NULL;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS alert_districts text[] NOT NULL DEFAULT '{}';
ALTER TABLE donors ADD COLUMN IF NOT EXISTS alert_blood_groups text[] NOT NULL DEFAULT '{}';
CREATE INDEX IF NOT EXISTS donors_district_group_idx ON donors (district, blood_group);
CREATE INDEX IF NOT EXISTS donors_wa_id_idx ON donors (wa_id);
CREATE INDEX IF NOT EXISTS donors_email_opt_in_idx ON donors (district, blood_group) WHERE email_opt_in = true AND email IS NOT NULL;

CREATE TABLE IF NOT EXISTS whatsapp_sessions (
  wa_id varchar(30) PRIMARY KEY,
  current_intent varchar(50) NOT NULL,
  draft_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS message_logs (
  id uuid PRIMARY KEY,
  wa_id varchar(30) NOT NULL,
  direction varchar(3) NOT NULL CHECK (direction IN ('IN','OUT')),
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS message_logs_created_idx ON message_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS message_logs_wa_id_idx ON message_logs (wa_id);

CREATE TABLE IF NOT EXISTS donor_alerts (
  id uuid PRIMARY KEY,
  request_id uuid NOT NULL,
  phone varchar(20) NOT NULL,
  status varchar(10) NOT NULL DEFAULT 'SENT' CHECK (status IN ('SENT','FAILED')),
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (request_id, phone)
);
CREATE INDEX IF NOT EXISTS donor_alerts_request_idx ON donor_alerts (request_id);

-- Added after the table shipped: Meta's message id links a status callback back
-- to the alert, and the delivery columns record what Meta reported. ALTER ...
-- IF NOT EXISTS keeps existing databases in step; CREATE TABLE only runs once.
ALTER TABLE donor_alerts ADD COLUMN IF NOT EXISTS message_id varchar(120);
ALTER TABLE donor_alerts ADD COLUMN IF NOT EXISTS delivery_status varchar(12);
ALTER TABLE donor_alerts ADD COLUMN IF NOT EXISTS delivery_error varchar(160);
ALTER TABLE donor_alerts ADD COLUMN IF NOT EXISTS delivery_updated_at timestamptz;
-- Donor response tracking: a donor who received an alert can reply "I can donate"
-- and that offer is recorded here, then surfaced to the requester.
ALTER TABLE donor_alerts ADD COLUMN IF NOT EXISTS donor_response varchar(12);
ALTER TABLE donor_alerts ADD COLUMN IF NOT EXISTS responded_at timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS donor_alerts_message_id_key
  ON donor_alerts (message_id) WHERE message_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS donor_email_alerts (
  id uuid PRIMARY KEY,
  request_id uuid NOT NULL,
  phone varchar(20) NOT NULL,
  email varchar(254) NOT NULL,
  status varchar(10) NOT NULL DEFAULT 'SENT' CHECK (status IN ('SENT','FAILED')),
  message_id varchar(160),
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (request_id, email)
);
CREATE INDEX IF NOT EXISTS donor_email_alerts_request_idx ON donor_email_alerts (request_id);

CREATE TABLE IF NOT EXISTS abuse_reports (
  id uuid PRIMARY KEY,
  request_id uuid NOT NULL,
  short_code varchar(8) NOT NULL,
  reason varchar(20) NOT NULL,
  details text,
  reporter_phone varchar(20),
  reporter_key varchar(80) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS abuse_reports_code_idx ON abuse_reports (upper(short_code));
-- One report per person per request, so a single reporter cannot take a request down.
CREATE UNIQUE INDEX IF NOT EXISTS abuse_reports_reporter_key ON abuse_reports (upper(short_code), reporter_key);

-- One row per inbound WhatsApp message id, so a Meta retry is a no-op.
CREATE TABLE IF NOT EXISTS webhook_deliveries (
  message_id varchar(120) PRIMARY KEY,
  received_at timestamptz NOT NULL DEFAULT now()
);
-- Donor alerts can leave on more than one transport. The row has to remember
-- which one carried it: a Meta delivery callback only ever refers to a
-- WhatsApp alert, and a retry must not send a Telegram alert through the
-- WhatsApp template (or the reverse). Existing rows are WhatsApp by definition.
ALTER TABLE donor_alerts ADD COLUMN IF NOT EXISTS channel varchar(10) NOT NULL DEFAULT 'WHATSAPP';
DO $$
BEGIN
  ALTER TABLE donor_alerts
    ADD CONSTRAINT donor_alerts_channel_check CHECK (channel IN ('WHATSAPP','TELEGRAM','DISCORD','SMS'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS hospital_verified boolean NOT NULL DEFAULT false;
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS phone_verified boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS blood_requests_hospital_verified_idx ON blood_requests (hospital_verified) WHERE status = 'ACTIVE';
-- Contact relay: masked donor/requester pairing created when a donor offers.
-- Raw phone numbers are never handed out; coordination happens via RELAY <code>.
CREATE TABLE IF NOT EXISTS contact_relays (
  id uuid PRIMARY KEY,
  code varchar(12) NOT NULL UNIQUE,
  request_id uuid NOT NULL,
  donor_phone varchar(20) NOT NULL,
  donor_wa_id varchar(30),
  requester_wa_id varchar(30),
  status varchar(10) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','CLOSED')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS contact_relays_code_idx ON contact_relays (code);
CREATE INDEX IF NOT EXISTS contact_relays_request_idx ON contact_relays (request_id);
-- Donor coarse, opt-in location for proximity matching (privacy-preserving ~1km bucket).
ALTER TABLE donors ADD COLUMN IF NOT EXISTS location_consent boolean NOT NULL DEFAULT false;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS location_lat double precision;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS location_lng double precision;
-- Optional public directory and donation history. A donor is listed only when
-- they turn this on; the phone number is never part of the public listing.
ALTER TABLE donors ADD COLUMN IF NOT EXISTS public_listed boolean NOT NULL DEFAULT false;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS donation_count integer NOT NULL DEFAULT 0;
-- Freshness: a donor confirms availability by registering, toggling AVAILABLE,
-- or reporting a donation. Old rows stop receiving alerts and are switched off.
ALTER TABLE donors ADD COLUMN IF NOT EXISTS last_confirmed_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE donors ADD COLUMN IF NOT EXISTS visibility_prompted_at timestamptz;
CREATE INDEX IF NOT EXISTS donors_public_listed_idx ON donors (public_listed) WHERE public_listed = true;
-- Optional verification. A donor may verify a phone or an email, then joins the
-- public directory and gets a verified badge. Dates keep the proof on record.
ALTER TABLE donors ADD COLUMN IF NOT EXISTS phone_verified_at timestamptz;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS email_verified_at timestamptz;
-- Backfill the badge for donors who already passed a phone code before this
-- column existed. Only real OTP rows count, so the update stays correct on
-- every boot.
UPDATE donors d
   SET phone_verified_at = v.verified_at
  FROM (
    SELECT phone, max(verified_at) AS verified_at
      FROM phone_verifications
     WHERE verified_at IS NOT NULL
     GROUP BY phone
  ) v
 WHERE d.phone = v.phone
   AND d.phone_verified_at IS NULL;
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
-- Community blood bank entries. They stay PENDING until an admin checks the
-- number, so a fake emergency contact never reaches the public page.
CREATE TABLE IF NOT EXISTS blood_banks (
  id uuid PRIMARY KEY,
  name varchar(150) NOT NULL,
  district varchar(100) NOT NULL,
  city varchar(100) NOT NULL,
  address varchar(200) NOT NULL,
  phone varchar(30) NOT NULL,
  phone_alt varchar(30),
  hours varchar(120),
  lat double precision,
  lng double precision,
  status varchar(10) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED')),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
CREATE INDEX IF NOT EXISTS blood_banks_status_idx ON blood_banks (status, district);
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
-- Link bot accounts to donor records so Discord/Telegram commands do not need
-- to repeat the donor's phone number.
ALTER TABLE donors ADD COLUMN IF NOT EXISTS discord_user_id varchar(40);
ALTER TABLE donors ADD COLUMN IF NOT EXISTS telegram_user_id varchar(40);
CREATE INDEX IF NOT EXISTS donors_discord_user_id_idx ON donors (discord_user_id);
CREATE INDEX IF NOT EXISTS donors_telegram_user_id_idx ON donors (telegram_user_id);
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
  CHECK (channel IN ('WHATSAPP', 'TELEGRAM', 'DISCORD', 'SMS'));
-- Track retry attempts and the last retry error for donor alerts.
ALTER TABLE donor_alerts ADD COLUMN IF NOT EXISTS retry_count integer NOT NULL DEFAULT 0;
ALTER TABLE donor_alerts ADD COLUMN IF NOT EXISTS last_retry_at timestamptz;
ALTER TABLE donor_alerts ADD COLUMN IF NOT EXISTS last_retry_error text;
-- Secret close token for a request. The raw token is shown only to the person
-- who posted it (in the share link); the database stores its SHA-256 hash, so a
-- leaked table cannot be used to close someone else's request.
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS close_token_hash varchar(128);
-- Widen request codes for random 8-character values.
ALTER TABLE blood_requests ALTER COLUMN short_code TYPE varchar(16);
ALTER TABLE abuse_reports ALTER COLUMN short_code TYPE varchar(16);
-- Web donors who offered to donate on an active request page.
CREATE TABLE IF NOT EXISTS donor_offers (
  id uuid PRIMARY KEY,
  request_id uuid NOT NULL REFERENCES blood_requests (id) ON DELETE CASCADE,
  donor_name varchar(100) NOT NULL,
  eta_minutes integer NOT NULL DEFAULT 60,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS donor_offers_request_idx ON donor_offers (request_id, created_at DESC);
-- Partial progress and requester management for active requests.
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS units_arranged integer NOT NULL DEFAULT 0;
-- Backfill donor IDs for rows created before donor_code existed. The loop
-- retries on a collision and only touches rows that still have no code.
DO $$
DECLARE
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  donor_row record;
  candidate text;
  i integer;
BEGIN
  FOR donor_row IN SELECT id FROM donors WHERE donor_code IS NULL LOOP
    LOOP
      candidate := 'RL-';
      FOR i IN 1..6 LOOP
        candidate := candidate || substr(
          alphabet,
          floor(random() * length(alphabet))::integer + 1,
          1
        );
      END LOOP;
      EXIT WHEN NOT EXISTS (
        SELECT 1 FROM donors WHERE upper(donor_code) = candidate
      );
    END LOOP;
    UPDATE donors SET donor_code = candidate WHERE id = donor_row.id;
  END LOOP;
END $$;
-- Pre-expiry reminder: one reminder per request, with a one-time renew token.
-- The raw token lives only in the message; the database stores its hash and
-- clears it after a successful renew, so an old link cannot be replayed.
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS renewal_reminder_sent_at timestamptz;
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS renew_token_hash varchar(128);
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS renewal_claim_expires_at timestamptz;
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS renewed_at timestamptz;
CREATE INDEX IF NOT EXISTS blood_requests_renewal_due_idx
  ON blood_requests (expires_at)
  WHERE status = 'ACTIVE' AND renewal_reminder_sent_at IS NULL;
-- Country pack code: which country pack a record belongs to. Nepal ("np")
-- is the default, so existing rows keep their current meaning.
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS country_code varchar(2) NOT NULL DEFAULT 'np';
ALTER TABLE donors ADD COLUMN IF NOT EXISTS country_code varchar(2) NOT NULL DEFAULT 'np';
ALTER TABLE verified_hospitals ADD COLUMN IF NOT EXISTS country_code varchar(2) NOT NULL DEFAULT 'np';
ALTER TABLE blood_banks ADD COLUMN IF NOT EXISTS country_code varchar(2) NOT NULL DEFAULT 'np';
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
ALTER TABLE donors ADD COLUMN IF NOT EXISTS availability_schedule jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS availability_updated_at timestamptz;
-- Payment reports from the /support page. A report stays PENDING until the
-- owner confirms the money arrived, so a stranger cannot add a name to the
-- supporter wall. Only approved reports with a public name are shown.
CREATE TABLE IF NOT EXISTS sponsor_reports (
  id uuid PRIMARY KEY,
  method varchar(20) NOT NULL,
  amount integer CHECK (amount IS NULL OR (amount BETWEEN 1 AND 1000000)),
  donor_name varchar(60),
  message varchar(140),
  reported_on date NOT NULL,
  status varchar(10) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','HIDDEN')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
CREATE INDEX IF NOT EXISTS sponsor_reports_status_idx ON sponsor_reports (status, reported_on DESC);
-- Remove the demo requests from the old seed file. They were invented patients
-- left in databases that ran the demo seed before the seed file was deleted.
-- Match both the old code and phone so a real request is never touched.
DELETE FROM blood_requests
  USING (VALUES
    ('R441', '+9779807788990'),
    ('R455', '+9779840011223'),
    ('R461', '+9779845678901'),
    ('R469', '+9779812233445'),
    ('R474', '+9779857112233'),
    ('R482', '+9779841234567'),
    ('R488', '+9779861122334'),
    ('R496', '+9779812345678'),
    ('R503', '+9779801122334'),
    ('R517', '+9779856012345')
  ) AS seed(code, phone)
 WHERE upper(blood_requests.short_code) = seed.code
   AND blood_requests.contact_phone = seed.phone;
-- Blood component requested: whole blood by default so existing rows keep
-- their meaning and older requests keep working.
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS component varchar(20) NOT NULL DEFAULT 'WHOLE_BLOOD' CHECK (component IN ('WHOLE_BLOOD','PLATELETS','PLASMA'));
-- Escalation: when a request with no donor offers was escalated to the requester and coordinator.
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS escalated_at timestamptz;
CREATE INDEX IF NOT EXISTS blood_requests_escalation_due_idx
  ON blood_requests (created_at)
  WHERE status = 'ACTIVE' AND escalated_at IS NULL;
-- Voice opt-in for IVR donor alerts.
ALTER TABLE donors ADD COLUMN IF NOT EXISTS voice_opt_in boolean NOT NULL DEFAULT false;
-- Per-donor alert controls for production bot hardening.
ALTER TABLE donors ADD COLUMN IF NOT EXISTS alerts_paused boolean NOT NULL DEFAULT false;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS daily_alert_cap integer;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS quiet_hours_start integer;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS quiet_hours_end integer;
-- Donation outcome tracking for closed requests.
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS outcome varchar(16) CHECK (outcome IS NULL OR outcome IN ('ARRANGED','NOT_ARRANGED'));
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS outcome_at timestamptz;
-- Re-engagement reminders: record when a donor last received a reminder, so
-- the same donor is not messaged again inside the repeat window.
ALTER TABLE donors ADD COLUMN IF NOT EXISTS reengagement_sent_at timestamptz;
-- Cron run history for the operator view: one row per sweep attempt.
CREATE TABLE IF NOT EXISTS cron_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job varchar(60) NOT NULL,
  status varchar(10) NOT NULL CHECK (status IN ('SUCCESS','FAILED')),
  summary jsonb,
  ran_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cron_runs_job_ran_idx ON cron_runs (job, ran_at DESC);
-- Requests from the /support page to change or remove a name on the supporter
-- wall. A request stays PENDING until the owner acts on it. The old name comes
-- off the wall or is replaced with the new name, then the request is marked DONE.
CREATE TABLE IF NOT EXISTS supporter_name_requests (
  id uuid PRIMARY KEY,
  current_name varchar(60) NOT NULL,
  new_name varchar(60),
  reason varchar(200),
  status varchar(10) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','DONE')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
CREATE INDEX IF NOT EXISTS supporter_name_requests_status_idx ON supporter_name_requests (status, created_at DESC);
-- Self-service data requests. A row is written when a person exports or
-- deletes their donor record. It keeps no copy of the deleted data.
CREATE TABLE IF NOT EXISTS data_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_type varchar(20) NOT NULL,
  subject_id text,
  action varchar(20) NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'COMPLETED',
  requested_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
CREATE INDEX IF NOT EXISTS data_requests_subject_idx
  ON data_requests (subject_type, subject_id, requested_at DESC);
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
-- Donor reputation tracking (issue #77): offer, fulfillment and no-show counts.
ALTER TABLE donors ADD COLUMN IF NOT EXISTS offer_count integer NOT NULL DEFAULT 0;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS fulfillment_count integer NOT NULL DEFAULT 0;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS no_show_count integer NOT NULL DEFAULT 0;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS cooldown_violation_count integer NOT NULL DEFAULT 0;
-- Donor eligibility screening (issue #70): self-reported screening fields.
ALTER TABLE donors ADD COLUMN IF NOT EXISTS age integer;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS weight_kg double precision;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS health_ok boolean;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS eligibility_confirmed_at timestamptz;
-- Donor outcome recency (issue #668): track when no-shows happened.
ALTER TABLE donors ADD COLUMN IF NOT EXISTS last_no_show_at timestamptz;
-- Donor response time tracking (issue #671).
ALTER TABLE donors ADD COLUMN IF NOT EXISTS response_time_ms bigint;
-- Rolling average donor response time (issue #688).
ALTER TABLE donors ADD COLUMN IF NOT EXISTS avg_response_time_ms bigint;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS response_count integer;
-- Donor no-show disputes (issue #690).
CREATE TABLE IF NOT EXISTS no_show_disputes (
  id uuid PRIMARY KEY,
  donor_id uuid,
  phone varchar(20) NOT NULL,
  reason text,
  status varchar(12) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','RESOLVED','REJECTED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
CREATE INDEX IF NOT EXISTS no_show_disputes_status_idx ON no_show_disputes (status, created_at DESC);
-- Requester feedback on donors (issue #696).
ALTER TABLE donors ADD COLUMN IF NOT EXISTS helpful_count integer NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS donor_feedback (
  id uuid PRIMARY KEY,
  request_id uuid NOT NULL,
  donor_phone varchar(20) NOT NULL,
  helpful boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (request_id, donor_phone)
);
CREATE INDEX IF NOT EXISTS donor_feedback_request_idx ON donor_feedback (request_id);
-- Admin audit log (issue #701).
CREATE TABLE IF NOT EXISTS admin_audit_log (
  id uuid PRIMARY KEY,
  actor varchar(200) NOT NULL,
  action varchar(120) NOT NULL,
  target varchar(200),
  metadata jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS admin_audit_log_created_idx ON admin_audit_log (created_at DESC);
-- Donor blood-group proof uploads (issue #142). Stored in a private table; never public.
CREATE TABLE IF NOT EXISTS donor_proofs (
  id uuid PRIMARY KEY,
  donor_id uuid NOT NULL UNIQUE,
  file_name varchar(200) NOT NULL,
  mime_type varchar(80) NOT NULL,
  size_bytes integer NOT NULL,
  data bytea NOT NULL,
  uploaded_at timestamptz NOT NULL DEFAULT now(),
  viewed_at timestamptz
);
CREATE INDEX IF NOT EXISTS donor_proofs_donor_idx ON donor_proofs (donor_id);
-- Email suppression list for hard bounces and complaints (issue #126).
CREATE TABLE IF NOT EXISTS email_suppressions (
  email varchar(254) PRIMARY KEY,
  reason varchar(40) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- Blood-bank stock for fallback fulfillment (issue #53).
CREATE TABLE IF NOT EXISTS blood_bank_stock (
  id uuid PRIMARY KEY,
  bank_id uuid NOT NULL REFERENCES blood_banks (id) ON DELETE CASCADE,
  blood_group varchar(3) NOT NULL CHECK (blood_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  units_available integer NOT NULL DEFAULT 0 CHECK (units_available >= 0),
  source varchar(120),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (bank_id, blood_group)
);
CREATE INDEX IF NOT EXISTS blood_bank_stock_group_idx ON blood_bank_stock (blood_group);
-- Blood bank fallback reputation counts (issue #675).
ALTER TABLE blood_bank_stock ADD COLUMN IF NOT EXISTS fallback_count integer NOT NULL DEFAULT 0;
ALTER TABLE blood_bank_stock ADD COLUMN IF NOT EXISTS fulfilled_count integer NOT NULL DEFAULT 0;
-- Record the blood bank that actually fulfilled a fallback request (issue #709).
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS fulfilled_bank_id uuid REFERENCES blood_banks (id) ON DELETE SET NULL;
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS fulfilled_bank_group varchar(3) CHECK (fulfilled_bank_group IS NULL OR fulfilled_bank_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-'));
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS bank_credited_at timestamptz;
-- Units used when a blood bank fulfilled a request (issue #715).
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS fulfilled_bank_units integer CHECK (fulfilled_bank_units IS NULL OR (fulfilled_bank_units BETWEEN 1 AND 10));
-- Hospital confirmation: a one-time, 24-hour link an admin issues for one
-- request and one verified hospital. The raw token is never stored; only its
-- hash. Confirmation is cleared when the request closes.
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS hospital_confirmation_token_hash varchar(128);
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS hospital_confirmation_expires_at timestamptz;
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS hospital_confirmed_at timestamptz;
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS hospital_confirmed_by_name varchar(120);
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS hospital_confirmed_by_role varchar(120);
-- Blood-bank stock reservation: units committed to a request before fulfillment.
-- reserved_units on blood_bank_stock tracks how many of units_available
-- are currently held for active requests. Released on cancel or expiry.
ALTER TABLE blood_bank_stock ADD COLUMN IF NOT EXISTS reserved_units integer NOT NULL DEFAULT 0;
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS reserved_bank_id uuid REFERENCES blood_banks (id) ON DELETE SET NULL;
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS reserved_bank_group varchar(3) CHECK (reserved_bank_group IS NULL OR reserved_bank_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-'));
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS reserved_bank_units integer CHECK (reserved_bank_units IS NULL OR (reserved_bank_units BETWEEN 1 AND 10));
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS bank_reserved_at timestamptz;
-- Idempotency key for request creation: a client-supplied token so a retried
-- POST never creates a second request. Only non-null keys are unique.
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS idempotency_key varchar(64);
CREATE UNIQUE INDEX IF NOT EXISTS blood_requests_idempotency_key_key ON blood_requests (idempotency_key) WHERE idempotency_key IS NOT NULL;
-- Durable idempotency keys for donor alert dispatch: a retried trigger with the
-- same key never sends a second alert, even across processes.
CREATE TABLE IF NOT EXISTS alert_dispatches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key varchar(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS alert_dispatches_idempotency_key_key
  ON alert_dispatches (idempotency_key);
-- Anomaly flag: a phone posted many requests in a short window.
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS anomaly_flag boolean NOT NULL DEFAULT false;
-- Audit log of request status changes.
CREATE TABLE IF NOT EXISTS request_status_changes (
  id uuid PRIMARY KEY,
  request_id uuid,
  short_code varchar(8) NOT NULL,
  from_status varchar(12),
  to_status varchar(12) NOT NULL,
  actor varchar(255),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS request_status_changes_code_idx ON request_status_changes (upper(short_code), created_at DESC);
CREATE INDEX IF NOT EXISTS request_status_changes_request_idx ON request_status_changes (request_id, created_at DESC);
-- Donor check-in at hospital (issue #752): a donor who offered can mark
-- "at hospital" and "donated", optionally with proof. Feeds reputation and
-- closes the request loop.
ALTER TABLE donor_alerts ADD COLUMN IF NOT EXISTS checked_in_at timestamptz;
ALTER TABLE donor_alerts ADD COLUMN IF NOT EXISTS check_in_proof_file_name varchar(255);
CREATE INDEX IF NOT EXISTS donor_alerts_checked_in_idx ON donor_alerts (request_id, checked_in_at);
-- Track when a request's blood-bank fallback was first recorded, so repeated
-- reads of the fallback endpoint do not inflate bank fallback counts.
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS bank_fallback_recorded_at timestamptz;
`;
