import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { Pool } from "pg";

const url = process.env.TEST_DATABASE_URL?.trim();
const skip = url ? false : "TEST_DATABASE_URL is not set";

let db: typeof import("../src/server/db");
let admin: Pool;

before(async () => {
  if (skip) return;
  process.env.DATABASE_URL_POOLED = url;
  process.env.DATABASE_URL = url;
  db = await import("../src/server/db");
  admin = new Pool({ connectionString: url, max: 1, ssl: false });
  await db.pingDatabase();
});

beforeEach(async () => {
  if (skip) return;
  await admin.query("TRUNCATE donors, data_requests");
});

after(async () => {
  if (admin) await admin.end();
});

test("a donor can be deleted only with the matching id and phone", { skip }, async () => {
  const donor = await db.registerDonor({
    name: "Hari Thapa",
    bloodGroup: "O+",
    phone: "+9779800000011",
    city: "Kathmandu",
    district: "Kathmandu",
  });

  assert.equal(await db.deleteDonorByIdAndPhone(donor.id, "+9779800000099"), false);
  assert.ok(await db.getDonorById(donor.id));

  assert.equal(await db.deleteDonorByIdAndPhone(donor.id, donor.phone), true);
  assert.equal(await db.getDonorById(donor.id), null);
});

test("location consent updates the donor by phone or WhatsApp id", { skip }, async () => {
  const donor = await db.registerDonor({
    name: "Sita Rai",
    bloodGroup: "A+",
    phone: "+9779800000022",
    city: "Lalitpur",
    district: "Lalitpur",
  });

  assert.equal(
    await db.updateDonorLocationConsent(donor.phone, true, 27.67, 85.32),
    1,
  );
  const updated = await db.getDonorById(donor.id);
  assert.equal(updated?.locationConsent, true);
  assert.equal(updated?.locationLat, 27.67);
  assert.equal(updated?.locationLng, 85.32);
});
