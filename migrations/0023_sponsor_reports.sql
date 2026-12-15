-- Payment reports from the /support page. A report stays PENDING until the
-- owner confirms the money arrived, so a stranger cannot add a name to the
-- supporter wall. Only approved reports with a public name are shown.
CREATE TABLE IF NOT EXISTS sponsor_reports (
  id uuid PRIMARY KEY,
  method varchar(20) NOT NULL,
  amount integer CHECK (amount IS NULL OR (amount BETWEEN 1 AND 1000000)),
  donor_name varchar(60),
  message varchar(140),
  reported_on date NOT NULL,
  status varchar(10) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','HIDDEN')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
CREATE INDEX IF NOT EXISTS sponsor_reports_status_idx ON sponsor_reports (status, reported_on DESC);
