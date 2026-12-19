import assert from "node:assert/strict";
import test from "node:test";

import {
  createNoShowDispute,
  listNoShowDisputes,
  resolveNoShowDispute,
  getDonorByPhone,
  registerDonor,
} from "../src/server/db";
import { resetRateLimitClient } from "../src/server/rate-limit";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
  resetRateLimitClient();
}

test("creating and resolving a dispute recovers the no-show count", async () => {
  clearMemoryStore();
  const donor = await registerDonor({
    name: "Donor",
    bloodGroup: "O+",
    phone: "+9779800000995",
    city: "Kathmandu",
    district: "Kathmandu",
  });
  // simulate a no-show
  const store = (
    globalThis as unknown as {
      __ragatLiveMemoryDb: {
        donors: Array<{ noShowCount: number }>;
      };
    }
  ).__ragatLiveMemoryDb;
  store.donors[0].noShowCount = 2;

  const dispute = await createNoShowDispute(donor.phone, "Incorrect no-show");
  assert.equal(dispute.status, "PENDING");

  const listed = await listNoShowDisputes("PENDING");
  assert.equal(listed.length, 1);

  const ok = await resolveNoShowDispute(dispute.id, "RESOLVED");
  assert.equal(ok, true);

  const updated = await getDonorByPhone(donor.phone);
  assert.equal(updated?.noShowCount, 1);
});

test("rejecting a dispute does not change the no-show count", async () => {
  clearMemoryStore();
  const donor = await registerDonor({
    name: "Donor",
    bloodGroup: "O+",
    phone: "+9779800000996",
    city: "Kathmandu",
    district: "Kathmandu",
  });
  const store = (
    globalThis as unknown as {
      __ragatLiveMemoryDb: {
        donors: Array<{ noShowCount: number }>;
      };
    }
  ).__ragatLiveMemoryDb;
  store.donors[0].noShowCount = 1;

  const dispute = await createNoShowDispute(donor.phone, "Unfair");
  const ok = await resolveNoShowDispute(dispute.id, "REJECTED");
  assert.equal(ok, true);
  const updated = await getDonorByPhone(donor.phone);
  assert.equal(updated?.noShowCount, 1);
});