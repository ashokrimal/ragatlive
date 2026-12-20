-- Email suppression list for hard bounces and complaints (issue #126).
CREATE TABLE IF NOT EXISTS email_suppressions (
  email varchar(254) PRIMARY KEY,
  reason varchar(40) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
