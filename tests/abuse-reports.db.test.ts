import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { Pool } from "pg";
import {
  AUTO_TAKEDOWN_REPORTS,
  reporterKey,
  shouldAutoTakedown,
} from "@/server/reports";
import { toPublicRequest } from "@/shared/serialize";

const url = process.env.TEST_DATABASE_URL?.trim();

/**
 * The rules pinned here live in SQL, not in JavaScript: the unique index on
 * (upper(short_code), reporter_key) is what makes one person's repeat report a
 * no-op, and count(DISTINCT reporter_key) is what decides a takedown. Neither
 * can be proven without a real PostgreSQL, so this file is skipped unless
 * TEST_DATABASE_URL points at one. CI runs it against a postgres service; a
 * checkout without a database still passes the rest of the suite.
 */
const skip = url ? false : "TEST_DATABASE_URL is not set";

const PHONE = "+9779800000001";

let db: typeof import("../src/server/db");
let admin: Pool;

async function newRequest(contactPhone = PHONE) {
  return db.createRequest({
    bloodGroup: "O+",
    unitsNeeded: 2,
    urgency: "CRITICAL",
    hospitalName: "Manmohan Cardiothoracic Centre",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone,
    notes: "test fixture",
  });
}

async function report(
  shortCode: string,
  requestId: string,
  phone: string | null,
  ip = "203.0.113.9",
) {
  return db.recordAbuseReport({
    requestId,
    shortCode,
    reason: "FAKE_REQUEST",
    details: null,
    reporterPhone: phone,
    reporterKey: reporterKey(phone, ip),
  });
}

before(async () => {
  if (skip) return;
  process.env.DATABASE_URL_POOLED = url;
  process.env.DATABASE_URL = url;
  db = await import("../src/server/db");
  admin = new Pool({ connectionString: url, max: 1, ssl: false });
  // First read creates the schema; truncating before that would fail.
  await db.countActiveRequestsForPhone(PHONE);
});

beforeEach(async () => {
  if (skip) return;
  await admin.query("TRUNCATE donor_offers, blood_requests, abuse_reports");
});

after(async () => {
  if (skip) return;
  await admin.end();
});

test("one reporter's repeat report is a no-op in SQL", { skip }, async () => {
  const request = await newRequest();

  assert.equal(await report(request.shortCode, request.id, PHONE), true);
  assert.equal(await report(request.shortCode, request.id, PHONE), false);
  assert.equal(await report(request.shortCode, request.id, PHONE), false);

  assert.equal(await db.countAbuseReports(request.shortCode), 1);
});

test("the code's case does not create a second report", { skip }, async () => {
  const request = await newRequest();

  assert.equal(await report(request.shortCode, request.id, PHONE), true);
  assert.equal(
    await report(request.shortCode.toLowerCase(), request.id, PHONE),
    false,
  );

  assert.equal(await db.countAbuseReports(request.shortCode.toLowerCase()), 1);
});

test("two reporters leave it live, three close it and hide the number", { skip }, async () => {
  const request = await newRequest();
  const reporters = [
    "+9779800000001",
    "+9779800000002",
    "+9779800000003",
  ];

  for (const phone of reporters.slice(0, 2)) {
    assert.equal(await report(request.shortCode, request.id, phone), true);
  }

  const twoReports = await db.countAbuseReports(request.shortCode);
  assert.equal(twoReports, 2);
  assert.equal(shouldAutoTakedown(twoReports), false);

  const stillLive = await db.getRequestByCode(request.shortCode);
  assert.ok(stillLive);
  assert.equal(stillLive.status, "ACTIVE");
  assert.equal(toPublicRequest(stillLive).contactPhone, "+977 98******01");

  assert.equal(await report(request.shortCode, request.id, reporters[2]), true);

  const threeReports = await db.countAbuseReports(request.shortCode);
  assert.equal(threeReports, AUTO_TAKEDOWN_REPORTS);
  assert.equal(shouldAutoTakedown(threeReports), true);
  assert.equal(await db.cancelForAbuse(request.shortCode), true);

  const closed = await db.getRequestByCode(request.shortCode);
  assert.ok(closed);
  assert.equal(closed.status, "CANCELLED");
  assert.equal(toPublicRequest(closed).contactPhone, null);

  // Already closed: a repeated takedown attempt touches nothing.
  assert.equal(await db.cancelForAbuse(request.shortCode), false);
});

test("an anonymous reporter and a named one count separately", { skip }, async () => {
  const request = await newRequest();

  assert.equal(await report(request.shortCode, request.id, null, "203.0.113.9"), true);
  assert.equal(await report(request.shortCode, request.id, PHONE, "203.0.113.9"), true);
  assert.equal(await report(request.shortCode, request.id, null, "203.0.113.9"), false);

  // Distinct reporter keys: ip:203.0.113.9 and phone:+9779800000001.
  assert.equal(await db.countAbuseReports(request.shortCode), 2);
});

test("reports on one request never merge with another's", { skip }, async () => {
  const first = await newRequest();
  const second = await newRequest("+9779800000002");

  assert.equal(await report(first.shortCode, first.id, PHONE), true);
  assert.equal(await report(second.shortCode, second.id, PHONE), true);

  assert.equal(await db.countAbuseReports(first.shortCode), 1);
  assert.equal(await db.countAbuseReports(second.shortCode), 1);

  assert.equal(await db.cancelForAbuse(first.shortCode), true);
  const other = await db.getRequestByCode(second.shortCode);
  assert.ok(other);
  assert.equal(other.status, "ACTIVE");
});
