-- Rolling average donor response time (issue #688).
ALTER TABLE donors ADD COLUMN IF NOT EXISTS avg_response_time_ms bigint;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS response_count integer;
