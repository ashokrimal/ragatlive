-- Units used when a blood bank fulfilled a request (issue #715).
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS fulfilled_bank_units integer CHECK (fulfilled_bank_units IS NULL OR (fulfilled_bank_units BETWEEN 1 AND 10));
