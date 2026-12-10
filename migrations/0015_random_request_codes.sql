-- Widen request codes for random 8-character values.
ALTER TABLE blood_requests ALTER COLUMN short_code TYPE varchar(16);
ALTER TABLE abuse_reports ALTER COLUMN short_code TYPE varchar(16);
