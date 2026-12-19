-- Requests from the /support page to change or remove a name on the supporter
-- wall. A request stays PENDING until the owner acts on it. The old name comes
-- off the wall or is replaced with the new name, then the request is marked DONE.
CREATE TABLE IF NOT EXISTS supporter_name_requests (
  id uuid PRIMARY KEY,
  current_name varchar(60) NOT NULL,
  new_name varchar(60),
  reason varchar(200),
  status varchar(10) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','DONE')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
CREATE INDEX IF NOT EXISTS supporter_name_requests_status_idx ON supporter_name_requests (status, created_at DESC);
