-- Donor no-show disputes (issue #690).
CREATE TABLE IF NOT EXISTS no_show_disputes (
  id uuid PRIMARY KEY,
  donor_id uuid,
  phone varchar(20) NOT NULL,
  reason text,
  status varchar(12) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','RESOLVED','REJECTED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
CREATE INDEX IF NOT EXISTS no_show_disputes_status_idx ON no_show_disputes (status, created_at DESC);
