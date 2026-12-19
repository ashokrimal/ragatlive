import assert from "node:assert/strict";
import test from "node:test";

import { listDonors, registerDonor } from "../src/server/db";
import { buildDonorDirectory } from "../src/features/donors/directory";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

test("only opted-in donors are listed, without ranking", async () => {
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
  assert.equal("donations" in directory.totals, false);
  assert.equal("leaderboards" in directory, false);
  assert.deepEqual(
    directory.donors.map((donor) => donor.name),
    ["Public Donor", "Top Donor"],
  );

  // The public payload must never carry a phone number or email.
  const serialized = JSON.stringify(directory);
  assert.equal(serialized.includes("+9779800000802"), false);
  assert.equal(serialized.includes("@"), false);
});
