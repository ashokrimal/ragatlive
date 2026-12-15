import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { Pool } from "pg";
import { POST } from "../src/app/api/requests/[code]/offers/route";
import { resetRateLimitClient } from "@/server/rate-limit";

const url = process.env.TEST_DATABASE_URL?.trim();

/**
 * The offer form on /r/[code] sends the phone number that the donor verified
 * at /donor. This file drives the real POST handler against a real PostgreSQL
 * and is skipped unless TEST_DATABASE_URL is set. CI runs it against a
 * postgres service.
 */
const skip = url ? false : "TEST_DATABASE_URL is not set";

const PHONE = "+9779800000001";

let db: typeof import("../src/server/db");
let admin: Pool;

async function newRequest() {
  return db.createRequest({
    bloodGroup: "O+",
    unitsNeeded: 2,
    urgency: "CRITICAL",
    hospitalName: "Manmohan Cardiothoracic Centre",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+9779800000002",
    notes: "test fixture",
  });
}

/** Call the real POST handler the way Next does, with the code in params. */
async function post(
  code: string,
  body: Record<string, unknown>,
  ip = "203.0.113.8",
) {
  const response = await POST(
    new Request(`http://localhost:3000/api/requests/${code}/offers`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": ip,
      },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ code }) },
  );
  return {
    status: response.status,
    body: (await response.json()) as {
      ok?: boolean;
      error?: string;
      field?: string;
    },
  };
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
  await admin.query(
    "TRUNCATE donor_offers, blood_requests, phone_verifications, donors, donor_alerts, abuse_reports",
  );
  // Rate-limit windows live in memory and must not leak between tests.
  resetRateLimitClient();
});

after(async () => {
  if (skip) return;
  await admin.end();
});

test(
  "a verified phone with no device cookie creates an offer (201)",
  { skip },
  async () => {
    const request = await newRequest();
    await db.registerDonor({
      name: "Sita Karki",
      bloodGroup: "O-",
      phone: PHONE,
      city: "Kathmandu",
      district: "Kathmandu",
      whatsappOptIn: false,
    });
    await db.markPhoneVerifiedFromChannel(PHONE);

    const { status, body } = await post(request.shortCode, {
      donorName: "Sita Karki",
      phone: "9800000001",
      etaMinutes: 30,
    });

    assert.equal(status, 201);
    assert.equal(body.ok, true);

    const { rows } = await admin.query<{ donor_name: string }>(
      "SELECT donor_name FROM donor_offers WHERE request_id = $1",
      [request.id],
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.donor_name, "Sita Karki");
  },
);

test(
  "an offer with no phone and no device cookie is refused (403)",
  { skip },
  async () => {
    const request = await newRequest();
    await db.registerDonor({
      name: "Sita Karki",
      bloodGroup: "O-",
      phone: PHONE,
      city: "Kathmandu",
      district: "Kathmandu",
      whatsappOptIn: false,
    });
    await db.markPhoneVerifiedFromChannel(PHONE);

    const { status, body } = await post(request.shortCode, {
      donorName: "Sita Karki",
      etaMinutes: 30,
    });

    assert.equal(status, 403);
    assert.equal(body.field, "phone");
    assert.match(body.error ?? "", /\/donor/);

    const count = await db.countDonorOffers(request.id);
    assert.equal(count, 0);
  },
);
