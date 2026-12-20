import assert from "node:assert/strict";
import test from "node:test";

import {
  addPendingBloodBank,
  approveBloodBank,
  bloodBankReliabilityScore,
  createRequest,
  listBloodBankStock,
  listMatchingBloodBankStock,
  listRequestsAwaitingFulfilledBank,
  markRequestEscalated,
  recordBloodBankFallback,
  recordBloodBankFulfillment,
  recordRequestFulfilledBank,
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

test("fulfillment without a recorded bank credits no bank", async () => {
  memResetStore();
  const first = await addPendingBloodBank({
    name: "First Bank",
    district: "Kathmandu",
    city: "Kathmandu",
    address: "A",
    phone: "+9779800000204",
  });
  const second = await addPendingBloodBank({
    name: "Second Bank",
    district: "Kathmandu",
    city: "Kathmandu",
    address: "B",
    phone: "+9779800000205",
  });
  await approveBloodBank(first.id);
  await approveBloodBank(second.id);
  await upsertBloodBankStock({ bankId: first.id, bloodGroup: "A+", unitsAvailable: 2 });
  await upsertBloodBankStock({ bankId: first.id, bloodGroup: "O-", unitsAvailable: 2 });
  await upsertBloodBankStock({ bankId: second.id, bloodGroup: "A+", unitsAvailable: 2 });

  const request = await createRequest({
    bloodGroup: "A+",
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "9800000001",
  });
  await setRequestStatus(request.shortCode, "FULFILLED");

  const stock = await listBloodBankStock();
  assert.ok(stock.every((row) => row.fulfilledCount === 0));
  assert.ok(stock.every((row) => row.unitsAvailable === 2));
});

test("recording the fulfilling bank credits only that bank and group once", async () => {
  memResetStore();
  const first = await addPendingBloodBank({
    name: "Chosen Bank",
    district: "Kathmandu",
    city: "Kathmandu",
    address: "A",
    phone: "+9779800000206",
  });
  const second = await addPendingBloodBank({
    name: "Other Bank",
    district: "Kathmandu",
    city: "Kathmandu",
    address: "B",
    phone: "+9779800000207",
  });
  await approveBloodBank(first.id);
  await approveBloodBank(second.id);
  await upsertBloodBankStock({ bankId: first.id, bloodGroup: "A+", unitsAvailable: 5 });
  await upsertBloodBankStock({ bankId: first.id, bloodGroup: "O-", unitsAvailable: 5 });
  await upsertBloodBankStock({ bankId: second.id, bloodGroup: "A+", unitsAvailable: 5 });

  const request = await createRequest({
    bloodGroup: "A+",
    unitsNeeded: 2,
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "9800000002",
  });
  await setRequestStatus(request.shortCode, "FULFILLED");
  assert.equal(
    await recordRequestFulfilledBank({
      code: request.shortCode,
      bankId: first.id,
      bloodGroup: "A+",
      unitsUsed: 2,
    }),
    true,
  );
  await setRequestStatus(request.shortCode, "FULFILLED");
  await setRequestOutcome(request.shortCode, "ARRANGED");
  await recordRequestFulfilledBank({
    code: request.shortCode,
    bankId: first.id,
    bloodGroup: "A+",
    unitsUsed: 2,
  });

  const stock = await listBloodBankStock();
  const firstA = stock.find((row) => row.bankId === first.id && row.bloodGroup === "A+");
  const firstO = stock.find((row) => row.bankId === first.id && row.bloodGroup === "O-");
  const secondA = stock.find((row) => row.bankId === second.id && row.bloodGroup === "A+");
  assert.equal(firstA?.fulfilledCount, 1);
  assert.equal(firstA?.unitsAvailable, 3);
  assert.equal(firstO?.fulfilledCount, 0);
  assert.equal(firstO?.unitsAvailable, 5);
  assert.equal(secondA?.fulfilledCount, 0);
  assert.equal(secondA?.unitsAvailable, 5);

  const stored = await (await import("../src/server/db")).getRequestByCode(
    request.shortCode,
  );
  assert.ok(stored);
  assert.equal(stored.fulfilledBankId, first.id);
  assert.equal(stored.fulfilledBankGroup, "A+");
  assert.equal(stored.fulfilledBankUnits, 2);
});

test("changing the recorded bank moves one fulfillment and restores units", async () => {
  memResetStore();
  const first = await addPendingBloodBank({
    name: "Move From Bank",
    district: "Kathmandu",
    city: "Kathmandu",
    address: "A",
    phone: "+9779800000208",
  });
  const second = await addPendingBloodBank({
    name: "Move To Bank",
    district: "Kathmandu",
    city: "Kathmandu",
    address: "B",
    phone: "+9779800000209",
  });
  await approveBloodBank(first.id);
  await approveBloodBank(second.id);
  await upsertBloodBankStock({ bankId: first.id, bloodGroup: "A+", unitsAvailable: 5 });
  await upsertBloodBankStock({ bankId: second.id, bloodGroup: "A+", unitsAvailable: 5 });

  const request = await createRequest({
    bloodGroup: "A+",
    unitsNeeded: 2,
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "9800000003",
  });
  await setRequestStatus(request.shortCode, "FULFILLED");
  await recordRequestFulfilledBank({
    code: request.shortCode,
    bankId: first.id,
    bloodGroup: "A+",
    unitsUsed: 2,
  });
  await recordRequestFulfilledBank({
    code: request.shortCode,
    bankId: second.id,
    bloodGroup: "A+",
    unitsUsed: 2,
  });
  await recordRequestFulfilledBank({
    code: request.shortCode,
    bankId: second.id,
    bloodGroup: "A+",
    unitsUsed: 2,
  });

  const stock = await listBloodBankStock();
  const firstRow = stock.find((row) => row.bankId === first.id);
  const secondRow = stock.find((row) => row.bankId === second.id);
  assert.equal(firstRow?.fulfilledCount, 0);
  assert.equal(firstRow?.unitsAvailable, 5);
  assert.equal(secondRow?.fulfilledCount, 1);
  assert.equal(secondRow?.unitsAvailable, 3);
});

test("changing the units used adjusts stock by the difference", async () => {
  memResetStore();
  const bank = await addPendingBloodBank({
    name: "Units Bank",
    district: "Kathmandu",
    city: "Kathmandu",
    address: "A",
    phone: "+9779800000215",
  });
  await approveBloodBank(bank.id);
  await upsertBloodBankStock({ bankId: bank.id, bloodGroup: "A+", unitsAvailable: 5 });

  const request = await createRequest({
    bloodGroup: "A+",
    unitsNeeded: 3,
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "9800000004",
  });
  await setRequestStatus(request.shortCode, "FULFILLED");
  assert.equal(
    await recordRequestFulfilledBank({
      code: request.shortCode,
      bankId: bank.id,
      bloodGroup: "A+",
      unitsUsed: 3,
    }),
    true,
  );
  let stock = await listBloodBankStock();
  assert.equal(stock[0]?.fulfilledCount, 1);
  assert.equal(stock[0]?.unitsAvailable, 2);

  assert.equal(
    await recordRequestFulfilledBank({
      code: request.shortCode,
      bankId: bank.id,
      bloodGroup: "A+",
      unitsUsed: 1,
    }),
    true,
  );
  assert.equal(
    await recordRequestFulfilledBank({
      code: request.shortCode,
      bankId: bank.id,
      bloodGroup: "A+",
      unitsUsed: 1,
    }),
    true,
  );
  stock = await listBloodBankStock();
  assert.equal(stock[0]?.fulfilledCount, 1);
  assert.equal(stock[0]?.unitsAvailable, 4);
});

test("recording a bank before the arranged outcome credits and reduces stock once", async () => {
  memResetStore();
  const bank = await addPendingBloodBank({
    name: "Arranged Bank",
    district: "Kathmandu",
    city: "Kathmandu",
    address: "A",
    phone: "+9779800000210",
  });
  await approveBloodBank(bank.id);
  await upsertBloodBankStock({ bankId: bank.id, bloodGroup: "A+", unitsAvailable: 5 });

  const request = await createRequest({
    bloodGroup: "A+",
    unitsNeeded: 2,
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "9800000005",
  });
  assert.equal(
    await recordRequestFulfilledBank({
      code: request.shortCode,
      bankId: bank.id,
      bloodGroup: "A+",
      unitsUsed: 2,
    }),
    true,
  );
  let stock = await listBloodBankStock();
  assert.equal(stock[0]?.fulfilledCount, 0);
  assert.equal(stock[0]?.unitsAvailable, 5);

  await setRequestOutcome(request.shortCode, "ARRANGED");
  await setRequestStatus(request.shortCode, "FULFILLED");
  await setRequestOutcome(request.shortCode, "ARRANGED");
  stock = await listBloodBankStock();
  assert.equal(stock[0]?.fulfilledCount, 1);
  assert.equal(stock[0]?.unitsAvailable, 3);
});

test("rejects a bank outside the district, an incompatible group, missing stock, or an unapproved bank", async () => {
  memResetStore();
  const local = await addPendingBloodBank({
    name: "Local Bank",
    district: "Kathmandu",
    city: "Kathmandu",
    address: "A",
    phone: "+9779800000211",
  });
  await approveBloodBank(local.id);
  await upsertBloodBankStock({ bankId: local.id, bloodGroup: "A+", unitsAvailable: 2 });
  await upsertBloodBankStock({ bankId: local.id, bloodGroup: "O-", unitsAvailable: 2 });
  await upsertBloodBankStock({ bankId: local.id, bloodGroup: "B+", unitsAvailable: 2 });
  const remote = await addPendingBloodBank({
    name: "Remote Bank",
    district: "Pokhara",
    city: "Pokhara",
    address: "A",
    phone: "+9779800000212",
  });
  await approveBloodBank(remote.id);
  await upsertBloodBankStock({ bankId: remote.id, bloodGroup: "A+", unitsAvailable: 2 });
  const pending = await addPendingBloodBank({
    name: "Pending Bank",
    district: "Kathmandu",
    city: "Kathmandu",
    address: "B",
    phone: "+9779800000213",
  });
  await upsertBloodBankStock({ bankId: pending.id, bloodGroup: "A+", unitsAvailable: 2 });

  const request = await createRequest({
    bloodGroup: "A+",
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "9800000006",
  });
  await setRequestStatus(request.shortCode, "FULFILLED");

  assert.equal(
    await recordRequestFulfilledBank({ code: request.shortCode, bankId: remote.id, bloodGroup: "A+", unitsUsed: 1 }),
    false,
  );
  assert.equal(
    await recordRequestFulfilledBank({ code: request.shortCode, bankId: local.id, bloodGroup: "B+", unitsUsed: 1 }),
    false,
  );
  assert.equal(
    await recordRequestFulfilledBank({ code: request.shortCode, bankId: local.id, bloodGroup: "A-", unitsUsed: 1 }),
    false,
  );
  assert.equal(
    await recordRequestFulfilledBank({ code: request.shortCode, bankId: pending.id, bloodGroup: "A+", unitsUsed: 1 }),
    false,
  );
  assert.equal(
    await recordRequestFulfilledBank({ code: "UNKNOWN", bankId: local.id, bloodGroup: "A+", unitsUsed: 1 }),
    false,
  );

  const stock = await listBloodBankStock();
  assert.ok(stock.every((row) => row.fulfilledCount === 0));
  assert.ok(stock.every((row) => row.unitsAvailable === 2));
});

test("rejects invalid units, too many units, or more than the stock has", async () => {
  memResetStore();
  const bank = await addPendingBloodBank({
    name: "Low Stock Bank",
    district: "Kathmandu",
    city: "Kathmandu",
    address: "A",
    phone: "+9779800000216",
  });
  await approveBloodBank(bank.id);
  await upsertBloodBankStock({ bankId: bank.id, bloodGroup: "A+", unitsAvailable: 1 });

  const request = await createRequest({
    bloodGroup: "A+",
    unitsNeeded: 2,
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "9800000007",
  });
  await setRequestStatus(request.shortCode, "FULFILLED");

  assert.equal(
    await recordRequestFulfilledBank({ code: request.shortCode, bankId: bank.id, bloodGroup: "A+", unitsUsed: 2 }),
    false,
  );
  assert.equal(
    await recordRequestFulfilledBank({ code: request.shortCode, bankId: bank.id, bloodGroup: "A+", unitsUsed: 0 }),
    false,
  );
  assert.equal(
    await recordRequestFulfilledBank({ code: request.shortCode, bankId: bank.id, bloodGroup: "A+", unitsUsed: 1.5 }),
    false,
  );
  assert.equal(
    await recordRequestFulfilledBank({ code: request.shortCode, bankId: bank.id, bloodGroup: "A+", unitsUsed: 3 }),
    false,
  );
  let stock = await listBloodBankStock();
  assert.equal(stock[0]?.fulfilledCount, 0);
  assert.equal(stock[0]?.unitsAvailable, 1);

  assert.equal(
    await recordRequestFulfilledBank({ code: request.shortCode, bankId: bank.id, bloodGroup: "A+", unitsUsed: 1 }),
    true,
  );
  assert.equal(
    await recordRequestFulfilledBank({ code: request.shortCode, bankId: bank.id, bloodGroup: "A+", unitsUsed: 2 }),
    false,
  );
  stock = await listBloodBankStock();
  assert.equal(stock[0]?.fulfilledCount, 1);
  assert.equal(stock[0]?.unitsAvailable, 0);
});

test("lists closed requests waiting for a bank record", async () => {
  memResetStore();
  const bank = await addPendingBloodBank({
    name: "Waiting Bank",
    district: "Kathmandu",
    city: "Kathmandu",
    address: "A",
    phone: "+9779800000214",
  });
  await approveBloodBank(bank.id);
  await upsertBloodBankStock({ bankId: bank.id, bloodGroup: "A+", unitsAvailable: 5 });

  const fulfilled = await createRequest({
    bloodGroup: "A+",
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "9800000006",
  });
  await setRequestStatus(fulfilled.shortCode, "FULFILLED");
  const arranged = await createRequest({
    bloodGroup: "A+",
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "9800000007",
  });
  await setRequestOutcome(arranged.shortCode, "ARRANGED");
  const escalated = await createRequest({
    bloodGroup: "A+",
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "9800000008",
  });
  await markRequestEscalated(escalated.id);
  await setRequestStatus(escalated.shortCode, "FULFILLED");
  const active = await createRequest({
    bloodGroup: "A+",
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "9800000009",
  });
  await markRequestEscalated(active.id);

  let awaiting = await listRequestsAwaitingFulfilledBank();
  assert.deepEqual(
    awaiting.map((r) => r.shortCode).sort(),
    [fulfilled.shortCode, arranged.shortCode, escalated.shortCode].sort(),
  );
  assert.ok(!awaiting.some((r) => r.shortCode === active.shortCode));

  await recordRequestFulfilledBank({
    code: fulfilled.shortCode,
    bankId: bank.id,
    bloodGroup: "A+",
    unitsUsed: 1,
  });
  awaiting = await listRequestsAwaitingFulfilledBank();
  assert.deepEqual(
    awaiting.map((r) => r.shortCode).sort(),
    [arranged.shortCode, escalated.shortCode].sort(),
  );

  await recordRequestFulfilledBank({
    code: arranged.shortCode,
    bankId: bank.id,
    bloodGroup: "A+",
    unitsUsed: 1,
  });
  await recordRequestFulfilledBank({
    code: escalated.shortCode,
    bankId: bank.id,
    bloodGroup: "A+",
    unitsUsed: 1,
  });
  awaiting = await listRequestsAwaitingFulfilledBank();
  assert.equal(awaiting.length, 0);
});
