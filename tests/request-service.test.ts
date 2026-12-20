import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import {
  MAX_ACTIVE_REQUESTS,
  createBloodRequest,
} from "../src/features/requests/service";
import { resetRateLimitClient } from "@/server/rate-limit";
import { createRequest } from "../src/server/db";

/**
 * The creation rules are shared by the web API and the WhatsApp bot, so they
 * are tested at the service rather than through either transport. These tests
 * use the in-memory store (no TEST_DATABASE_URL needed) and a fresh rate-limit
 * window per test, with a distinct phone number per test so state cannot leak.
 */

beforeEach(() => {
  resetRateLimitClient();
});

function input(overrides: Record<string, unknown> = {}) {
  return {
    bloodGroup: "O+",
    unitsNeeded: 2,
    urgency: "CRITICAL",
    hospitalName: "Manmohan Cardiothoracic Centre",
    district: "Kathmandu",
    contactPhone: "9800000001",
    ...overrides,
  };
}

const web = { channel: "WEB" as const, origin: "https://ragatlive.test", ip: "203.0.113.9" };
const bot = { channel: "WHATSAPP" as const, origin: "https://ragatlive.test" };

test("invalid fields come back as per-field errors, not a request", async () => {
  const outcome = await createBloodRequest(
    input({ contactPhone: "12345", hospitalName: "", unitsNeeded: 0, bloodGroup: "Z" }),
    web,
  );

  assert.equal(outcome.ok, false);
  if (outcome.ok) return;
  assert.equal(outcome.reason, "invalid");
  if (outcome.reason !== "invalid") return;
  assert.deepEqual(Object.keys(outcome.fieldErrors).sort(), [
    "bloodGroup",
    "contactPhone",
    "hospitalName",
    "unitsNeeded",
  ]);
});

test("the web channel stores a WEB request and normalises the number", async () => {
  const outcome = await createBloodRequest(
    input({ contactPhone: "9800000010", district: "Kathmandu" }),
    web,
  );

  assert.equal(outcome.ok, true);
  if (!outcome.ok) return;
  assert.equal(outcome.request.source, "WEB");
  assert.equal(outcome.request.contactPhone, "+9779800000010");
  assert.match(outcome.request.shortCode, /^R[A-Z0-9]{8}$/);
  assert.equal(outcome.alerts.configured, false);
});

test("the WhatsApp channel stores a WHATSAPP request with the sender id", async () => {
  const outcome = await createBloodRequest(
    input({ contactPhone: "9800000011", district: "Lalitpur" }),
    { ...bot, requesterWaId: "+9779800000011" },
  );

  assert.equal(outcome.ok, true);
  if (!outcome.ok) return;
  assert.equal(outcome.request.source, "WHATSAPP");
  assert.equal(outcome.request.requesterWaId, "+9779800000011");
});

test("a second identical request is a duplicate, on either channel", async () => {
  const first = await createBloodRequest(
    input({ contactPhone: "9800000012", district: "Kaski" }),
    web,
  );
  assert.equal(first.ok, true);

  const second = await createBloodRequest(
    input({ contactPhone: "9800000012", district: "Kaski" }),
    bot,
  );
  assert.equal(second.ok, false);
  if (second.ok) return;
  assert.equal(second.reason, "duplicate");
  if (second.reason !== "duplicate") return;
  assert.match(second.message, /code R[A-Z0-9]{8}/);
});

test("the bot now shares the per-phone burst limit", async () => {
  const phone = "9800000013";
  const places = [
    { district: "Kathmandu", hospitalName: "Bir Hospital" },
    { district: "Lalitpur", hospitalName: "Patan Hospital" },
    { district: "Kaski", hospitalName: "Pokhara Regional Hospital" },
  ];

  for (const place of places) {
    const outcome = await createBloodRequest(input({ ...place, contactPhone: phone }), bot);
    assert.equal(outcome.ok, true);
  }

  const fourth = await createBloodRequest(
    input({ contactPhone: phone, district: "Chitwan", hospitalName: "Bharatpur Hospital" }),
    bot,
  );
  assert.equal(fourth.ok, false);
  if (fourth.ok) return;
  assert.equal(fourth.reason, "rate-limited");
  if (fourth.reason !== "rate-limited") return;
  assert.ok(fourth.retryAfterSeconds >= 1);
});

test("a retried request with the same idempotency key returns the original", async () => {
  const key = "retry-key-749-a";
  const first = await createBloodRequest(
    input({ contactPhone: "9800000020", district: "Kathmandu", idempotencyKey: key }),
    web,
  );
  assert.equal(first.ok, true);
  if (!first.ok) return;
  assert.equal(first.idempotent, undefined);

  const second = await createBloodRequest(
    input({ contactPhone: "9800000020", district: "Kathmandu", idempotencyKey: key }),
    web,
  );
  assert.equal(second.ok, true);
  if (!second.ok) return;
  assert.equal(second.idempotent, true);
  assert.equal(second.request.shortCode, first.request.shortCode);
  assert.equal(second.request.id, first.request.id);
});

test("the bot now shares the active-request cap", async () => {
  const phone = "+9779800000014";
  // Seeded directly: one live request that predates this attempt.
  await createRequest({
    bloodGroup: "A+",
    unitsNeeded: 1,
    urgency: "URGENT",
    hospitalName: "Bir Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: phone,
  });

  const places = [
    { district: "Lalitpur", hospitalName: "Patan Hospital" },
    { district: "Kaski", hospitalName: "Pokhara Regional Hospital" },
  ];
  for (const place of places) {
    const outcome = await createBloodRequest(input({ ...place, contactPhone: phone }), bot);
    assert.equal(outcome.ok, true);
  }

  const capped = await createBloodRequest(
    input({ bloodGroup: "B+", contactPhone: phone, district: "Chitwan", hospitalName: "Bharatpur Hospital" }),
    bot,
  );
  assert.equal(capped.ok, false);
  if (capped.ok) return;
  assert.equal(capped.reason, "too-many-active");
  if (capped.reason !== "too-many-active") return;
  assert.equal(capped.activeCount, MAX_ACTIVE_REQUESTS);
});
