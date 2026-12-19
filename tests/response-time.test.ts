import assert from "node:assert/strict";
import test from "node:test";

import {
  createRequest,
  getDonorByPhone,
  listAlertCandidates,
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
    createdAt: new Date(Date.now() - 5_000).toISOString(),
  });
}

test("offering records a response time", async () => {
  clearMemoryStore();
  const donor = await registerDonor({
    name: "Donor",
    bloodGroup: "O+",
    phone: "+9779800000941",
    city: "Kathmandu",
    district: "Kathmandu",
  });
  const request = await createRequest({
    bloodGroup: "O+",
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+9779800000942",
  });
  seedAlert(request.id, donor.phone);
  const ok = await recordDonorResponse(request.id, donor.phone, "OFFERED");
  assert.equal(ok, true);
  const refreshed = await getDonorByPhone(donor.phone);
  assert.ok(
    typeof refreshed?.responseTimeMs === "number" &&
      (refreshed.responseTimeMs as number) >= 0,
  );
});