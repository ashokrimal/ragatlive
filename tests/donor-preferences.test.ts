import assert from "node:assert/strict";
import test from "node:test";

import { handleIncomingMessage } from "../src/features/whatsapp/handlers";
import {
  createRequest,
  getDonorByPhone,
  listAlertCandidates,
  registerDonor,
  updateDonorAlertPreferences,
} from "../src/server/db";
import type { BloodRequest } from "../src/shared/types";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

const requestInLalitpur: BloodRequest = {
  id: "8f0b1f0e-0000-4000-8000-000000000077",
  shortCode: "R771",
  bloodGroup: "O+",
  unitsNeeded: 1,
  urgency: "CRITICAL",
  patientName: null,
  hospitalName: "Patan Hospital",
  city: "Lalitpur",
  district: "Lalitpur",
  contactPhone: "+9779800000099",
  requesterWaId: "+9779800000099",
  status: "ACTIVE",
  source: "WEB",
  notes: null,
  createdAt: new Date().toISOString(),
  fulfilledAt: null,
  expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
};

test("cross-district preference alerts a donor outside their home district", async () => {
  clearMemoryStore();

  const donor = await registerDonor({
    name: "Cross District Donor",
    bloodGroup: "O+",
    phone: "+9779800000701",
    city: "Kathmandu",
    district: "Kathmandu",
    waId: "+9779800000701",
  });

  await updateDonorAlertPreferences(donor.phone, {
    alertDistricts: ["Lalitpur"],
  });

  const candidates = await listAlertCandidates(requestInLalitpur, 25);
  assert.deepEqual(candidates.map((c) => c.phone), ["+9779800000701"]);
});

test("empty district preference keeps home-district-only matching", async () => {
  clearMemoryStore();

  await registerDonor({
    name: "Home District Donor",
    bloodGroup: "O+",
    phone: "+9779800000702",
    city: "Kathmandu",
    district: "Kathmandu",
    waId: "+9779800000702",
  });

  const candidates = await listAlertCandidates(requestInLalitpur, 25);
  assert.deepEqual(candidates, []);
});

test("WhatsApp DISTRICTS command updates donor preferences", async () => {
  clearMemoryStore();

  await registerDonor({
    name: "Bot Donor",
    bloodGroup: "O+",
    phone: "+9779800000703",
    city: "Kathmandu",
    district: "Kathmandu",
    waId: "+9779800000703",
  });

  const result = await handleIncomingMessage(
    "+9779800000703",
    "districts Lalitpur, Bhaktapur",
    "https://ragat.live",
  );
  assert.match(result.replies.join(" "), /Lalitpur, Bhaktapur/);

  const updated = await getDonorByPhone("+9779800000703");
  assert.deepEqual(updated?.alertDistricts, ["Lalitpur", "Bhaktapur"]);
});

test("WhatsApp GROUPS command updates donor preferences", async () => {
  clearMemoryStore();

  await registerDonor({
    name: "Bot Donor",
    bloodGroup: "O+",
    phone: "+9779800000704",
    city: "Kathmandu",
    district: "Kathmandu",
    waId: "+9779800000704",
  });

  const result = await handleIncomingMessage(
    "+9779800000704",
    "groups A+, B+",
    "https://ragat.live",
  );
  assert.match(result.replies.join(" "), /A\+, B\+/);

  const updated = await getDonorByPhone("+9779800000704");
  assert.deepEqual(updated?.alertBloodGroups, ["A+", "B+"]);
});