import assert from "node:assert/strict";
import test from "node:test";

import {
  addPendingBloodBank,
  approveBloodBank,
  createRequest,
  recordRequestFulfilledBank,
  releaseBankStockReservation,
  reserveBankStock,
  setRequestStatus,
  upsertBloodBankStock,
} from "../src/server/db";
import { memResetStore } from "../src/server/db/memory";

async function approvedBank(name: string, phone: string) {
  const created = await addPendingBloodBank({
    name,
    district: "Kathmandu",
    city: "Kathmandu",
    address: "Test Road",
    phone,
  });
  await approveBloodBank(created.id);
  await upsertBloodBankStock({
    bankId: created.id,
    bloodGroup: "A+",
    unitsAvailable: 5,
  });
  return created;
}

async function newRequest(unitsNeeded = 2) {
  return createRequest({
    bloodGroup: "A+",
    unitsNeeded,
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+9779800000001",
  });
}

test("reserve decrements available stock and records reservation", async () => {
  memResetStore();
  const bank = await approvedBank("Reserve Bank", "+9779800000901");
  const request = await newRequest(2);
  const ok = await reserveBankStock({
    code: request.shortCode,
    bankId: bank.id,
    bloodGroup: "A+",
    unitsUsed: 2,
  });
  assert.equal(ok, true);

  const stock = (await (await import("../src/server/db")).listBloodBankStock()).find(
    (s) => s.bankId === bank.id,
  );
  assert.ok(stock);
  assert.equal(stock.unitsAvailable, 3);
  assert.equal(stock.reservedUnits, 2);

  const found = await (await import("../src/server/db")).getRequestByCode(
    request.shortCode,
  );
  assert.equal(found?.reservedBankId, bank.id);
  assert.equal(found?.reservedBankUnits, 2);
});

test("reserve fails when available units are insufficient", async () => {
  memResetStore();
  const bank = await approvedBank("Low Bank", "+9779800000902");
  const request = await newRequest(10);
  const ok = await reserveBankStock({
    code: request.shortCode,
    bankId: bank.id,
    bloodGroup: "A+",
    unitsUsed: 10,
  });
  assert.equal(ok, false);
  const stock = (await (await import("../src/server/db")).listBloodBankStock()).find(
    (s) => s.bankId === bank.id,
  );
  assert.equal(stock?.unitsAvailable, 5);
  assert.equal(stock?.reservedUnits, 0);
});

test("release restores available stock and clears reservation", async () => {
  memResetStore();
  const bank = await approvedBank("Release Bank", "+9779800000903");
  const request = await newRequest(2);
  await reserveBankStock({
    code: request.shortCode,
    bankId: bank.id,
    bloodGroup: "A+",
    unitsUsed: 2,
  });
  await releaseBankStockReservation(request.shortCode);

  const stock = (await (await import("../src/server/db")).listBloodBankStock()).find(
    (s) => s.bankId === bank.id,
  );
  assert.equal(stock?.unitsAvailable, 5);
  assert.equal(stock?.reservedUnits, 0);

  const found = await (await import("../src/server/db")).getRequestByCode(
    request.shortCode,
  );
  assert.equal(found?.reservedBankId, null);
});

test("cancel releases the reservation", async () => {
  memResetStore();
  const bank = await approvedBank("Cancel Bank", "+9779800000904");
  const request = await newRequest(2);
  await reserveBankStock({
    code: request.shortCode,
    bankId: bank.id,
    bloodGroup: "A+",
    unitsUsed: 2,
  });
  await setRequestStatus(request.shortCode, "CANCELLED");

  const stock = (await (await import("../src/server/db")).listBloodBankStock()).find(
    (s) => s.bankId === bank.id,
  );
  assert.equal(stock?.unitsAvailable, 5);
  assert.equal(stock?.reservedUnits, 0);
});

test("fulfillment after reservation does not double-decrement", async () => {
  memResetStore();
  const bank = await approvedBank("Fulfill Bank", "+9779800000905");
  const request = await newRequest(2);
  await reserveBankStock({
    code: request.shortCode,
    bankId: bank.id,
    bloodGroup: "A+",
    unitsUsed: 2,
  });
  // Record the bank on the request, then fulfill.
  await recordRequestFulfilledBank({
    code: request.shortCode,
    bankId: bank.id,
    bloodGroup: "A+",
    unitsUsed: 2,
  });
  await setRequestStatus(request.shortCode, "FULFILLED");

  const stock = (await (await import("../src/server/db")).listBloodBankStock()).find(
    (s) => s.bankId === bank.id,
  );
  // Reserved 2 then consumed 2: available 5-2 = 3, reserved 0.
  assert.equal(stock?.unitsAvailable, 3);
  assert.equal(stock?.reservedUnits, 0);
  assert.equal(stock?.fulfilledCount, 1);
});