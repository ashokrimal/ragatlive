import assert from "node:assert/strict";
import test from "node:test";

import { createRequest, getDonorByPhone, registerDonor, claimDonorAlerts, recordDonorResponse } from "../src/server/db";
import { normalizePhone } from "../src/shared/utils";
import { reportDonorNoShow } from "../src/features/requests/service";

test("reportDonorNoShow records a no-show and returns the request", async () => {
  const request = await createRequest({
    bloodGroup: "O+",
    unitsNeeded: 1,
    urgency: "URGENT",
    hospitalName: "Some Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: normalizePhone("9800000799")!,
  });

  const donor = await registerDonor({
    name: "Test Donor",
    bloodGroup: "O+",
    phone: normalizePhone("9800000800")!,
    city: "Kathmandu",
    district: "Kathmandu",
    whatsappOptIn: true,
  });

  await claimDonorAlerts(request.id, [{ phone: donor.phone, channel: "WHATSAPP" }]);
  await recordDonorResponse(request.id, donor.phone, "OFFERED");

  const result = await reportDonorNoShow(request.shortCode, donor.phone, "http://localhost:3000");
  assert.ok(result);
  assert.equal(result.request.shortCode, request.shortCode);

  const updated = await getDonorByPhone(donor.phone);
  assert.equal(updated?.noShowCount, 1);
});