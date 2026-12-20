-- Donor blood-group proof uploads (issue #142). Stored in a private table; never public.
CREATE TABLE IF NOT EXISTS donor_proofs (
  id uuid PRIMARY KEY,
  donor_id uuid NOT NULL UNIQUE,
  file_name varchar(200) NOT NULL,
  mime_type varchar(80) NOT NULL,
  size_bytes integer NOT NULL,
  data bytea NOT NULL,
  uploaded_at timestamptz NOT NULL DEFAULT now(),
  viewed_at timestamptz
);
CREATE INDEX IF NOT EXISTS donor_proofs_donor_idx ON donor_proofs (donor_id);
