import assert from "node:assert/strict";
import test from "node:test";

import { donorReliabilityScore, donorReliabilityTier } from "../src/shared/donor-reputation";
import { registerDonor, markDonorDonated, recordDonorResponse } from "../src/server/db";
import { createRequest } from "../src/server/db";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

test("a donor with no history stays neutral", () => {
  assert.equal(donorReliabilityScore({}), 0.5);
});

test("fulfilled offers raise the score", () => {
  const score = donorReliabilityScore({
    offerCount: 5,
    fulfillmentCount: 5,
    noShowCount: 0,
    cooldownViolationCount: 0,
  });
  assert.ok(score > 0.8);
});

test("missed offers lower the score", () => {
  const score = donorReliabilityScore({
    offerCount: 5,
    fulfillmentCount: 0,
    noShowCount: 5,
    cooldownViolationCount: 0,
  });
  assert.ok(score < 0.2);
});

test("cooldown violations apply a penalty", () => {
  const base = donorReliabilityScore({
    offerCount: 4,
    fulfillmentCount: 4,
    noShowCount: 0,
    cooldownViolationCount: 0,
  });
  const penalized = donorReliabilityScore({
    offerCount: 4,
    fulfillmentCount: 4,
    noShowCount: 0,
    cooldownViolationCount: 2,
  });
  assert.ok(penalized < base);
});

test("tier is new until enough history exists", () => {
  assert.equal(
    donorReliabilityTier({ offerCount: 1, fulfillmentCount: 1 }),
    "new",
  );
});

test("tracking increments offer count on an offered response", async () => {
  clearMemoryStore();
  const donor = await registerDonor({
    name: "Donor",
    bloodGroup: "O+",
    phone: "+9779800000901",
    city: "Kathmandu",
    district: "Kathmandu",
  });
  const request = await createRequest({
    bloodGroup: "O+",
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+9779800000902",
  });
  // Seed an alert row so recordDonorResponse can match.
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

  const ok = await recordDonorResponse(request.id, donor.phone, "OFFERED");
  assert.equal(ok, true);

  const refreshed = await (async () => {
    const { getDonorByPhone } = await import("../src/server/db");
    return getDonorByPhone(donor.phone);
  })();
  assert.equal(refreshed?.offerCount, 1);
});

test("marking a donation increments fulfillment and cooldown violation", async () => {
  clearMemoryStore();
  const donor = await registerDonor({
    name: "Donor",
    bloodGroup: "O+",
    phone: "+9779800000903",
    city: "Kathmandu",
    district: "Kathmandu",
  });
  // Simulate a recent donation to trigger a cooldown violation.
  const store = (
    globalThis as unknown as {
      __ragatLiveMemoryDb: { donors: Array<Record<string, unknown>> };
    }
  ).__ragatLiveMemoryDb;
  const row = store.donors.find((d) => d.id === donor.id)!;
  row.lastDonatedAt = new Date(Date.now() - 10 * 86_400_000).toISOString();

  const updated = await markDonorDonated(donor.phone);
  assert.equal(updated?.donationCount, 1);
  assert.equal(updated?.fulfillmentCount, 1);
  assert.equal(updated?.cooldownViolationCount, 1);
});

test("recent no-shows lower the score more than old no-shows", () => {
  const now = Date.now();
  const recent = donorReliabilityScore({
    offerCount: 5,
    fulfillmentCount: 0,
    noShowCount: 1,
    lastNoShowAt: new Date(now).toISOString(),
    now,
  });
  const old = donorReliabilityScore({
    offerCount: 5,
    fulfillmentCount: 0,
    noShowCount: 1,
    lastNoShowAt: new Date(now - 180 * 86_400_000).toISOString(),
    now,
  });
  assert.ok(recent < old, "recent no-show should hurt more");
});

test("rare blood groups need more history before becoming watch", () => {
  const rare = donorReliabilityTier({
    offerCount: 0,
    fulfillmentCount: 0,
    noShowCount: 3,
    bloodGroup: "AB-",
  });
  assert.equal(rare, "new");
});

test("common blood groups can become watch with less history", () => {
  const common = donorReliabilityTier({
    offerCount: 0,
    fulfillmentCount: 0,
    noShowCount: 3,
    bloodGroup: "O+",
  });
  assert.equal(common, "watch");
});
