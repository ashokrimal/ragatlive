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
