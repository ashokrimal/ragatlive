-- Hospital confirmation: a one-time, 24-hour link an admin issues for one
-- request and one verified hospital. The raw token is never stored; only its
-- hash. Confirmation is cleared when the request closes.
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS hospital_confirmation_token_hash varchar(128);
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS hospital_confirmation_expires_at timestamptz;
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS hospital_confirmed_at timestamptz;
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS hospital_confirmed_by_name varchar(120);
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS hospital_confirmed_by_role varchar(120);