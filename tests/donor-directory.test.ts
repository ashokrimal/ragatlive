import assert from "node:assert/strict";
import test from "node:test";

import { listDonors, registerDonor } from "../src/server/db";
import { buildDonorDirectory } from "../src/features/donors/directory";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

test("only opted-in donors are listed, ranked by donations", async () => {
  clearMemoryStore();

  const privateDonor = await registerDonor({
    name: "Private Donor",
    bloodGroup: "B+",
    phone: "+9779800000801",
    city: "Kathmandu",
    district: "Kathmandu",
  });
  const publicDonor = await registerDonor({
    name: "Public Donor",
    bloodGroup: "O+",
    phone: "+9779800000802",
    city: "Butwal",
    district: "Rupandehi",
    publicListed: true,
    phoneVerified: true,
  });
  // Turning the flag on by another route must not bypass the verification rule.
  const unverifiedDonor = await registerDonor({
    name: "Unverified Donor",
    bloodGroup: "AB+",
    phone: "+9779800000804",
    city: "Dharan",
    district: "Sunsari",
    publicListed: true,
  });
  const topDonor = await registerDonor({
    name: "Top Donor",
    bloodGroup: "A+",
    phone: "+9779800000803",
    city: "Pokhara",
    district: "Kaski",
    publicListed: true,
    phoneVerified: true,
  });

  const store = (
    globalThis as unknown as {
      __ragatLiveMemoryDb: { donors: Array<Record<string, unknown>> };
    }
  ).__ragatLiveMemoryDb;
  const topRow = store.donors.find((row) => row.id === topDonor.id)!;
  topRow.donationCount = 3;

  const directory = buildDonorDirectory(await listDonors());

  assert.equal(directory.totals.listed, 2);
  assert.equal(directory.donors.some((donor) => donor.id === privateDonor.id), false);
  assert.equal(
    directory.donors.some((donor) => donor.id === unverifiedDonor.id),
    false,
  );
  assert.equal(directory.donors.some((donor) => donor.id === publicDonor.id), true);
  assert.equal(directory.leaderboards.country[0].id, topDonor.id);
  assert.equal(directory.totals.donations, 3);

  const provinces = directory.leaderboards.provinces.map((group) => group.name);
  assert.ok(provinces.includes("Lumbini"));
  assert.ok(provinces.includes("Gandaki"));

  // The public payload must never carry a phone number or email.
  const serialized = JSON.stringify(directory);
  assert.equal(serialized.includes("+9779800000802"), false);
  assert.equal(serialized.includes("@"), false);
});
