import test from "node:test";
import assert from "node:assert/strict";

import { guardDonorOffer } from "@/server/donor-offer-guard";

test("an offer without a verified phone is rejected", () => {
  const result = guardDonorOffer({
    verified: false,
    donor: { bloodGroup: "O-", lastDonatedAt: null },
    requestBloodGroup: "A+",
  });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.status, 403);
    assert.match(result.error, /Verify this phone number/);
  }
});

test("a verified number with no donor row is rejected", () => {
  const result = guardDonorOffer({
    verified: true,
    donor: null,
    requestBloodGroup: "A+",
  });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.status, 403);
    assert.match(result.error, /Register this phone number/);
  }
});

test("an incompatible blood group is rejected", () => {
  const result = guardDonorOffer({
    verified: true,
    donor: { bloodGroup: "B+", lastDonatedAt: null },
    requestBloodGroup: "A+",
  });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.status, 409);
    assert.match(result.error, /cannot donate/);
  }
});

test("a donor inside the 90-day cooldown is rejected", () => {
  const now = Date.now();
  const result = guardDonorOffer({
    verified: true,
    donor: {
      bloodGroup: "O-",
      lastDonatedAt: new Date(now - 30 * 86_400_000).toISOString(),
    },
    requestBloodGroup: "A+",
    now,
  });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.status, 409);
    assert.match(result.error, /60 days/);
  }
});

test("a verified, compatible and eligible donor is accepted", () => {
  const now = Date.now();
  const result = guardDonorOffer({
    verified: true,
    donor: {
      bloodGroup: "O-",
      lastDonatedAt: new Date(now - 91 * 86_400_000).toISOString(),
    },
    requestBloodGroup: "A+",
    now,
  });
  assert.deepEqual(result, { ok: true });
});
