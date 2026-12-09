-- Optional public directory and donation history. A donor is listed only when
-- they turn this on; the phone number is never part of the public listing.
ALTER TABLE donors ADD COLUMN IF NOT EXISTS public_listed boolean NOT NULL DEFAULT false;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS donation_count integer NOT NULL DEFAULT 0;
-- Freshness: a donor confirms availability by registering, toggling AVAILABLE,
-- or reporting a donation. Old rows stop receiving alerts and are switched off.
ALTER TABLE donors ADD COLUMN IF NOT EXISTS last_confirmed_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE donors ADD COLUMN IF NOT EXISTS visibility_prompted_at timestamptz;
CREATE INDEX IF NOT EXISTS donors_public_listed_idx ON donors (public_listed) WHERE public_listed = true;
