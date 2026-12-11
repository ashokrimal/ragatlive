-- Backfill donor IDs for rows created before donor_code existed. The loop
-- retries on a collision and only touches rows that still have no code.
DO $$
DECLARE
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  donor_row record;
  candidate text;
  i integer;
BEGIN
  FOR donor_row IN SELECT id FROM donors WHERE donor_code IS NULL LOOP
    LOOP
      candidate := 'RL-';
      FOR i IN 1..6 LOOP
        candidate := candidate || substr(
          alphabet,
          floor(random() * length(alphabet))::integer + 1,
          1
        );
      END LOOP;
      EXIT WHEN NOT EXISTS (
        SELECT 1 FROM donors WHERE upper(donor_code) = candidate
      );
    END LOOP;
    UPDATE donors SET donor_code = candidate WHERE id = donor_row.id;
  END LOOP;
END $$;
