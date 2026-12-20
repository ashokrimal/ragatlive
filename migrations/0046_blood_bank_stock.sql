-- Blood-bank stock for fallback fulfillment (issue #53).
CREATE TABLE IF NOT EXISTS blood_bank_stock (
  id uuid PRIMARY KEY,
  bank_id uuid NOT NULL REFERENCES blood_banks (id) ON DELETE CASCADE,
  blood_group varchar(3) NOT NULL CHECK (blood_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  units_available integer NOT NULL DEFAULT 0 CHECK (units_available >= 0),
  source varchar(120),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (bank_id, blood_group)
);
CREATE INDEX IF NOT EXISTS blood_bank_stock_group_idx ON blood_bank_stock (blood_group);
