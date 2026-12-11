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
  await admin.query(
    "TRUNCATE donor_alerts, donor_offers, blood_requests, donors",
  );
});

after(async () => {
  if (admin) await admin.end();
});

test("the SQL inbox returns only matching active requests", { skip }, async () => {
  const donor = await db.registerDonor({
    name: "SQL Web Donor",
    bloodGroup: "AB+",
    phone: "+9779800002001",
    city: "Butwal",
    district: "Rupandehi",
    whatsappOptIn: false,
  });

  const match = await db.createRequest({
    bloodGroup: "AB+",
    unitsNeeded: 2,
    urgency: "URGENT",
    hospitalName: "Lumbini Provincial Hospital",
    city: "Butwal",
    district: "Rupandehi",
    contactPhone: "+9779800002002",
  });
  await db.createRequest({
    bloodGroup: "AB+",
    unitsNeeded: 1,
    urgency: "URGENT",
    hospitalName: "Kathmandu Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+9779800002003",
  });
  await db.createRequest({
    bloodGroup: "O+",
    unitsNeeded: 1,
    urgency: "URGENT",
    hospitalName: "Incompatible Hospital",
    city: "Butwal",
    district: "Rupandehi",
    contactPhone: "+9779800002004",
  });

  const alerts = await db.listDonorWebAlerts(donor.phone);

  assert.deepEqual(
    alerts.map((alert) => alert.shortCode),
    [match.shortCode],
  );
});
