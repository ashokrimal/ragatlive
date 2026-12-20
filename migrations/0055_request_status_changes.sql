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
