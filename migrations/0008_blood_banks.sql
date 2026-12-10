-- Community blood bank entries. They stay PENDING until an admin checks the
-- number, so a fake emergency contact never reaches the public page.
CREATE TABLE IF NOT EXISTS blood_banks (
  id uuid PRIMARY KEY,
  name varchar(150) NOT NULL,
  district varchar(100) NOT NULL,
  city varchar(100) NOT NULL,
  address varchar(200) NOT NULL,
  phone varchar(30) NOT NULL,
  phone_alt varchar(30),
  hours varchar(120),
  lat double precision,
  lng double precision,
  status varchar(10) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED')),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
CREATE INDEX IF NOT EXISTS blood_banks_status_idx ON blood_banks (status, district);
