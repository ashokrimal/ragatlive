-- Donor response time tracking (issue #671).
ALTER TABLE donors ADD COLUMN IF NOT EXISTS response_time_ms bigint;
