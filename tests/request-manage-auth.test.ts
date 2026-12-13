import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import { PATCH } from "../src/app/api/requests/[code]/route";
import { createRequest, getRequestByCode } from "../src/server/db";
import { resetRateLimitClient } from "@/server/rate-limit";

/**
 * HIGH-01 (#311): a legacy request with no close token must not be closable
 * with the last 4 digits of the contact phone. That phone is public while
 * the request is ACTIVE, so the last 4 digits are public too.
 *
 * These tests use the in-memory store (no TEST_DATABASE_URL needed).
 */
function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

beforeEach(() => {
  resetRateLimitClient();
  clearMemoryStore();
});

async function patch(code: string, body: Record<string, unknown>) {
  const response = await PATCH(
    new Request(`http://localhost:3000/api/requests/${code}`, {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "203.0.113.7",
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

async function seedLegacyRequest() {
  const request = await createRequest({
    bloodGroup: "O+",
    unitsNeeded: 2,
    urgency: "CRITICAL",
    hospitalName: "Manmohan Cardiothoracic Centre",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+9779800000001",
    notes: "legacy fixture",
  });
  // Simulate a row created before close tokens existed.
  const store = (
    globalThis as unknown as {
      __ragatLiveMemoryDb: {
        requests: Array<{ id: string; closeTokenHash: string | null }>;
      };
    }
  ).__ragatLiveMemoryDb;
  const stored = store.requests.find((row) => row.id === request.id);
  assert.ok(stored);
  stored.closeTokenHash = null;
  return request;
}

test("a legacy request cannot be fulfilled with the last 4 digits of the phone", async () => {
  const request = await seedLegacyRequest();

  const { status, body } = await patch(request.shortCode, {
    action: "FULFILLED",
    verifyLast4: "0001",
  });

  assert.equal(status, 403);
  assert.equal(body.error, "This request predates manage links.");

  const stored = await getRequestByCode(request.shortCode);
  assert.ok(stored);
  assert.equal(stored.status, "ACTIVE");
});

test("a legacy request cannot be cancelled with no token at all", async () => {
  const request = await seedLegacyRequest();

  const { status, body } = await patch(request.shortCode, {
    action: "CANCELLED",
  });

  assert.equal(status, 403);
  assert.equal(body.error, "This request predates manage links.");

  const stored = await getRequestByCode(request.shortCode);
  assert.ok(stored);
  assert.equal(stored.status, "ACTIVE");
});

test("a legacy request cannot be managed with the old real close token", async () => {
  const request = await seedLegacyRequest();

  const { status } = await patch(request.shortCode, {
    action: "UPDATE_UNITS",
    closeToken: request.closeToken,
    unitsNeeded: 3,
  });

  assert.equal(status, 403);

  const stored = await getRequestByCode(request.shortCode);
  assert.ok(stored);
  assert.equal(stored.unitsNeeded, 2);
});

test("a normal request still closes with its close token", async () => {
  const request = await createRequest({
    bloodGroup: "O+",
    unitsNeeded: 2,
    urgency: "CRITICAL",
    hospitalName: "Manmohan Cardiothoracic Centre",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+9779800000001",
    notes: "normal fixture",
  });

  const { status, body } = await patch(request.shortCode, {
    action: "FULFILLED",
    closeToken: request.closeToken,
  });

  assert.equal(status, 200);
  assert.ok(body.request);
  assert.equal(body.request.status, "FULFILLED");
});
