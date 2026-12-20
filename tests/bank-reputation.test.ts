import assert from "node:assert/strict";
import test from "node:test";

import {
  addPendingBloodBank,
  approveBloodBank,
  bloodBankReliabilityScore,
  createRequest,
  listBloodBankStock,
  listMatchingBloodBankStock,
  recordBloodBankFallback,
  recordBloodBankFulfillment,
  setRequestOutcome,
  setRequestStatus,
  upsertBloodBankStock,
} from "../src/server/db";
import { memResetStore } from "../src/server/db/memory";

test("fallback prefers banks with better fulfillment history", async () => {
  memResetStore();
  const weak = await addPendingBloodBank({
    name: "Weak Bank",
    district: "Kathmandu",
    city: "Kathmandu",
    address: "A",
    phone: "+9779800000201",
  });
  const strong = await addPendingBloodBank({
    name: "Strong Bank",
    district: "Kathmandu",
    city: "Kathmandu",
    address: "B",
    phone: "+9779800000202",
  });
  await approveBloodBank(weak.id);
  await approveBloodBank(strong.id);
  await upsertBloodBankStock({ bankId: weak.id, bloodGroup: "O-", unitsAvailable: 2 });
  await upsertBloodBankStock({ bankId: strong.id, bloodGroup: "O-", unitsAvailable: 2 });

  await recordBloodBankFallback(weak.id, "O-");
  await recordBloodBankFallback(weak.id, "O-");
  await recordBloodBankFallback(strong.id, "O-");
  await recordBloodBankFulfillment(strong.id, "O-");
  await recordBloodBankFulfillment(strong.id, "O-");

  const matches = await listMatchingBloodBankStock({
    district: "Kathmandu",
    bloodGroup: "A+",
  });
  assert.equal(matches.length, 2);
  assert.equal(matches[0].bankName, "Strong Bank");
  assert.equal(matches[0].fulfilledCount, 2);
  assert.equal(matches[0].fallbackCount, 1);
  assert.ok(
    bloodBankReliabilityScore(matches[0]) >
      bloodBankReliabilityScore(matches[1]),
  );
});

test("fallback and fulfillment counts stay per blood group", async () => {
  memResetStore();
  const bank = await addPendingBloodBank({
    name: "Group Bank",
    district: "Kathmandu",
    city: "Kathmandu",
    address: "A",
    phone: "+9779800000203",
  });
  await approveBloodBank(bank.id);
  await upsertBloodBankStock({ bankId: bank.id, bloodGroup: "A+", unitsAvailable: 2 });
  await upsertBloodBankStock({ bankId: bank.id, bloodGroup: "O-", unitsAvailable: 2 });

  await recordBloodBankFallback(bank.id, "A+");
  await recordBloodBankFulfillment(bank.id, "O-");

  const stock = await listBloodBankStock();
  const aPos = stock.find((row) => row.bloodGroup === "A+");
  const oNeg = stock.find((row) => row.bloodGroup === "O-");
  assert.ok(aPos && oNeg);
  assert.equal(aPos.fallbackCount, 1);
  assert.equal(aPos.fulfilledCount, 0);
  assert.equal(oNeg.fallbackCount, 0);
  assert.equal(oNeg.fulfilledCount, 1);
});

test("request fulfillment credits matching approved bank stock once", async () => {
  memResetStore();
  const bank = await addPendingBloodBank({
    name: "Outcome Bank",
    district: "Kathmandu",
    city: "Kathmandu",
    address: "A",
    phone: "+9779800000204",
  });
  await approveBloodBank(bank.id);
  await upsertBloodBankStock({ bankId: bank.id, bloodGroup: "A+", unitsAvailable: 2 });
  await upsertBloodBankStock({ bankId: bank.id, bloodGroup: "O-", unitsAvailable: 2 });
  await upsertBloodBankStock({ bankId: bank.id, bloodGroup: "B+", unitsAvailable: 2 });

  const request = await createRequest({
    bloodGroup: "A+",
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "9800000001",
  });
  const updated = await setRequestStatus(request.shortCode, "FULFILLED");
  assert.ok(updated);
  await setRequestStatus(request.shortCode, "FULFILLED");

  const stock = await listBloodBankStock();
  const byGroup = (group: string) => stock.find((row) => row.bloodGroup === group);
  assert.equal(byGroup("A+")?.fulfilledCount, 1);
  assert.equal(byGroup("O-")?.fulfilledCount, 1);
  assert.equal(byGroup("B+")?.fulfilledCount, 0);
});

test("arranged outcome credits matching bank stock and does not double count", async () => {
  memResetStore();
  const bank = await addPendingBloodBank({
    name: "Arranged Bank",
    district: "Kathmandu",
    city: "Kathmandu",
    address: "A",
    phone: "+9779800000205",
  });
  await approveBloodBank(bank.id);
  await upsertBloodBankStock({ bankId: bank.id, bloodGroup: "A+", unitsAvailable: 2 });

  const request = await createRequest({
    bloodGroup: "A+",
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "9800000002",
  });
  await setRequestOutcome(request.shortCode, "ARRANGED");
  await setRequestStatus(request.shortCode, "FULFILLED");
  await setRequestOutcome(request.shortCode, "ARRANGED");

  const stock = await listBloodBankStock();
  const row = stock.find((s) => s.bloodGroup === "A+");
  assert.equal(row?.fulfilledCount, 1);
});
