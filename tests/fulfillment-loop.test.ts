import assert from "node:assert/strict";
import test from "node:test";

import {
  createRequest,
  getDonorByPhone,
  recordDonorResponse,
  registerDonor,
  setRequestOutcome,
  setRequestOutcomeByDonor,
} from "../src/server/db";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

function seedAlert(requestId: string, phone: string) {
  const store = (
    globalThis as unknown as {
      __ragatLiveMemoryDb: {
        donorAlerts: Array<Record<string, unknown>>;
      };
    }
  ).__ragatLiveMemoryDb;
  store.donorAlerts.push({
    id: "a1",
    requestId,
    phone,
    channel: "WHATSAPP",
    status: "SENT",
    createdAt: new Date().toISOString(),
  });
}

test("repeated ARRANGED outcomes increment fulfillment once", async () => {
  clearMemoryStore();
  const donor = await registerDonor({
    name: "Donor",
    bloodGroup: "O+",
    phone: "+9779800000921",
    city: "Kathmandu",
    district: "Kathmandu",
  });
  const request = await createRequest({
    bloodGroup: "O+",
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+9779800000922",
  });
  seedAlert(request.id, donor.phone);
  await recordDonorResponse(request.id, donor.phone, "OFFERED");

  const before = (await getDonorByPhone(donor.phone))?.fulfillmentCount ?? 0;
  await setRequestOutcome(request.shortCode, "ARRANGED");
  const afterFirst = (await getDonorByPhone(donor.phone))?.fulfillmentCount ?? 0;
  assert.equal(afterFirst, before + 1);

  await setRequestOutcome(request.shortCode, "ARRANGED");
  const afterSecond = (await getDonorByPhone(donor.phone))?.fulfillmentCount ?? 0;
  assert.equal(afterSecond, afterFirst);
});

test("repeated donor-marked ARRANGED outcomes increment fulfillment once", async () => {
  clearMemoryStore();
  const donor = await registerDonor({
    name: "Donor",
    bloodGroup: "O+",
    phone: "+9779800000923",
    city: "Kathmandu",
    district: "Kathmandu",
  });
  const request = await createRequest({
    bloodGroup: "O+",
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+9779800000924",
  });
  seedAlert(request.id, donor.phone);
  await recordDonorResponse(request.id, donor.phone, "OFFERED");

  const before = (await getDonorByPhone(donor.phone))?.fulfillmentCount ?? 0;
  await setRequestOutcomeByDonor(request.shortCode, donor.phone, "ARRANGED");
  const afterFirst =
    (await getDonorByPhone(donor.phone))?.fulfillmentCount ?? 0;
  assert.equal(afterFirst, before + 1);

  await setRequestOutcomeByDonor(request.shortCode, donor.phone, "ARRANGED");
  const afterSecond =
    (await getDonorByPhone(donor.phone))?.fulfillmentCount ?? 0;
  assert.equal(afterSecond, afterFirst);
});