import assert from "node:assert/strict";
import test from "node:test";

import {
  addPendingBloodBank,
  approveBloodBank,
  createRequest,
  upsertBloodBankStock,
} from "../src/server/db";
import { memResetStore } from "../src/server/db/memory";
import { getBloodBankFallback } from "../src/features/requests/service";

test("blood-bank fallback surfaces approved stock and records fallback", async () => {
  memResetStore();
  const request = await createRequest({
    bloodGroup: "A+",
    unitsNeeded: 1,
    urgency: "URGENT",
    hospitalName: "Some Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "9800000799",
  });

  const bank = await addPendingBloodBank({
    name: "Central Bank",
    district: "Kathmandu",
    city: "Kathmandu",
    address: "Main road",
    phone: "+9779800000111",
  });
  await approveBloodBank(bank.id);
  await upsertBloodBankStock({
    bankId: bank.id,
    bloodGroup: "O-",
    unitsAvailable: 3,
    source: "manual",
  });

  const result = await getBloodBankFallback(request.shortCode);
  assert.ok(result);
  assert.equal(result.banks.length, 1);
  assert.equal(result.banks[0].bankName, "Central Bank");

  // Repeated reads must not inflate fallback counts.
  await getBloodBankFallback(request.shortCode);
  const stock = (await import("../src/server/db")).listMatchingBloodBankStock;
  const matches = await stock({ district: "Kathmandu", bloodGroup: "A+" });
  assert.equal(matches[0].fallbackCount, 1);
});