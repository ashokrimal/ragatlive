-- Blood-bank stock reservation: units committed to a request before fulfillment.
-- reserved_units on blood_bank_stock tracks how many of units_available
-- are currently held for active requests. Released on cancel or expiry.
ALTER TABLE blood_bank_stock ADD COLUMN IF NOT EXISTS reserved_units integer NOT NULL DEFAULT 0;
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS reserved_bank_id uuid REFERENCES blood_banks (id) ON DELETE SET NULL;
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS reserved_bank_group varchar(3) CHECK (reserved_bank_group IS NULL OR reserved_bank_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-'));
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS reserved_bank_units integer CHECK (reserved_bank_units IS NULL OR (reserved_bank_units BETWEEN 1 AND 10));
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS bank_reserved_at timestamptz;