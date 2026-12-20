-- Record the blood bank that actually fulfilled a fallback request (issue #709).
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS fulfilled_bank_id uuid REFERENCES blood_banks (id) ON DELETE SET NULL;
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS fulfilled_bank_group varchar(3) CHECK (fulfilled_bank_group IS NULL OR fulfilled_bank_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-'));
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS bank_credited_at timestamptz;
