import assert from "node:assert/strict";
import test from "node:test";

import { handleIncomingMessage } from "../src/features/whatsapp/handlers";
import { PATCH } from "../src/app/api/requests/[code]/route";
import {
  createRequest,
  getDonorByPhone,
  registerDonor,
} from "../src/server/db";
import { resetRateLimitClient } from "../src/server/rate-limit";

const ORIGIN = "https://ragatlive.test";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
  resetRateLimitClient();
}

function seedOffer(requestId: string, phone: string) {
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
    donorResponse: "OFFERED",
    createdAt: new Date().toISOString(),
  });
}

test("a self-reported donation reply includes the verified proof link", async () => {
  clearMemoryStore();
  const phone = "+9779800000991";
  await handleIncomingMessage(phone, "Register donor O+ Kathmandu", ORIGIN);
  const result = await handleIncomingMessage(phone, "donated", ORIGIN);
  const joined = (result.replies ?? []).join("\n");
  assert.match(joined, /\/donors\/.+\/certificate/);
});

test("marking a request arranged records donor fulfillment", async () => {
  clearMemoryStore();
  const donor = await registerDonor({
    name: "Donor",
    bloodGroup: "O+",
    phone: "+9779800000992",
    city: "Kathmandu",
    district: "Kathmandu",
  });
  const request = await createRequest({
    bloodGroup: "O+",
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+9779800000993",
  });
  seedOffer(request.id, donor.phone);

  const res = await PATCH(
    new Request(`http://localhost/api/requests/${request.shortCode}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        action: "MARK_ARRANGED",
        donorPhone: donor.phone,
      }),
    }),
    { params: Promise.resolve({ code: request.shortCode }) },
  );
  assert.equal(res.status, 200);
  const updatedDonor = await getDonorByPhone(donor.phone);
  assert.ok((updatedDonor?.fulfillmentCount ?? 0) >= 1);
});