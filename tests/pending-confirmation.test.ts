import assert from "node:assert/strict";
import test from "node:test";

import {
  createRequest,
  getLatestPendingConfirmationAlertForDonor,
  markDonorAlertPendingConfirmation,
  countDonorResponses,
  recordDonorResponse,
  registerDonor,
} from "../src/server/db";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

function seedAlert(requestId: string, phone: string) {
  const store = (
    globalThis as unknown as {
      __ragatLiveMemoryDb: { donorAlerts: Array<Record<string, unknown>> };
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

test("pending confirmation is persisted and not counted as an offer", async () => {
  clearMemoryStore();
  const donor = await registerDonor({
    name: "Donor",
    bloodGroup: "O+",
    phone: "+9779800000951",
    city: "Kathmandu",
    district: "Kathmandu",
  });
  const request = await createRequest({
    bloodGroup: "O+",
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+9779800000952",
  });
  seedAlert(request.id, donor.phone);

  await markDonorAlertPendingConfirmation(request.id, donor.phone);

  const store = (
    globalThis as unknown as {
      __ragatLiveMemoryDb: {
        donorAlerts: Array<{ donorResponse: string | null }>;
      };
    }
  ).__ragatLiveMemoryDb;
  assert.equal(store.donorAlerts[0].donorResponse, "PENDING");
  assert.equal(await countDonorResponses(request.id), 0);

  const pending = await getLatestPendingConfirmationAlertForDonor(donor.phone);
  assert.ok(pending);
  assert.equal(pending?.requestId, request.id);
});

test("confirming a pending alert records the offer", async () => {
  clearMemoryStore();
  const donor = await registerDonor({
    name: "Donor",
    bloodGroup: "O+",
    phone: "+9779800000953",
    city: "Kathmandu",
    district: "Kathmandu",
  });
  const request = await createRequest({
    bloodGroup: "O+",
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+9779800000954",
  });
  seedAlert(request.id, donor.phone);
  await markDonorAlertPendingConfirmation(request.id, donor.phone);

  const ok = await recordDonorResponse(request.id, donor.phone, "OFFERED");
  assert.equal(ok, true);
  assert.equal(await countDonorResponses(request.id), 1);
});