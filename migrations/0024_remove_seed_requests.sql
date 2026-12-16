-- Remove the demo requests from the old seed file. They were invented patients
-- left in databases that ran the demo seed before the seed file was deleted.
-- Match both the old code and phone so a real request is never touched.
DELETE FROM blood_requests
  USING (VALUES
    ('R441', '+9779807788990'),
    ('R455', '+9779840011223'),
    ('R461', '+9779845678901'),
    ('R469', '+9779812233445'),
    ('R474', '+9779857112233'),
    ('R482', '+9779841234567'),
    ('R488', '+9779861122334'),
    ('R496', '+9779812345678'),
    ('R503', '+9779801122334'),
    ('R517', '+9779856012345')
  ) AS seed(code, phone)
 WHERE upper(blood_requests.short_code) = seed.code
   AND blood_requests.contact_phone = seed.phone;
