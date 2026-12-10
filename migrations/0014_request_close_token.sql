-- Secret close token for a request. The raw token is shown only to the person
-- who posted it (in the share link); the database stores its SHA-256 hash, so a
-- leaked table cannot be used to close someone else's request.
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS close_token_hash varchar(128);