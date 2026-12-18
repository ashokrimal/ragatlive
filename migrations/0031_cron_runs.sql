-- Cron run history for the operator view: one row per sweep attempt.
CREATE TABLE IF NOT EXISTS cron_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job varchar(60) NOT NULL,
  status varchar(10) NOT NULL CHECK (status IN ('SUCCESS','FAILED')),
  summary jsonb,
  ran_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cron_runs_job_ran_idx ON cron_runs (job, ran_at DESC);
