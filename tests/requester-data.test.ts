import assert from "node:assert/strict";
import test from "node:test";

import {
  createRequest,
  deleteRequestData,
  exportRequestData,
  upsertBloodBankStock,
  addPendingBloodBank,
  approveBloodBank,
  reserveBankStock,
} from "../src/server/db";
import { memResetStore } from "../src/server/db/memory";

test("export returns request data", async () => {
  memResetStore();
  const request = await createRequest({
    bloodGroup: "A+",
    unitsNeeded: 2,
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+9779800000001",
  });
  const data = await exportRequestData(request.shortCode);
  assert.ok(data);
  assert.equal(data.shortCode, request.shortCode);
});

test("export returns null for unknown code", async () => {
  memResetStore();
  const data = await exportRequestData("ZZZZZZZZ");
  assert.equal(data, null);
});

test("delete removes request and releases reservation", async () => {
  memResetStore();
  const bankCreated = await addPendingBloodBank({
    name: "Bank",
    district: "Kathmandu",
    city: "Kathmandu",
    address: "Road",
    phone: "+9779800000099",
  });
  await approveBloodBank(bankCreated.id);
  await upsertBloodBankStock({
    bankId: bankCreated.id,
    bloodGroup: "A+",
    unitsAvailable: 5,
  });
  const request = await createRequest({
    bloodGroup: "A+",
    unitsNeeded: 2,
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+9779800000001",
  });
  await reserveBankStock({
    code: request.shortCode,
    bankId: bankCreated.id,
    bloodGroup: "A+",
    unitsUsed: 2,
  });

  const ok = await deleteRequestData(request.shortCode);
  assert.equal(ok, true);

  const after = await exportRequestData(request.shortCode);
  assert.equal(after, null);

  // reservation released
  const stock = (await (await import("../src/server/db")).listBloodBankStock()).find(
    (s) => s.bankId === bankCreated.id,
  );
  assert.equal(stock?.unitsAvailable, 5);
  assert.equal(stock?.reservedUnits, 0);
});

test("delete returns false for unknown code", async () => {
  memResetStore();
  const ok = await deleteRequestData("ZZZZZZZZ");
  assert.equal(ok, false);
});