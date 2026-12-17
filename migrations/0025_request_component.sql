-- Blood component requested: whole blood by default so existing rows keep
-- their meaning and older requests keep working.
ALTER TABLE blood_requests ADD COLUMN IF NOT EXISTS component varchar(20) NOT NULL DEFAULT 'WHOLE_BLOOD' CHECK (component IN ('WHOLE_BLOOD','PLATELETS','PLASMA'));
