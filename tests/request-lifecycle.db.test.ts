import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { Pool } from "pg";
import { PATCH } from "../src/app/api/requests/[code]/route";
import { resetRateLimitClient } from "@/server/rate-limit";
import { toPublicRequest } from "@/shared/serialize";

const url = process.env.TEST_DATABASE_URL?.trim();

/**
 * The close-out path is a route handler wrapping SQL, so a unit test of the
 * status column alone would not prove it: the token check reads the stored
 * hash, and the 409 is decided from the stored status. This file drives the
 * real handler against a real PostgreSQL and is skipped unless
 * TEST_DATABASE_URL is set. CI runs it against a postgres service.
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

/** Call the real PATCH handler the way Next does, with the code in params. */
async function patch(
  code: string,
  body: Record<string, unknown>,
  ip = "203.0.113.7",
) {
  const response = await PATCH(
    new Request(`http://localhost:3000/api/requests/${code}`, {
      method: "PATCH",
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
      error?: string;
      field?: string;
      request?: Record<string, unknown>;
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
  await admin.query("TRUNCATE donor_offers, blood_requests, abuse_reports");
  // The route's brute-force window is per code and lives in memory.
  resetRateLimitClient();
});

after(async () => {
  if (skip) return;
  await admin.end();
});

test("a wrong close token is refused and the request stays live", { skip }, async () => {
  const request = await newRequest();

  const { status, body } = await patch(request.shortCode, {
    action: "FULFILLED",
    closeToken: "not-the-right-token",
  });

  assert.equal(status, 403);
  assert.equal(body.field, "closeToken");

  const stored = await db.getRequestByCode(request.shortCode);
  assert.ok(stored);
  assert.equal(stored.status, "ACTIVE");
  // Still live, so the contact number is still public.
  assert.equal(toPublicRequest(stored).contactPhone, "+977 98******01");
});

test("a legacy row without a close token cannot close with the phone digits", { skip }, async () => {
  const request = await newRequest();
  await admin.query(
    "UPDATE blood_requests SET close_token_hash = NULL WHERE short_code = $1",
    [request.shortCode],
  );

  const { status, body } = await patch(request.shortCode, {
    action: "FULFILLED",
    verifyLast4: "0001",
  });

  assert.equal(status, 403);
  assert.equal(body.field, "closeToken");

  const stored = await db.getRequestByCode(request.shortCode);
  assert.ok(stored);
  assert.equal(stored.status, "ACTIVE");
});

test("the correct close token fulfils the request and hides the number", { skip }, async () => {
  const request = await newRequest();

  const { status, body } = await patch(request.shortCode, {
    action: "FULFILLED",
    closeToken: request.closeToken,
  });

  assert.equal(status, 200);
  assert.ok(body.request);
  assert.equal(body.request.status, "FULFILLED");

  const stored = await db.getRequestByCode(request.shortCode);
  assert.ok(stored);
  assert.equal(stored.status, "FULFILLED");
  assert.ok(stored.fulfilledAt, "fulfilled_at is stamped");
  assert.equal(toPublicRequest(stored).contactPhone, null);
});

test("cancelling with the close token leaves the request closed", { skip }, async () => {
  const request = await newRequest();

  const { status, body } = await patch(request.shortCode, {
    action: "CANCELLED",
    closeToken: request.closeToken,
  });

  assert.equal(status, 200);
  assert.ok(body.request);
  assert.equal(body.request.status, "CANCELLED");

  const stored = await db.getRequestByCode(request.shortCode);
  assert.ok(stored);
  assert.equal(stored.status, "CANCELLED");
  assert.equal(stored.fulfilledAt, null);
  assert.equal(toPublicRequest(stored).contactPhone, null);
});

test("a closed request answers 409 instead of changing again", { skip }, async () => {
  const fulfilled = await newRequest();
  assert.equal(
    (
      await patch(fulfilled.shortCode, {
        action: "FULFILLED",
        closeToken: fulfilled.closeToken,
      })
    ).status,
    200,
  );

  // Even with the right token, a second close-out is a conflict, not a write.
  const afterFulfil = await patch(fulfilled.shortCode, {
    action: "CANCELLED",
    closeToken: fulfilled.closeToken,
  });
  assert.equal(afterFulfil.status, 409);
  assert.equal(afterFulfil.body.error, "This request is already fulfilled.");

  const storedFulfilled = await db.getRequestByCode(fulfilled.shortCode);
  assert.ok(storedFulfilled);
  assert.equal(storedFulfilled.status, "FULFILLED");

  const cancelled = await newRequest("+9779800000002");
  assert.equal(
    (
      await patch(cancelled.shortCode, {
        action: "CANCELLED",
        closeToken: cancelled.closeToken,
      })
    ).status,
    200,
  );

  const afterCancel = await patch(cancelled.shortCode, {
    action: "FULFILLED",
    closeToken: "not-the-right-token",
  });
  assert.equal(afterCancel.status, 409);
  assert.equal(afterCancel.body.error, "This request is already cancelled.");

  const storedCancelled = await db.getRequestByCode(cancelled.shortCode);
  assert.ok(storedCancelled);
  assert.equal(storedCancelled.status, "CANCELLED");
  assert.equal(storedCancelled.fulfilledAt, null);
});
