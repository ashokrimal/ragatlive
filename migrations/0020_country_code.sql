-- Country pack code: which country pack a record belongs to. Nepal ("np")
-- is the default, so existing rows keep their current meaning.
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS country_code varchar(2) NOT NULL DEFAULT 'np';
ALTER TABLE donors ADD COLUMN IF NOT EXISTS country_code varchar(2) NOT NULL DEFAULT 'np';
ALTER TABLE verified_hospitals ADD COLUMN IF NOT EXISTS country_code varchar(2) NOT NULL DEFAULT 'np';
ALTER TABLE blood_banks ADD COLUMN IF NOT EXISTS country_code varchar(2) NOT NULL DEFAULT 'np';
