import assert from "node:assert/strict";
import test from "node:test";

import {
  createDonorOffer,
  createRequest,
  listEscalationCandidates,
  markRequestEscalated,
} from "../src/server/db";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

test("an unanswered request becomes an escalation candidate after its time limit", async () => {
  clearMemoryStore();
  const request = await createRequest({
    bloodGroup: "O+",
    unitsNeeded: 1,
    urgency: "CRITICAL",
    hospitalName: "Some Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "9800000811",
  });

  const future = Date.now() + 21 * 60 * 1000;
  const candidates = await listEscalationCandidates(future);
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0]?.shortCode, request.shortCode);
});

test("a request with an offer is not escalated", async () => {
  clearMemoryStore();
  const request = await createRequest({
    bloodGroup: "O+",
    unitsNeeded: 1,
    urgency: "URGENT",
    hospitalName: "Some Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "9800000812",
  });
  await createDonorOffer({
    requestId: request.id,
    donorName: "Test Donor",
    etaMinutes: 10,
  });

  const future = Date.now() + 61 * 60 * 1000;
  const candidates = await listEscalationCandidates(future);
  assert.equal(candidates.length, 0);
});

test("marking a request escalated removes it from candidates", async () => {
  clearMemoryStore();
  const request = await createRequest({
    bloodGroup: "A+",
    unitsNeeded: 1,
    urgency: "URGENT",
    hospitalName: "Some Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "9800000813",
  });

  const future = Date.now() + 61 * 60 * 1000;
  await markRequestEscalated(request.id);
  const candidates = await listEscalationCandidates(future);
  assert.equal(candidates.length, 0);
});