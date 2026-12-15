import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import { GET } from "../src/app/api/requests/route";
import { createRequest, setRequestStatus } from "../src/server/db";
import { resetRateLimitClient } from "@/server/rate-limit";
import { toPublicRequest } from "@/shared/serialize";
import type { BloodRequest } from "@/shared/types";

/**
 * HIGH-03 (#309): GET /api/requests is scrapable without a limit and used to
 * return family notes on closed rows, where families often type a phone
 * number. The board polls every 10 seconds, so the limit is generous, and
 * closed notes are stripped in the serializer.
 */
function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

beforeEach(() => {
  resetRateLimitClient();
  clearMemoryStore();
});

function boardRequest(ip: string): Request {
  return new Request("http://localhost/api/requests?status=all", {
    headers: { "x-real-ip": ip },
  });
}

test("a normal board poll is allowed", async () => {
  const res = await GET(boardRequest("203.0.113.10"));
  assert.equal(res.status, 200);
});

test("the board stops after the per-IP limit", async () => {
  const ip = "203.0.113.11";
  let lastStatus = 0;
  for (let i = 0; i < 130; i += 1) {
    const res = await GET(boardRequest(ip));
    lastStatus = res.status;
    if (res.status === 429) break;
  }
  assert.equal(lastStatus, 429);
});

test("one IP at the limit does not block another", async () => {
  const hot = "203.0.113.12";
  for (let i = 0; i < 130; i += 1) {
    await GET(boardRequest(hot));
  }
  const res = await GET(boardRequest("203.0.113.13"));
  assert.equal(res.status, 200);
});

const closedWithNote: BloodRequest = {
  id: "8f0b1f0e-0000-4000-8000-000000000001",
  shortCode: "R482",
  bloodGroup: "O+",
  unitsNeeded: 2,
  urgency: "CRITICAL",
  patientName: "Sita Sharma",
  hospitalName: "Manmohan Cardiothoracic Centre",
  city: "Kathmandu",
  district: "Kathmandu",
  contactPhone: "+9779800000002",
  requesterWaId: "+9779800000001",
  status: "FULFILLED",
  source: "WEB",
  notes: "Call 9800000001 after 5 pm",
  createdAt: "2026-12-01T00:00:00.000Z",
  fulfilledAt: "2026-12-01T06:00:00.000Z",
  expiresAt: "2026-12-02T00:00:00.000Z",
};

test("notes are hidden on a closed request", () => {
  const pub = toPublicRequest(closedWithNote);
  assert.equal(pub.notes, null);
  assert.equal(pub.contactPhone, null);
  assert.equal(pub.status, "FULFILLED");
});

test("closed history with a typed phone in notes never reaches the board JSON", async () => {
  const created = await createRequest({
    bloodGroup: "O+",
    unitsNeeded: 1,
    urgency: "URGENT",
    patientName: "Gita Karki",
    hospitalName: "Bir Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+9779800000002",
    notes: "call 9800000002",
  });
  await setRequestStatus(created.shortCode, "FULFILLED");

  const res = await GET(boardRequest("203.0.113.14"));
  assert.equal(res.status, 200);
  const body = await res.text();
  assert.equal(body.includes("9800000002"), false);
  assert.equal(body.includes("call 9800000002"), false);
});
