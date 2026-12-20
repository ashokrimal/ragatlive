-- Donor check-in at hospital (issue #752): a donor who offered can mark
-- "at hospital" and "donated", optionally with proof. Feeds reputation and
-- closes the request loop.
ALTER TABLE donor_alerts ADD COLUMN IF NOT EXISTS checked_in_at timestamptz;
ALTER TABLE donor_alerts ADD COLUMN IF NOT EXISTS check_in_proof_file_name varchar(255);
CREATE INDEX IF NOT EXISTS donor_alerts_checked_in_idx ON donor_alerts (request_id, checked_in_at);