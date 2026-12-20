import assert from "node:assert/strict";
import test from "node:test";

import { createRequest, getDonorByPhone, registerDonor } from "../src/server/db";
import { reportDonorNoShow } from "../src/features/requests/service";

test("reportDonorNoShow records a no-show and returns the request", async () => {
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
    phone: "9800000800",
    city: "Kathmandu",
    district: "Kathmandu",
    whatsappOptIn: true,
  });

  const result = await reportDonorNoShow(request.shortCode, donor.phone, "http://localhost:3000");
  assert.ok(result);
  assert.equal(result.request.shortCode, request.shortCode);

  const updated = await getDonorByPhone(donor.phone);
  assert.equal(updated?.noShowCount, 1);
});