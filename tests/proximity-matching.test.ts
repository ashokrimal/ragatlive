import assert from "node:assert/strict";
import test from "node:test";
import { createRequest, listAlertCandidates, registerDonor } from "../src/server/db";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

test("proximity matching orders donors by distance, then falls back for missing location", async () => {
  clearMemoryStore();

  await registerDonor({
    name: "Near Donor",
    bloodGroup: "A+",
    phone: "+9779800000101",
    city: "Kathmandu",
    district: "Kathmandu",
    locationConsent: true,
    locationLat: 27.706,
    locationLng: 85.316,
  });

  await registerDonor({
    name: "Far Donor",
    bloodGroup: "A+",
    phone: "+9779800000102",
    city: "Kathmandu",
    district: "Kathmandu",
    locationConsent: true,
    locationLat: 27.6,
    locationLng: 85.2,
  });

  await registerDonor({
    name: "No Location Donor",
    bloodGroup: "A+",
    phone: "+9779800000103",
    city: "Kathmandu",
    district: "Kathmandu",
  });

  const req = await createRequest({
    bloodGroup: "A+",
    unitsNeeded: 1,
    urgency: "CRITICAL",
    hospitalName: "Bir Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+9779800000099",
  });

  const candidates = await listAlertCandidates(req, 25);
  const phones = candidates.map((c) => c.phone);
  // Donors with location come first, ordered by proximity; missing-location
  // donor follows (fallback to legacy ordering).
  assert.equal(phones[0], "+9779800000101");
  assert.equal(phones[1], "+9779800000102");
  assert.ok(phones.includes("+9779800000103"));
});