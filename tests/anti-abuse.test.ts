import assert from "node:assert/strict";
import test from "node:test";
import {
  DUPLICATE_REQUEST_WINDOW_MS,
  HONEYPOT_FIELD,
  duplicateRequestMessage,
  honeypotTripped,
  isDuplicateRequest,
} from "@/shared/anti-abuse";
import type { BloodRequest } from "@/shared/types";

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
    createdAt: "2026-12-08T06:00:00.000Z",
    fulfilledAt: null,
    expiresAt: "2026-12-09T06:00:00.000Z",
    ...overrides,
  };
}

const now = Date.parse("2026-12-08T06:05:00.000Z");

const candidate = {
  phone: PHONE,
  bloodGroup: "O+" as const,
  district: "Kathmandu",
  hospitalName: "Manmohan Cardiothoracic Centre",
};

test("an untouched honeypot is a person", () => {
  assert.equal(honeypotTripped(undefined), false);
  assert.equal(honeypotTripped(""), false);
  assert.equal(honeypotTripped("   "), false);
  assert.equal(HONEYPOT_FIELD, "website");
});

test("anything typed into the hidden field is a bot", () => {
  assert.equal(honeypotTripped("http://spam.example"), true);
  assert.equal(honeypotTripped(" "), false);
  assert.equal(honeypotTripped(42), false);
});

test("the same live request from the same number is a duplicate", () => {
  assert.equal(isDuplicateRequest(request(), candidate, now), true);
});

test("a duplicate is matched on the WhatsApp id too", () => {
  assert.equal(
    isDuplicateRequest(request({ contactPhone: "+9779811111111" }), candidate, now),
    true,
  );
});

test("another district, group or number is new demand", () => {
  assert.equal(
    isDuplicateRequest(
      request(),
      { ...candidate, district: "Lalitpur", hospitalName: "Patan Hospital" },
      now,
    ),
    false,
  );
  assert.equal(
    isDuplicateRequest(request(), { ...candidate, bloodGroup: "A+" }, now),
    false,
  );
  assert.equal(
    isDuplicateRequest(request(), { ...candidate, phone: "+9779800000002" }, now),
    false,
  );
});

test("the same hospital in a corrected district is still a duplicate", () => {
  assert.equal(
    isDuplicateRequest(request(), { ...candidate, district: "Lalitpur" }, now),
    true,
  );
});

test("a shorter or punctuated hospital name matches the stored one", () => {
  assert.equal(
    isDuplicateRequest(
      request({ hospitalName: "Manmohan Cardiothoracic Centre" }),
      { ...candidate, district: "Lalitpur", hospitalName: "manmohan" },
      now,
    ),
    true,
  );
  assert.equal(
    isDuplicateRequest(
      request({ hospitalName: "Patan Hospital" }),
      { ...candidate, district: "Lalitpur", hospitalName: "Patan Hospital, Lagankhel" },
      now,
    ),
    true,
  );
});

test("different hospitals in different districts do not match", () => {
  assert.equal(
    isDuplicateRequest(
      request({ hospitalName: "Bir Hospital" }),
      { ...candidate, district: "Kaski", hospitalName: "Pokhara Regional Hospital" },
      now,
    ),
    false,
  );
});

test("hospital fragments too short to be meaningful match nothing", () => {
  assert.equal(
    isDuplicateRequest(
      request({ hospitalName: "A" }),
      { ...candidate, district: "Kaski", hospitalName: "B" },
      now,
    ),
    false,
  );
});

test("a closed or expired request never blocks a new one", () => {
  for (const status of ["FULFILLED", "CANCELLED", "EXPIRED"] as const) {
    assert.equal(isDuplicateRequest(request({ status }), candidate, now), false);
  }
  // Still ACTIVE in the table, but its 24 hours are up.
  assert.equal(
    isDuplicateRequest(
      request({ expiresAt: "2026-12-08T06:01:00.000Z" }),
      candidate,
      now,
    ),
    false,
  );
});

test("the window is short: an older request is history, not a duplicate", () => {
  const justInside = now - DUPLICATE_REQUEST_WINDOW_MS + 1_000;
  const justOutside = now - DUPLICATE_REQUEST_WINDOW_MS - 1_000;
  assert.equal(
    isDuplicateRequest(request({ createdAt: new Date(justInside).toISOString() }), candidate, now),
    true,
  );
  assert.equal(
    isDuplicateRequest(request({ createdAt: new Date(justOutside).toISOString() }), candidate, now),
    false,
  );
});

test("the rejection names the request to close", () => {
  assert.match(duplicateRequestMessage(request()), /code R482/);
  assert.match(duplicateRequestMessage(request()), /O\+/);
  assert.match(duplicateRequestMessage(request()), /Kathmandu/);
});


test("requests naming different patients are not duplicates", () => {
  assert.equal(
    isDuplicateRequest(
      request({ patientName: "Sita Karki" }),
      { ...candidate, patientName: "Ram Karki" },
      now,
    ),
    false,
  );
});

test("requests with a blank patient name still dedup normally", () => {
  assert.equal(
    isDuplicateRequest(
      request({ patientName: "Sita Karki" }),
      { ...candidate, patientName: null },
      now,
    ),
    true,
  );
  assert.equal(
    isDuplicateRequest(
      request({ patientName: null }),
      { ...candidate, patientName: "Ram Karki" },
      now,
    ),
    true,
  );
});
