import assert from "node:assert/strict";
import test from "node:test";
import {
  DONOR_ELIGIBILITY,
  donorEligibilityReasons,
  isEligibleDonor,
} from "../src/shared/donor-eligibility";

test("eligible donor with no screening data passes", () => {
  const now = Date.now();
  assert.equal(
    isEligibleDonor({ isAvailable: true, lastDonatedAt: null }, now),
    true,
  );
  assert.deepEqual(
    donorEligibilityReasons({ isAvailable: true, lastDonatedAt: null }, now),
    [],
  );
});

test("unavailable or recently donated donor is blocked", () => {
  const now = Date.now();
  assert.equal(
    isEligibleDonor({ isAvailable: false, lastDonatedAt: null }, now),
    false,
  );
  const recent = new Date(now - 30 * 86_400_000).toISOString();
  assert.equal(
    isEligibleDonor({ isAvailable: true, lastDonatedAt: recent }, now),
    false,
  );
  assert.ok(donorEligibilityReasons({ isAvailable: true, lastDonatedAt: recent }, now).includes("cooldown"));
});

test("age, weight and health screening are enforced", () => {
  const now = Date.now();
  assert.equal(
    isEligibleDonor({ isAvailable: true, lastDonatedAt: null, age: 16 }, now),
    false,
  );
  assert.equal(
    isEligibleDonor({ isAvailable: true, lastDonatedAt: null, age: 70 }, now),
    false,
  );
  assert.equal(
    isEligibleDonor({ isAvailable: true, lastDonatedAt: null, weightKg: 45 }, now),
    false,
  );
  assert.equal(
    isEligibleDonor({ isAvailable: true, lastDonatedAt: null, healthOk: false }, now),
    false,
  );
  assert.equal(
    isEligibleDonor(
      { isAvailable: true, lastDonatedAt: null, age: 30, weightKg: 60, healthOk: true },
      now,
    ),
    true,
  );
});

test("stale eligibility confirmation blocks donor", () => {
  const now = Date.now();
  const stale = new Date(now - 120 * 86_400_000).toISOString();
  assert.equal(
    isEligibleDonor(
      { isAvailable: true, lastDonatedAt: null, eligibilityConfirmedAt: stale },
      now,
    ),
    false,
  );
  const fresh = new Date(now - 10 * 86_400_000).toISOString();
  assert.equal(
    isEligibleDonor(
      { isAvailable: true, lastDonatedAt: null, eligibilityConfirmedAt: fresh },
      now,
    ),
    true,
  );
});

test("constants are sane", () => {
  assert.equal(DONOR_ELIGIBILITY.minAge, 18);
  assert.equal(DONOR_ELIGIBILITY.minWeightKg, 50);
});