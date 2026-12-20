-- Track when a request's blood-bank fallback was first recorded, so repeated
-- reads of the fallback endpoint do not inflate bank fallback counts.
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS bank_fallback_recorded_at timestamptz;