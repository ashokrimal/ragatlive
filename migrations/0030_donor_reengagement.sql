-- Re-engagement reminders: record when a donor last received a reminder, so
-- the same donor is not messaged again inside the repeat window.
ALTER TABLE donors ADD COLUMN IF NOT EXISTS reengagement_sent_at timestamptz;
