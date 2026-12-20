import assert from "node:assert/strict";
import test from "node:test";

import {
  createRequest,
  getDonorByPhone,
  registerDonor,
  recordDonorResponse,
} from "../src/server/db";
import { recordDonorCheckInAtHospital } from "../src/features/requests/service";

test("donor check-in at hospital records check-in and increments fulfillment on donated", async () => {
  const request = await createRequest({
    bloodGroup: "O+",
    unitsNeeded: 1,
    urgency: "URGENT",
    hospitalName: "Some Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "9800000799",
  });

  const donor = await registerDonor({
    name: "Test Donor",
    bloodGroup: "O+",
    phone: "9800000810",
    city: "Kathmandu",
    district: "Kathmandu",
    whatsappOptIn: true,
  });

  await recordDonorResponse(request.id, donor.phone, "OFFERED");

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