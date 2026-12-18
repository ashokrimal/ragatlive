import assert from "node:assert/strict";
import test from "node:test";

import {
  claimDonorAlerts,
  createDonorOffer,
  createRequest,
  listAlertCandidates,
  listEscalationCandidates,
  markRequestEscalated,
  registerDonor,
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

test("widened escalation alerts only reach compatible donors outside the district", async () => {
  clearMemoryStore();
  const request = await createRequest({
    bloodGroup: "O-",
    unitsNeeded: 1,
    urgency: "CRITICAL",
    hospitalName: "Some Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "9800000814",
  });
  await registerDonor({
    name: "Same District",
    bloodGroup: "O-",
    phone: "9800000821",
    city: "Kathmandu",
    district: "Kathmandu",
    waId: "+9779800000821",
  });
  await registerDonor({
    name: "Other District",
    bloodGroup: "O-",
    phone: "9800000822",
    city: "Lalitpur",
    district: "Lalitpur",
    waId: "+9779800000822",
  });

  const normal = await listAlertCandidates(request, 25);
  assert.equal(normal.some((candidate) => candidate.phone === "9800000822"), false);

  const widened = await listAlertCandidates(request, 25, { widen: true });
  assert.equal(widened.some((candidate) => candidate.phone === "9800000821"), false);
  assert.equal(widened.some((candidate) => candidate.phone === "9800000822"), true);
});

test("widened alerts skip a donor who was already alerted for the request", async () => {
  clearMemoryStore();
  const request = await createRequest({
    bloodGroup: "O-",
    unitsNeeded: 1,
    urgency: "CRITICAL",
    hospitalName: "Some Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "9800000815",
  });
  await registerDonor({
    name: "Other District",
    bloodGroup: "O-",
    phone: "9800000823",
    city: "Lalitpur",
    district: "Lalitpur",
    waId: "+9779800000823",
  });
  await claimDonorAlerts(request.id, [
    { phone: "9800000823", channel: "WHATSAPP" },
  ]);

  const widened = await listAlertCandidates(request, 25, { widen: true });
  assert.equal(widened.some((candidate) => candidate.phone === "9800000823"), false);
});

test("escalation widens alerts and tells web requesters with channel fallback", async () => {
  const source = await import("node:fs/promises").then((fs) =>
    fs.readFile("src/server/alerts/escalation.ts", "utf8"),
  );
  assert.match(source, /dispatchDonorAlerts\(request, origin, \{\s*widen: true,?\s*\}/);
  assert.match(source, /sendSms\(to, text\)/);
  assert.match(source, /sendTelegramMessage\(chatId, text\)/);
  assert.match(source, /sendDiscordMessage\(to\.slice\(3\), text\)/);
  assert.match(source, /widenedNotified/);
  const cron = await import("node:fs/promises").then((fs) =>
    fs.readFile("src/app/api/cron/expire/route.ts", "utf8"),
  );
  assert.match(cron, /widenedNotified: escalation\.widenedNotified/);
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