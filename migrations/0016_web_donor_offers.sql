-- Web donors who offered to donate on an active request page.
CREATE TABLE IF NOT EXISTS donor_offers (
  id uuid PRIMARY KEY,
  request_id uuid NOT NULL REFERENCES blood_requests (id) ON DELETE CASCADE,
  donor_name varchar(100) NOT NULL,
  eta_minutes integer NOT NULL DEFAULT 60,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS donor_offers_request_idx ON donor_offers (request_id, created_at DESC);
