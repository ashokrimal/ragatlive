-- Contact relay: masked donor/requester pairing created when a donor offers.
-- Raw phone numbers are never handed out; coordination happens via RELAY <code>.
CREATE TABLE IF NOT EXISTS contact_relays (
  id uuid PRIMARY KEY,
  code varchar(12) NOT NULL UNIQUE,
  request_id uuid NOT NULL,
  donor_phone varchar(20) NOT NULL,
  donor_wa_id varchar(30),
  requester_wa_id varchar(30),
  status varchar(10) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','CLOSED')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS contact_relays_code_idx ON contact_relays (code);
CREATE INDEX IF NOT EXISTS contact_relays_request_idx ON contact_relays (request_id);