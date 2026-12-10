import assert from "node:assert/strict";
import test from "node:test";

import { SEED_BLOOD_BANKS } from "../src/data/blood-banks";
import {
  GET as getBanks,
  POST as postBank,
} from "../src/app/api/blood-banks/route";
import {
  addPendingBloodBank,
  approveBloodBank,
  listApprovedBloodBanks,
  listPendingBloodBanks,
} from "../src/server/db";
import { resetRateLimitClient } from "../src/server/rate-limit";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
  resetRateLimitClient();
}

test("seed blood banks have unique ids and dialable numbers", () => {
  const ids = new Set(SEED_BLOOD_BANKS.map((bank) => bank.id));
  assert.equal(ids.size, SEED_BLOOD_BANKS.length);
  for (const bank of SEED_BLOOD_BANKS) {
    assert.match(bank.phone, /^[+]?[\d][\d\s()-]{5,18}\d$/, bank.name);
    assert.ok(bank.source.startsWith("http"), bank.name);
    assert.ok(bank.district.length > 1, bank.name);
  }
});

test("a community entry stays hidden until an admin approves it", async () => {
  clearMemoryStore();
  const created = await addPendingBloodBank({
    name: "Community Test Blood Bank",
    district: "Kathmandu",
    city: "Kathmandu",
    address: "Test Road",
    phone: "01-4000000",
  });

  assert.equal((await listApprovedBloodBanks()).length, 0);
  assert.equal((await listPendingBloodBanks()).length, 1);

  assert.equal(await approveBloodBank(created.id), true);
  const approved = await listApprovedBloodBanks();
  assert.equal(approved.length, 1);
  assert.equal(approved[0].community, true);
  assert.equal(approved[0].name, "Community Test Blood Bank");
});

test("submission route validates the phone and hides pending entries", async () => {
  clearMemoryStore();

  const bad = await postBank(
    new Request("http://localhost:3000/api/blood-banks", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "198.51.100.70",
      },
      body: JSON.stringify({
        name: "Bad Phone Blood Bank",
        district: "Kathmandu",
        phone: "12",
      }),
    }),
  );
  assert.equal(bad.status, 400);

  const good = await postBank(
    new Request("http://localhost:3000/api/blood-banks", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "198.51.100.71",
      },
      body: JSON.stringify({
        name: "New Blood Bank",
        district: "Rupandehi",
        city: "Butwal",
        address: "Traffic Chowk",
        phone: "071-555555",
      }),
    }),
  );
  assert.equal(good.status, 201);

  const list = (await (await getBanks()).json()) as { banks: unknown[] };
  assert.equal(list.banks.length, 0);

  const second = await postBank(
    new Request("http://localhost:3000/api/blood-banks", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "198.51.100.72",
      },
      body: JSON.stringify({
        name: "Wrong District Bank",
        district: "Atlantis",
        phone: "071-555555",
      }),
    }),
  );
  assert.equal(second.status, 400);
});
