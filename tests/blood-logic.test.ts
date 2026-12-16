import assert from "node:assert/strict";
import test from "node:test";
import {
  DONATION_COOLDOWN_DAYS,
  canDonateTo,
  compatibleDonorGroups,
  daysUntilEligible,
  isEligibleToDonate,
  isReadyDonor,
} from "../src/shared/blood-logic";
import { readFile } from "node:fs/promises";
import path from "node:path";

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

test("a donor is ready only when available and past the cooldown", () => {
  const now = Date.parse("2026-12-16T00:00:00Z");
  const recent = new Date(now - 10 * 86_400_000).toISOString();
  const old = new Date(now - 120 * 86_400_000).toISOString();
  assert.equal(isReadyDonor({ isAvailable: true, lastDonatedAt: null }, now), true);
  assert.equal(isReadyDonor({ isAvailable: true, lastDonatedAt: old }, now), true);
  assert.equal(isReadyDonor({ isAvailable: true, lastDonatedAt: recent }, now), false);
  assert.equal(isReadyDonor({ isAvailable: false, lastDonatedAt: null }, now), false);
});

test("home stats and donor page count ready donors with the shared rule", async () => {
  for (const file of [
    "src/server/db/repositories/stats.ts",
    "src/server/db/memory.ts",
    "src/app/donor/page.tsx",
  ]) {
    const source = await readFile(path.join(process.cwd(), file), "utf8");
    assert.match(source, /isReadyDonor\(/, `${file} should use isReadyDonor`);
    assert.doesNotMatch(
      source,
      /isAvailable\s*&&\s*isEligibleToDonate|filter\(\(d\) => d\.isAvailable\)\.length/,
      `${file} should not keep an older ready-donor check`,
    );
  }
});
