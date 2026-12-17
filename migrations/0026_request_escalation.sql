-- Escalation: when a request with no donor offers was escalated to the requester and coordinator.
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS escalated_at timestamptz;
CREATE INDEX IF NOT EXISTS blood_requests_escalation_due_idx
  ON blood_requests (created_at)
  WHERE status = 'ACTIVE' AND escalated_at IS NULL;
