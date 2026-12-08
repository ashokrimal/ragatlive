import assert from "node:assert/strict";
import test from "node:test";
import {
  DONATION_COOLDOWN_DAYS,
  canDonateTo,
  compatibleDonorGroups,
  daysUntilEligible,
  isEligibleToDonate,
} from "../src/shared/blood-logic";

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

test("every group's compatibility list is internally consistent", () => {
  const groups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;
  for (const recipient of groups) {
    for (const donor of compatibleDonorGroups(recipient)) {
      assert.equal(
        canDonateTo(donor, recipient),
        true,
        `${donor} -> ${recipient}`,
      );
    }
    // O- can donate to everyone.
    assert.equal(canDonateTo("O-", recipient), true);
  }
  // AB+ is the universal recipient.
  for (const donor of groups) {
    assert.equal(canDonateTo(donor, "AB+"), true, `${donor} -> AB+`);
  }
});

test("90-day cooldown boundary", () => {
  const justUnder = new Date(
    Date.now() - (DONATION_COOLDOWN_DAYS - 1) * 86_400_000,
  ).toISOString();
  const exact = new Date(
    Date.now() - DONATION_COOLDOWN_DAYS * 86_400_000,
  ).toISOString();
  assert.equal(isEligibleToDonate(justUnder), false);
  assert.equal(isEligibleToDonate(exact), true);
  assert.equal(daysUntilEligible(justUnder), 1);
  assert.equal(daysUntilEligible(exact), 0);
});
