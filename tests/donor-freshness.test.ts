import assert from "node:assert/strict";
import test from "node:test";

import { deactivateStaleDonors, registerDonor } from "../src/server/db";
import { DONOR_FRESHNESS, isStaleDonor } from "../src/server/donor-freshness";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

test("stale detection uses the alert window, not the deactivate window", () => {
  const staleAfterAlert = daysAgo(DONOR_FRESHNESS.alertAfterDays + 1);
  const fresh = daysAgo(2);
  assert.equal(isStaleDonor(staleAfterAlert), true);
  assert.equal(isStaleDonor(fresh), false);
  assert.equal(isStaleDonor(null), false);
  assert.equal(
    isStaleDonor(
      staleAfterAlert,
      Date.now(),
      DONOR_FRESHNESS.deactivateAfterDays + 1,
    ),
    false,
  );
});

test("the sweep switches off donors that stopped confirming", async () => {
  clearMemoryStore();

  const stale = await registerDonor({
    name: "Old Donor",
    bloodGroup: "O+",
    phone: "+9779800000811",
    city: "Kathmandu",
    district: "Kathmandu",
  });
  const fresh = await registerDonor({
    name: "Fresh Donor",
    bloodGroup: "A+",
    phone: "+9779800000812",
    city: "Butwal",
    district: "Rupandehi",
  });

  const store = (
    globalThis as unknown as {
      __ragatLiveMemoryDb: { donors: Array<Record<string, unknown>> };
    }
  ).__ragatLiveMemoryDb;
  const staleRow = store.donors.find((row) => row.id === stale.id)!;
  staleRow.lastConfirmedAt = daysAgo(DONOR_FRESHNESS.deactivateAfterDays + 2);

  const deactivated = await deactivateStaleDonors();

  assert.equal(deactivated, 1);
  assert.equal(staleRow.isAvailable, false);
  assert.equal(
    store.donors.find((row) => row.id === fresh.id)!.isAvailable,
    true,
  );
});
