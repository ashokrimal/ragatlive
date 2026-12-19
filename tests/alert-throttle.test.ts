import assert from "node:assert/strict";
import test from "node:test";

import {
  createRequest,
  listAlertCandidates,
  registerDonor,
} from "../src/server/db";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

test("low-reliability donors are throttled out of alert candidates", async () => {
  clearMemoryStore();
  const reliable = await registerDonor({
    name: "Reliable Donor",
    bloodGroup: "O+",
    phone: "+9779800000931",
    city: "Kathmandu",
    district: "Kathmandu",
  });
  const low = await registerDonor({
    name: "Low Reliability Donor",
    bloodGroup: "O+",
    phone: "+9779800000932",
    city: "Kathmandu",
    district: "Kathmandu",
  });

  const store = (
    globalThis as unknown as {
      __ragatLiveMemoryDb: { donors: Array<Record<string, unknown>> };
    }
  ).__ragatLiveMemoryDb;
  const row = store.donors.find((d) => d.id === low.id)!;
  row.offerCount = 0;
  row.noShowCount = 3;
  row.lastNoShowAt = new Date().toISOString();

  const request = await createRequest({
    bloodGroup: "O+",
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+9779800000933",
  });

  const candidates = await listAlertCandidates(request, 25);
  const phones = candidates.map((c) => c.phone);
  assert.ok(phones.includes(reliable.phone));
  assert.ok(!phones.includes(low.phone));
});