-- Anomaly flag: a phone posted many requests in a short window.
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS anomaly_flag boolean NOT NULL DEFAULT false;
