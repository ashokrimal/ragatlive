import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { Pool } from "pg";
import { POST } from "../src/app/api/requests/route";
import { resetRateLimitClient } from "@/server/rate-limit";

const url = process.env.TEST_DATABASE_URL?.trim();

/**
 * The guards under test sit in front of SQL: the duplicate check is a query and
 * the honeypot decides whether the insert happens at all. A unit test of the
 * helpers would not prove the route wires them, so this file drives the real
 * POST handler against a real PostgreSQL and is skipped without
 * TEST_DATABASE_URL. CI runs it against a postgres service.
 */
const skip = url ? false : "TEST_DATABASE_URL is not set";

const PHONE = "9800000001";

let db: typeof import("../src/server/db");
let admin: Pool;

async function post(body: Record<string, unknown>, ip = "203.0.113.11") {
  const response = await POST(
    new Request("http://localhost:3000/api/requests", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": ip,
      },
      body: JSON.stringify(body),
    }),
  );
  return {
    status: response.status,
    body: (await response.json()) as {
      error?: string;
      request?: { shortCode: string };
      errors?: Record<string, string>;
    },
  };
}

function payload(overrides: Record<string, unknown> = {}) {
  return {
    bloodGroup: "O+",
    unitsNeeded: 2,
    urgency: "CRITICAL",
    hospitalName: "Manmohan Cardiothoracic Centre",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: PHONE,
    notes: "test fixture",
    ...overrides,
  };
}

before(async () => {
  if (skip) return;
  process.env.DATABASE_URL_POOLED = url;
  process.env.DATABASE_URL = url;
  db = await import("../src/server/db");
  admin = new Pool({ connectionString: url, max: 1, ssl: false });
  // First read creates the schema; truncating before that would fail.
  await db.countActiveRequestsForPhone(`+977${PHONE}`);
});

beforeEach(async () => {
  if (skip) return;
  await admin.query("TRUNCATE donor_offers, blood_requests, abuse_reports, donor_alerts");
  // Rate-limit windows live in memory and must not leak between tests.
  resetRateLimitClient();
});

after(async () => {
  if (skip) return;
  await admin.end();
});

test("a filled honeypot is refused and nothing is written", { skip }, async () => {
  const { status, body } = await post(payload({ website: "http://spam.example" }));

  assert.equal(status, 400);
  assert.equal(body.error, "This request could not be accepted.");
  assert.equal(await db.countActiveRequestsForPhone(`+977${PHONE}`), 0);
});

test("an empty honeypot does not block a real request", { skip }, async () => {
  const { status, body } = await post(payload({ website: "" }));

  assert.equal(status, 201);
  assert.ok(body.request?.shortCode);
});

test("the same number cannot post the same request twice", { skip }, async () => {
  const first = await post(payload());
  assert.equal(first.status, 201);
  assert.ok(first.body.request);

  const second = await post(payload());

  assert.equal(second.status, 409);
  assert.match(second.body.error ?? "", /already posted an active/);
  assert.match(second.body.error ?? "", new RegExp(first.body.request.shortCode));
  assert.equal(await db.countActiveRequestsForPhone(`+977${PHONE}`), 1);
});

test("a different district and hospital is new demand", { skip }, async () => {
  const first = await post(payload());
  assert.equal(first.status, 201);

  const second = await post(
    payload({ district: "Lalitpur", city: "Patan", hospitalName: "Patan Hospital" }),
  );

  assert.equal(second.status, 201);
  assert.equal(await db.countActiveRequestsForPhone(`+977${PHONE}`), 2);
});

test("the same hospital in a corrected district is a duplicate", { skip }, async () => {
  const first = await post(payload());
  assert.equal(first.status, 201);

  // Same hospital typed shorter, same blood group, district corrected: SQL
  // normalises the hospital name the same way the memory store does.
  const second = await post(
    payload({ district: "Lalitpur", city: "Patan", hospitalName: "manmohan cardiothoracic" }),
  );

  assert.equal(second.status, 409);
  assert.match(second.body.error ?? "", /already posted an active/);
  assert.equal(await db.countActiveRequestsForPhone(`+977${PHONE}`), 1);
});

test("a retried POST with the same idempotency key returns the original", { skip }, async () => {
  const key = "idemp-key-749-concurrent";
  const [first, second] = await Promise.all([
    post(payload({ idempotencyKey: key })),
    post(payload({ idempotencyKey: key })),
  ]);

  assert.ok(first.body.request);
  assert.ok(second.body.request);
  assert.equal(first.body.request.shortCode, second.body.request.shortCode);
  assert.equal(await db.countActiveRequestsForPhone(`+977${PHONE}`), 1);
});

test("a closed duplicate no longer blocks a repost", { skip }, async () => {
  const first = await post(payload());
  assert.equal(first.status, 201);
  assert.ok(first.body.request);

  const stored = await db.getRequestByCode(first.body.request.shortCode);
  assert.ok(stored);
  await db.setRequestStatus(stored.shortCode, "CANCELLED");

  const second = await post(payload());
  assert.equal(second.status, 201);
});

test("the per-number burst limit stops a loop of posts", { skip }, async () => {
  const places = [
    { district: "Kathmandu", hospitalName: "Manmohan Cardiothoracic Centre" },
    { district: "Lalitpur", city: "Patan", hospitalName: "Patan Hospital" },
    { district: "Bhaktapur", hospitalName: "Bhaktapur Hospital" },
  ];
  for (const place of places) {
    const { status } = await post(payload(place));
    assert.equal(status, 201);
  }

  const fourth = await post(
    payload({ district: "Kaski", city: "Pokhara", hospitalName: "Pokhara Regional Hospital" }),
  );

  assert.equal(fourth.status, 429);
  assert.match(fourth.body.error ?? "", /Too many requests from this number/);
});
