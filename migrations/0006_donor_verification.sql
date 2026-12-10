-- Optional verification. A donor may verify a phone or an email, then joins the
-- public directory and gets a verified badge. Dates keep the proof on record.
ALTER TABLE donors ADD COLUMN IF NOT EXISTS phone_verified_at timestamptz;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS email_verified_at timestamptz;
-- Backfill the badge for donors who already passed a phone code before this
-- column existed. Only real OTP rows count, so the update stays correct on
-- every boot.
UPDATE donors d
   SET phone_verified_at = v.verified_at
  FROM (
    SELECT phone, max(verified_at) AS verified_at
      FROM phone_verifications
     WHERE verified_at IS NOT NULL
     GROUP BY phone
  ) v
 WHERE d.phone = v.phone
   AND d.phone_verified_at IS NULL;
