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
