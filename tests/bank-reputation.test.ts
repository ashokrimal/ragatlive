import assert from "node:assert/strict";
import test from "node:test";

import {
  addPendingBloodBank,
  approveBloodBank,
  bloodBankReliabilityScore,
  listMatchingBloodBankStock,
  recordBloodBankFallback,
  recordBloodBankFulfillment,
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

  await recordBloodBankFallback(weak.id);
  await recordBloodBankFallback(weak.id);
  await recordBloodBankFallback(strong.id);
  await recordBloodBankFulfillment(strong.id);
  await recordBloodBankFulfillment(strong.id);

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