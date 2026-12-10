-- Partial progress and requester management for active requests.
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS units_arranged integer NOT NULL DEFAULT 0;
