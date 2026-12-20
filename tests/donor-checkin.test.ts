import assert from "node:assert/strict";
import test from "node:test";

import { memResetStore } from "../src/server/db/memory";
import {
  createRequest,
  getDonorByPhone,
  registerDonor,
  recordDonorResponse,
} from "../src/server/db";
import { recordDonorCheckInAtHospital } from "../src/features/requests/service";

test("donor check-in at hospital requires an existing offer and increments fulfillment on donated", async () => {
  memResetStore();
  const request = await createRequest({
    bloodGroup: "O+",
    unitsNeeded: 1,
    urgency: "URGENT",
    hospitalName: "Some Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+977980000799",
  });

  const donor = await registerDonor({
    name: "Test Donor",
    bloodGroup: "O+",
    phone: "+977980000810",
    city: "Kathmandu",
    district: "Kathmandu",
    whatsappOptIn: true,
  });

  // Seed an alert row so the donor has an OFFERED response.
  const store = (
    globalThis as unknown as {
      __ragatLiveMemoryDb: {
        donorAlerts: Array<Record<string, unknown>>;
      };
    }
  ).__ragatLiveMemoryDb;
  store.donorAlerts.push({
    id: "a1",
    requestId: request.id,
    phone: donor.phone,
    channel: "WHATSAPP",
    status: "SENT",
    createdAt: new Date().toISOString(),
  });
  const offered = await recordDonorResponse(request.id, donor.phone, "OFFERED");
  assert.equal(offered, true);

  const before = await getDonorByPhone(donor.phone);
  const beforeCount = before?.fulfillmentCount ?? 0;

  const atHospital = await recordDonorCheckInAtHospital(
    request.shortCode,
    donor.phone,
    "AT_HOSPITAL",
    "proof.pdf",
  );
  assert.ok(atHospital);

  const donated = await recordDonorCheckInAtHospital(
    request.shortCode,
    donor.phone,
    "DONATED",
  );
  assert.ok(donated);

  const after = await getDonorByPhone(donor.phone);
  assert.equal(after?.fulfillmentCount, beforeCount + 1);
});

test("a donor without an offer cannot check in at the hospital", async () => {
  memResetStore();
  const request = await createRequest({
    bloodGroup: "O+",
    unitsNeeded: 1,
    urgency: "URGENT",
    hospitalName: "Some Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+977980000799",
  });

  const donor = await registerDonor({
    name: "Test Donor",
    bloodGroup: "O+",
    phone: "+977980000811",
    city: "Kathmandu",
    district: "Kathmandu",
    whatsappOptIn: true,
  });

  const result = await recordDonorCheckInAtHospital(
    request.shortCode,
    donor.phone,
    "AT_HOSPITAL",
  );
  assert.equal(result, null);
});