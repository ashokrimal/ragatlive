-- Donation outcome tracking for closed requests.
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS outcome varchar(16) CHECK (outcome IS NULL OR outcome IN ('ARRANGED','NOT_ARRANGED'));
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS outcome_at timestamptz;
