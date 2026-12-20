-- Idempotency key for request creation: a client-supplied token so a retried
-- POST never creates a second request. Only non-null keys are unique.
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS idempotency_key varchar(64);
CREATE UNIQUE INDEX IF NOT EXISTS blood_requests_idempotency_key_key ON blood_requests (idempotency_key) WHERE idempotency_key IS NOT NULL;
