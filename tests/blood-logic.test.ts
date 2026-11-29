import assert from "node:assert/strict";
import test from "node:test";
import {
  canDonateTo,
  compatibleDonorGroups,
  daysUntilEligible,
  isEligibleToDonate,
} from "../src/lib/blood-logic";

test("O- is the universal red-cell donor", () => {
  for (const recipient of ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const) {
    assert.equal(canDonateTo("O-", recipient), true, `O- -> ${recipient}`);
  }
});

test("AB+ recipients can receive from every group", () => {
  assert.equal(compatibleDonorGroups("AB+").length, 8);
});

test("AB- can only receive Rh-negative blood", () => {
  assert.deepEqual(compatibleDonorGroups("AB-").sort(), ["A-", "AB-", "B-", "O-"]);
});

test("A+ recipients cannot receive B or AB blood", () => {
  assert.equal(canDonateTo("B+", "A+"), false);
  assert.equal(canDonateTo("AB-", "A+"), false);
  assert.equal(canDonateTo("A+", "A+"), true);
});

test("O+ recipients only receive O groups", () => {
  assert.deepEqual(compatibleDonorGroups("O+").sort(), ["O+", "O-"]);
});

test("90-day cooldown blocks recent donors", () => {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const ninetyOneDaysAgo = new Date(
    Date.now() - 91 * 86_400_000,
  ).toISOString();

  assert.equal(isEligibleToDonate(thirtyDaysAgo), false);
  assert.equal(isEligibleToDonate(ninetyOneDaysAgo), true);
  assert.equal(isEligibleToDonate(null), true);
  assert.equal(daysUntilEligible(thirtyDaysAgo), 60);
});
