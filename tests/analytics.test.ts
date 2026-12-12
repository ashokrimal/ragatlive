import assert from "node:assert/strict";
import test from "node:test";

import {
  createRequest,
  getAnalyticsBreakdowns,
  getAnalyticsSummary,
  getDonorRegistrationTrend,
  markDonorDonated,
  registerDonor,
  setRequestStatus,
} from "../src/server/db";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

test("analytics totals, breakdowns and trends use anonymous data", async () => {
  clearMemoryStore();

  const active = await createRequest({
    bloodGroup: "O+",
    unitsNeeded: 2,
    urgency: "CRITICAL",
    hospitalName: "Bir Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+9779800000701",
  });

  const fulfilled = await createRequest({
    bloodGroup: "A+",
    unitsNeeded: 1,
    urgency: "URGENT",
    hospitalName: "Lumbini Provincial Hospital",
    city: "Butwal",
    district: "Rupandehi",
    contactPhone: "+9779800000702",
  });
  await setRequestStatus(fulfilled.shortCode, "FULFILLED");

  await registerDonor({
    name: "Analytics Donor",
    bloodGroup: "O+",
    phone: "+9779800000703",
    city: "Kathmandu",
    district: "Kathmandu",
  });
  await markDonorDonated("+9779800000703");

  const summary = await getAnalyticsSummary();
  assert.equal(summary.requests.total, 2);
  assert.equal(summary.requests.active, 1);
  assert.equal(summary.requests.fulfilled, 1);
  assert.equal(summary.donors.total, 1);
  assert.equal(summary.donors.donations, 1);
  assert.notEqual(summary.averageFulfillmentMinutes, null);
  assert.equal(JSON.stringify(summary).includes("9800000701"), false);

  const breakdowns = await getAnalyticsBreakdowns();
  assert.deepEqual(
    breakdowns.byDistrict.map((row) => row.name).sort(),
    ["Kathmandu", "Rupandehi"],
  );
  assert.deepEqual(
    breakdowns.byBloodGroup.map((row) => row.name).sort(),
    ["A+", "O+"],
  );
  assert.equal(
    breakdowns.byUrgency.find((row) => row.name === "CRITICAL")?.count,
    1,
  );

  const donorTrend = await getDonorRegistrationTrend(30);
  assert.equal(donorTrend.length, 30);
  assert.equal(donorTrend.at(-1)?.count, 1);

  const filtered = await getAnalyticsSummary({ district: "Rupandehi" });
  assert.equal(filtered.requests.total, 1);
  assert.equal(filtered.donors.total, 0);
  const filteredBreakdowns = await getAnalyticsBreakdowns({
    district: "Rupandehi",
  });
  assert.deepEqual(
    filteredBreakdowns.byDistrict.map((row) => row.name),
    ["Rupandehi"],
  );
  const future = await getAnalyticsSummary({ from: "2999-01-01" });
  assert.equal(future.requests.total, 0);

  assert.ok(active.shortCode);
});
