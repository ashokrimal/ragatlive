import assert from "node:assert/strict";
import test from "node:test";

import {
  claimRenewalReminders,
  createRequest,
  renewRequestByToken,
} from "../src/server/db";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

async function seedRequest() {
  return createRequest({
    bloodGroup: "O+",
    unitsNeeded: 1,
    urgency: "URGENT",
    hospitalName: "Lumbini Provincial Hospital",
    city: "Butwal",
    district: "Rupandehi",
    contactPhone: "+9779800000099",
    requesterWaId: "+9779800000099",
    source: "WEB",
  });
}

test("a request that ends in two hours gets one reminder", async () => {
  clearMemoryStore();
  const request = await seedRequest();
  const nearlyDue = Date.now() + 23 * 3600_000;

  const first = await claimRenewalReminders(50, nearlyDue);
  assert.equal(first.length, 1);
  assert.equal(first[0].shortCode, request.shortCode);
  assert.ok(first[0].token.length >= 32);

  const second = await claimRenewalReminders(50, nearlyDue);
  assert.equal(second.length, 0, "a second sweep must not remind again");
});

test("the renew token extends the request once and cannot be replayed", async () => {
  clearMemoryStore();
  const request = await seedRequest();
  const reminders = await claimRenewalReminders(50, Date.now() + 23 * 3600_000);
  assert.equal(reminders.length, 1);

  const renewed = await renewRequestByToken(request.shortCode, reminders[0].token);
  assert.ok(renewed);
  assert.ok(
    Date.parse(renewed.expiresAt) > Date.parse(request.expiresAt),
    "the request must get more time",
  );

  const replay = await renewRequestByToken(request.shortCode, reminders[0].token);
  assert.equal(replay, null, "the same link must not work twice");
});

test("a bad token does not renew a request", async () => {
  clearMemoryStore();
  const request = await seedRequest();
  await claimRenewalReminders(50, Date.now() + 23 * 3600_000);

  assert.equal(await renewRequestByToken(request.shortCode, "not-the-token"), null);
});
