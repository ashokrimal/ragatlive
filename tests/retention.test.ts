import assert from "node:assert/strict";
import test from "node:test";

import { purgeExpiredData, registerDonor } from "../src/server/db";
import { RETENTION_DAYS } from "../src/server/retention";
import type { BloodRequest } from "../src/shared/types";

interface Store {
  requests: BloodRequest[];
  donors: Array<Record<string, unknown>>;
  phoneVerifications: Array<Record<string, unknown>>;
  contactRelays: Array<Record<string, unknown>>;
  messages: Array<Record<string, unknown>>;
  abuseReports: Array<Record<string, unknown>>;
  predictiveAlerts: Array<{ createdAt: string }>;
  webhookDeliveries: Map<string, number>;
}

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

function store(): Store {
  return (globalThis as unknown as { __ragatLiveMemoryDb: Store })
    .__ragatLiveMemoryDb;
}

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

test("retention removes old personal data and keeps recent rows", async () => {
  clearMemoryStore();

  const recentDonor = await registerDonor({
    name: "Recent Donor",
    bloodGroup: "O+",
    phone: "+9779800000901",
    city: "Kathmandu",
    district: "Kathmandu",
  });
  const staleDonor = await registerDonor({
    name: "Stale Donor",
    bloodGroup: "A+",
    phone: "+9779800000902",
    city: "Butwal",
    district: "Rupandehi",
  });

  const s = store();
  const stale = s.donors.find((d) => d.id === staleDonor.id)!;
  stale.isAvailable = false;
  stale.createdAt = daysAgo(RETENTION_DAYS.inactiveDonor + 5);

  const oldRequest: BloodRequest = {
    id: "8f0b1f0e-0000-4000-8000-0000000000aa",
    shortCode: "R901",
    bloodGroup: "O+",
    unitsNeeded: 1,
    urgency: "URGENT",
    patientName: "Old Patient",
    hospitalName: "Bir Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+9779800000903",
    requesterWaId: "+9779800000903",
    status: "FULFILLED",
    source: "WEB",
    notes: "private note",
    createdAt: daysAgo(RETENTION_DAYS.completedRequestPii + 1),
    fulfilledAt: null,
    expiresAt: daysAgo(RETENTION_DAYS.completedRequestPii),
  };
  const activeRequest: BloodRequest = {
    ...oldRequest,
    id: "8f0b1f0e-0000-4000-8000-0000000000bb",
    shortCode: "R902",
    status: "ACTIVE",
    createdAt: daysAgo(RETENTION_DAYS.completedRequestPii + 1),
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
  };
  s.requests.push(oldRequest, activeRequest);

  s.phoneVerifications.push(
    { id: "v1", phone: "+9779800000904", createdAt: daysAgo(30) },
    { id: "v2", phone: "+9779800000904", createdAt: daysAgo(1) },
  );
  s.webhookDeliveries.set("old", Date.now() - 30 * 86_400_000);
  s.webhookDeliveries.set("new", Date.now());
  s.messages.push(
    { id: "m1", createdAt: daysAgo(60) },
    { id: "m2", createdAt: daysAgo(1) },
  );
  s.predictiveAlerts.push(
    { createdAt: daysAgo(RETENTION_DAYS.predictiveAlert + 1) },
    { createdAt: daysAgo(1) },
  );
  s.contactRelays.push(
    { id: "c1", createdAt: daysAgo(60) },
    { id: "c2", createdAt: daysAgo(1) },
  );
  s.abuseReports.push({
    id: "r1",
    shortCode: "R902",
    reason: "FAKE",
    details: "personal details",
    reporterPhone: "+9779800000905",
    reporterKey: "key",
    createdAt: daysAgo(RETENTION_DAYS.abuseReportPii + 1),
  });

  const result = await purgeExpiredData();

  assert.equal(result.scrubbedRequests, 1);
  assert.equal(result.deletedPhoneVerifications, 1);
  assert.equal(result.deletedWebhookDeliveries, 1);
  assert.equal(result.deletedMessageLogs, 1);
  assert.equal(result.deletedContactRelays, 1);
  assert.equal(result.deletedPredictiveAlerts, 1);
  assert.equal(result.deletedDonors, 1);
  assert.equal(result.scrubbedReports, 1);

  assert.equal(oldRequest.contactPhone, "purged");
  assert.equal(oldRequest.patientName, null);
  assert.equal(oldRequest.notes, null);
  assert.equal(oldRequest.requesterWaId, null);
  assert.equal(activeRequest.contactPhone, "+9779800000903");

  assert.equal(
    s.donors.some((d) => d.id === recentDonor.id),
    true,
  );
  assert.equal(
    s.donors.some((d) => d.id === staleDonor.id),
    false,
  );
  assert.equal(s.messages.length, 1);
  assert.equal(s.contactRelays.length, 1);
  assert.equal(s.predictiveAlerts.length, 1);
  assert.equal(s.phoneVerifications.length, 1);
  assert.equal(s.webhookDeliveries.size, 1);
  assert.equal(s.abuseReports[0].reporterPhone, null);
  assert.equal(s.abuseReports[0].details, null);
});
