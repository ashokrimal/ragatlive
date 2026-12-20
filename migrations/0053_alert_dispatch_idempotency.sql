-- Durable idempotency keys for donor alert dispatch: a retried trigger with the
-- same key never sends a second alert, even across processes.
CREATE TABLE IF NOT EXISTS alert_dispatches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key varchar(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS alert_dispatches_idempotency_key_key
  ON alert_dispatches (idempotency_key);
