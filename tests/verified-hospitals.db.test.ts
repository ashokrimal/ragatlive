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
  await admin.query("TRUNCATE verified_hospitals");
});

after(async () => {
  if (admin) await admin.end();
});

test("Prisma reads and deletes verified hospitals", { skip }, async () => {
  const created = await db.addVerifiedHospital("Bir Hospital", "Kathmandu");
  assert.ok(created.id);

  assert.equal(await db.isVerifiedHospital("bir hospital", "kathmandu"), true);
  assert.equal(await db.isVerifiedHospital("Bir Hospital", "Lalitpur"), false);

  const list = await db.listVerifiedHospitals();
  assert.equal(list.length, 1);
  assert.equal(list[0]?.id, created.id);
  assert.equal(list[0]?.name, "Bir Hospital");

  assert.equal(await db.removeVerifiedHospital(created.id), true);
  assert.equal(await db.removeVerifiedHospital(created.id), false);
  assert.equal(await db.isVerifiedHospital("Bir Hospital", "Kathmandu"), false);
});
