import assert from "node:assert/strict";
import test from "node:test";

import {
  getDonorByPhone,
  listDonorFeedback,
  registerDonor,
  submitDonorFeedback,
} from "../src/server/db";
import { donorReliabilityScore } from "../src/shared/donor-reputation";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

test("submitting helpful feedback increments helpful count once", async () => {
  clearMemoryStore();
  const donor = await registerDonor({
    name: "Feedback Donor",
    bloodGroup: "O+",
    phone: "+9779800000997",
    city: "Kathmandu",
    district: "Kathmandu",
  });

  const first = await submitDonorFeedback("req-1", donor.phone, true);
  assert.equal(first, "saved");

  const listed = await listDonorFeedback("req-1");
  assert.equal(listed.length, 1);
  assert.equal(listed[0].helpful, true);

  const updated = await getDonorByPhone(donor.phone);
  assert.equal(updated?.helpfulCount, 1);
});

test("duplicate feedback is rejected and does not increment helpful count", async () => {
  clearMemoryStore();
  const donor = await registerDonor({
    name: "Duplicate Donor",
    bloodGroup: "O+",
    phone: "+9779800000998",
    city: "Kathmandu",
    district: "Kathmandu",
  });

  assert.equal(await submitDonorFeedback("req-2", donor.phone, true), "saved");
  assert.equal(await submitDonorFeedback("req-2", donor.phone, true), "duplicate");
  assert.equal(await submitDonorFeedback("req-2", donor.phone, false), "duplicate");

  const listed = await listDonorFeedback("req-2");
  assert.equal(listed.length, 1);

  const updated = await getDonorByPhone(donor.phone);
  assert.equal(updated?.helpfulCount, 1);
});

test("non-helpful feedback is stored without increasing helpful count", async () => {
  clearMemoryStore();
  const donor = await registerDonor({
    name: "Not Helpful Donor",
    bloodGroup: "O+",
    phone: "+9779800000999",
    city: "Kathmandu",
    district: "Kathmandu",
  });

  assert.equal(await submitDonorFeedback("req-3", donor.phone, false), "saved");
  const listed = await listDonorFeedback("req-3");
  assert.equal(listed.length, 1);
  assert.equal(listed[0].helpful, false);

  const updated = await getDonorByPhone(donor.phone);
  assert.equal(updated?.helpfulCount ?? 0, 0);
});

test("helpful count raises the donor reliability score", () => {
  const base = donorReliabilityScore({
    offerCount: 3,
    fulfillmentCount: 2,
    noShowCount: 0,
  });
  const withHelp = donorReliabilityScore({
    offerCount: 3,
    fulfillmentCount: 2,
    noShowCount: 0,
    helpfulCount: 5,
  });
  assert.ok(withHelp > base);
});