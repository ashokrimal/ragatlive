import assert from "node:assert/strict";
import test from "node:test";
import { toPublicRequest } from "../src/lib/serialize";
import type { BloodRequest } from "../src/lib/types";

const request: BloodRequest = {
  id: "00000000-0000-4000-8000-000000000001",
  shortCode: "R482",
  bloodGroup: "O+",
  unitsNeeded: 1,
  urgency: "URGENT",
  patientName: null,
  hospitalName: "Lumbini Provincial Hospital",
  city: "Butwal",
  district: "Rupandehi",
  contactPhone: "+9779841234567",
  requesterWaId: "+9779841234567",
  status: "ACTIVE",
  source: "WEB",
  isVerified: false,
  notes: null,
  createdAt: new Date().toISOString(),
  fulfilledAt: null,
  expiresAt: new Date(Date.now() + 3600000).toISOString(),
};

test("unverified requests never expose the family phone number", () => {
  assert.equal(toPublicRequest(request).contactPhone, null);
});

test("verified active requests expose contact; fulfilled requests hide it", () => {
  assert.equal(toPublicRequest({ ...request, isVerified: true }).contactPhone, request.contactPhone);
  assert.equal(toPublicRequest({ ...request, isVerified: true, status: "FULFILLED" }).contactPhone, null);
});
