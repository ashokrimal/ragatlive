import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import {
  addVerifiedHospital,
  isVerifiedHospital,
  listVerifiedHospitals,
  removeVerifiedHospital,
} from "../src/server/db";
import { createBloodRequest } from "../src/features/requests/service";
import { resetRateLimitClient } from "@/server/rate-limit";

beforeEach(() => {
  resetRateLimitClient();
});

test("an unknown hospital is not verified", async () => {
  assert.equal(
    await isVerifiedHospital("Some Unknown Hospital", "Kathmandu"),
    false,
  );
});

test("adding a hospital makes it verified and listed", async () => {
  const created = await addVerifiedHospital("Bir Hospital", "Kathmandu");
  assert.ok(created.id);
  assert.equal(created.name, "Bir Hospital");
  assert.equal(created.district, "Kathmandu");

  assert.equal(await isVerifiedHospital("Bir Hospital", "Kathmandu"), true);

  const list = await listVerifiedHospitals();
  assert.ok(list.some((h) => h.id === created.id));
});

test("verification is case-insensitive on name and district", async () => {
  await addVerifiedHospital("Patan Hospital", "Lalitpur");
  assert.equal(await isVerifiedHospital("patan hospital", "lalitpur"), true);
  assert.equal(await isVerifiedHospital("PATAN HOSPITAL", "LALITPUR"), true);
});

test("adding the same hospital twice is idempotent", async () => {
  const first = await addVerifiedHospital("Pokhara Regional Hospital", "Kaski");
  const second = await addVerifiedHospital("Pokhara Regional Hospital", "Kaski");
  assert.equal(first.id, second.id);

  const list = await listVerifiedHospitals();
  const matches = list.filter(
    (h) =>
      h.name === "Pokhara Regional Hospital" && h.district === "Kaski",
  );
  assert.equal(matches.length, 1);
});

test("removing a hospital un-verifies it", async () => {
  const created = await addVerifiedHospital("Bharatpur Hospital", "Chitwan");
  assert.equal(await isVerifiedHospital("Bharatpur Hospital", "Chitwan"), true);

  const removed = await removeVerifiedHospital(created.id);
  assert.equal(removed, true);
  assert.equal(await isVerifiedHospital("Bharatpur Hospital", "Chitwan"), false);

  // Removing again is a no-op.
  assert.equal(await removeVerifiedHospital(created.id), false);
});

test("a request from a verified hospital is stamped verified", async () => {
  await addVerifiedHospital("Tribhuvan University Teaching Hospital", "Kathmandu");

  const outcome = await createBloodRequest(
    {
      bloodGroup: "O+",
      unitsNeeded: 1,
      urgency: "URGENT",
      hospitalName: "Tribhuvan University Teaching Hospital",
      district: "Kathmandu",
      contactPhone: "9800000050",
    },
    { channel: "WEB", origin: "https://ragatlive.test", ip: "203.0.113.9" },
  );

  assert.equal(outcome.ok, true);
  if (!outcome.ok) return;
  assert.equal(outcome.request.hospitalVerified, true);
});

test("a request from an unverified hospital is not stamped verified", async () => {
  const outcome = await createBloodRequest(
    {
      bloodGroup: "O+",
      unitsNeeded: 1,
      urgency: "URGENT",
      hospitalName: "Some Unlisted Clinic",
      district: "Kathmandu",
      contactPhone: "9800000051",
    },
    { channel: "WEB", origin: "https://ragatlive.test", ip: "203.0.113.9" },
  );

  assert.equal(outcome.ok, true);
  if (!outcome.ok) return;
  assert.equal(outcome.request.hospitalVerified, false);
});

test("verification is checked against the hospital and district together", async () => {
  await addVerifiedHospital("Lumbini Provincial Hospital", "Rupandehi");

  // Same name, different district -> not verified.
  const outcome = await createBloodRequest(
    {
      bloodGroup: "A+",
      unitsNeeded: 1,
      urgency: "NORMAL",
      hospitalName: "Lumbini Provincial Hospital",
      district: "Kathmandu",
      contactPhone: "9800000052",
    },
    { channel: "WEB", origin: "https://ragatlive.test", ip: "203.0.113.9" },
  );

  assert.equal(outcome.ok, true);
  if (!outcome.ok) return;
  assert.equal(outcome.request.hospitalVerified, false);
});