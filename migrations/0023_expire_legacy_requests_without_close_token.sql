-- Requests created before close_token_hash existed (migration 0014) can
-- never be managed by secret token. The last-4-digits fallback is removed:
-- the contact phone is public on ACTIVE requests, so it is not a secret.
-- Expire those legacy rows out of ACTIVE so they leave the board and their
-- contact details stop being public.
UPDATE blood_requests
SET status = 'EXPIRED'
WHERE status = 'ACTIVE'
  AND (close_token_hash IS NULL OR close_token_hash = '');
