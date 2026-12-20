import assert from "node:assert/strict";
import test from "node:test";
import { resolveRequestStatus } from "@/shared/request-filters";
import {
  AUTO_TAKEDOWN_REPORTS,
  reporterKey,
  shouldAutoTakedown,
} from "@/server/reports";
import { toPublicRequest } from "@/shared/serialize";
import type { BloodRequest } from "@/shared/types";
import { normalizePhone } from "@/shared/utils";

const PHONE = "+9779800000001";

function request(overrides: Partial<BloodRequest> = {}): BloodRequest {
  return {
    id: "8f0b1f0e-0000-4000-8000-000000000001",
    shortCode: "R482",
    bloodGroup: "O+",
    unitsNeeded: 2,
    urgency: "CRITICAL",
    patientName: "Sita Karki",
    hospitalName: "Manmohan Cardiothoracic Centre",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: PHONE,
    requesterWaId: PHONE,
    status: "ACTIVE",
    source: "WEB",
    notes: null,
    createdAt: new Date().toISOString(),
    fulfilledAt: null,
    expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
    ...overrides,
  };
}

test("a live request hands out its contact number", () => {
  assert.equal(toPublicRequest(request()).contactPhone, "+977 98******01");
});

test("fulfilling a request hides the contact number", () => {
  const publicRequest = toPublicRequest(
    request({ status: "FULFILLED", fulfilledAt: new Date().toISOString() }),
  );
  assert.equal(publicRequest.contactPhone, null);
  assert.equal(publicRequest.status, "FULFILLED");
});

test("cancelling a request hides the contact number", () => {
  const publicRequest = toPublicRequest(request({ status: "CANCELLED" }));
  assert.equal(publicRequest.contactPhone, null);
  assert.equal(publicRequest.status, "CANCELLED");
});

test("an expired request hides it, whether stamped or only past its TTL", () => {
  assert.equal(
    toPublicRequest(request({ status: "EXPIRED" })).contactPhone,
    null,
  );

  // Nobody has swept this row yet: it is still ACTIVE in the database but its
  // 24 hours are up. The read resolves the status first, so the number is gone.
  const stale = request({
    expiresAt: new Date(Date.now() - 1_000).toISOString(),
  });
  const status = resolveRequestStatus(stale.status, stale.expiresAt);
  assert.equal(status, "EXPIRED");
  assert.equal(toPublicRequest({ ...stale, status }).contactPhone, null);
});

test("the public shape never carries private fields", () => {
  const keys = Object.keys(toPublicRequest(request())).sort();
  assert.deepEqual(keys, [
    "bloodGroup",
    "city",
    "component",
    "contactPhone",
    "createdAt",
    "district",
    "expiresAt",
    "fulfilledAt",
    "hospitalConfirmedAt",
    "hospitalConfirmedByName",
    "hospitalConfirmedByRole",
    "hospitalName",
    "hospitalVerified",
    "notes",
    "patientName",
    "phoneVerified",
    "respondedDonors",
    "shortCode",
    "source",
    "status",
    "unitsArranged",
    "unitsNeeded",
    "urgency",
  ]);
});

test("repeated reports from one person count once", () => {
  const reporters = new Set<string>();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    reporters.add(reporterKey(PHONE, "203.0.113.9"));
  }
  assert.equal(reporters.size, 1);
  assert.equal(shouldAutoTakedown(reporters.size), false);
});

test("the same number typed differently is still one reporter", () => {
  const forms = ["9800000001", "09800000001", "+977 9800000001", "9779800000001"];
  const keys = new Set(
    forms.map((form) => reporterKey(normalizePhone(form), "203.0.113.9")),
  );
  assert.equal(keys.size, 1);
  assert.equal([...keys][0], `phone:${PHONE}`);
});

test("two reporters do not close a request, three do", () => {
  const numbers = ["+9779800000001", "+9779800000002", "+9779800000003"];
  const distinct = (count: number) =>
    new Set(
      numbers.slice(0, count).map((phone) => reporterKey(phone, "203.0.113.1")),
    ).size;

  assert.equal(AUTO_TAKEDOWN_REPORTS, 3);
  assert.equal(shouldAutoTakedown(0), false);
  assert.equal(shouldAutoTakedown(distinct(1)), false);
  assert.equal(shouldAutoTakedown(distinct(2)), false);
  assert.equal(shouldAutoTakedown(distinct(3)), true);
  assert.equal(shouldAutoTakedown(distinct(3) + 10), true);
});

test("a chance reporter is keyed to the address, and never to someone else's number", () => {
  assert.equal(reporterKey(null, "203.0.113.9"), "ip:203.0.113.9");
  assert.notEqual(
    reporterKey(null, "203.0.113.9"),
    reporterKey(null, "198.51.100.4"),
  );

  // The number wins when it is known, so two people behind one hospital's NAT
  // are two reporters, while one person on a shifting mobile IP stays one.
  assert.notEqual(
    reporterKey("+9779800000001", "203.0.113.9"),
    reporterKey("+9779800000002", "203.0.113.9"),
  );
  assert.equal(
    reporterKey("+9779800000001", "203.0.113.9"),
    reporterKey("+9779800000001", "198.51.100.4"),
  );
  assert.notEqual(
    reporterKey(null, "203.0.113.9"),
    reporterKey("+9779800000001", "203.0.113.9"),
  );
});
