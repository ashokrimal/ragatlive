import assert from "node:assert/strict";
import test from "node:test";

import {
  addPendingBloodBank,
  approveBloodBank,
  listMatchingBloodBankStock,
  upsertBloodBankStock,
} from "../src/server/db";
import { memResetStore } from "../src/server/db/memory";

test("approved bank stock matches compatible groups in the same district", async () => {
  memResetStore();
  const bank = await addPendingBloodBank({
    name: "Central Bank",
    district: "Kathmandu",
    city: "Kathmandu",
    address: "Main road",
    phone: "+9779800000111",
  });
  await upsertBloodBankStock({
    bankId: bank.id,
    bloodGroup: "O-",
    unitsAvailable: 3,
    source: "manual",
  });
  // Pending banks must stay hidden.
  let matches = await listMatchingBloodBankStock({
    district: "Kathmandu",
    bloodGroup: "A+",
  });
  assert.equal(matches.length, 0);

  assert.equal(await approveBloodBank(bank.id), true);
  matches = await listMatchingBloodBankStock({
    district: "Kathmandu",
    bloodGroup: "A+",
  });
  assert.equal(matches.length, 1);
  assert.equal(matches[0].bankName, "Central Bank");
  assert.equal(matches[0].unitsAvailable, 3);

  // Wrong district gives nothing.
  const other = await listMatchingBloodBankStock({
    district: "Pokhara",
    bloodGroup: "A+",
  });
  assert.equal(other.length, 0);
});

test("incompatible stock group is not returned", async () => {
  memResetStore();
  const bank = await addPendingBloodBank({
    name: "Group Bank",
    district: "Kathmandu",
    city: "Kathmandu",
    address: "Road",
    phone: "+9779800000112",
  });
  await approveBloodBank(bank.id);
  await upsertBloodBankStock({
    bankId: bank.id,
    bloodGroup: "AB+",
    unitsAvailable: 2,
  });
  const matches = await listMatchingBloodBankStock({
    district: "Kathmandu",
    bloodGroup: "A+",
  });
  assert.equal(matches.length, 0);
});